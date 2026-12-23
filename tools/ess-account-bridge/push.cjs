'use strict';
// Server-side only. The ESS inbox is authoritative; FCM is a generic wake-up,
// never a second copy of personnel or salary data on a lock screen.
const {createHash}=require('node:crypto');
const ROOT='fekra_services', STAMP={'.sv':'timestamp'}, WEEK=7*864e5;
const hash=s=>createHash('sha256').update(s).digest('hex');
const codeOK=c=>typeof c==='string'&&/^\d{1,20}$/.test(c);
const keyOK=k=>typeof k==='string'&&k.length>0&&k.length<=768&&!/[.#$\[\]/\x00-\x1f\x7f]/.test(k);
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const safeError=e=>/^([a-z]+\/)?[a-z0-9_-]{1,80}$/i.test(String(e?.code||''))?String(e.code):'UNAVAILABLE';
const paths=['notifications','push_subscriptions','ess_accounts','portal_manager_leave_reviews','director_request_reviews','permission_requests','mission_requests'];
const terminal=new Set(['Approved','Rejected']);
const pilotUid='M71mbs2B5lVSJtRfL4790Dc692H3';
const titles={leave:'الإجازة',permission:'الإذن الشخصي',mission:'المأمورية',loan:'السلفة المالية'};
function autoEvents(data,adminUid){
 const out=[];
 const emit=(code,id,kind,stage,decision,at,actor)=>{
  if(!codeOK(code)||!keyOK(id)||!terminal.has(decision)||!Number.isFinite(at)||!keyOK(actor)||actor===adminUid)return;
  const eventId='fekra-'+hash(JSON.stringify([kind,stage,code,id,decision,at]));
  const arStage=stage==='DIRECTOR'?'المدير التجاري والفني':'مدير الإدارة';
  const arDecision=decision==='Approved'?'وافق':'رفض';
  const final=kind==='permission'||(kind==='mission'&&decision==='Rejected');
  out.push({code,id:eventId,at,message:{title:'تحديث طلب '+titles[kind],body:arStage+' '+arDecision+' على طلب '+titles[kind]+(final?'':' — القرار في مرحلة المراجعة وليس اعتماد الموارد البشرية النهائي.'),createdAt:at,senderUid:actor,source:'FEKRA_APPROVAL',requiresAcknowledgement:false}});
 };
 for(const [code,rows] of Object.entries(object(data.portal_manager_leave_reviews)))for(const [id,r] of Object.entries(object(rows)))emit(code,id,'leave','MANAGER',r?.decision,r?.at,r?.actorUid);
 for(const [path,kind] of [['leave_requests','leave'],['loan_requests','loan']])for(const [code,rows] of Object.entries(object(data.director_request_reviews?.[path])))for(const [id,r] of Object.entries(object(rows)))emit(code,id,kind,'DIRECTOR',r?.decision,r?.reviewedAt,r?.actorUid);
 for(const [code,rows] of Object.entries(object(data.permission_requests)))for(const [id,r] of Object.entries(object(rows)))emit(code,id,'permission','MANAGER',r?.status,r?.reviewedAt,r?.reviewedBy);
 for(const [code,rows] of Object.entries(object(data.mission_requests)))for(const [id,r] of Object.entries(object(rows))){
  // A later HR decision does not become a second manager decision.
  const decision=r?.status==='ManagerApproved'||r?.status==='Approved'||r?.status==='Rejected'&&r?.reviewedAt?'Approved':r?.status==='Rejected'?'Rejected':null;
  emit(code,id,'mission','MANAGER',decision,r?.managerReviewedAt,r?.managerReviewedBy);
 }
 return out;
}
function subscriptionIndex(data){
 const index=new Map(),owners=new Map();
 for(const [code,users] of Object.entries(object(data)))for(const [uid,devices] of Object.entries(object(users)))for(const [device,record] of Object.entries(object(devices))){
  const token=record?.token;
  if(!codeOK(code)||!keyOK(uid)||typeof token!=='string'||!token||token.length>4096||device!==hash(token).slice(0,40)||!['web','android','ios'].includes(record.platform))continue;
  const owner=code+':'+uid;
  if(!owners.has(token))owners.set(token,new Set());owners.get(token).add(owner);
  if(!index.has(owner))index.set(owner,[]);index.get(owner).push({code,uid,device,record});
 }
 return {index,owners};
}
function createPushEngine({db,auth,messaging,adminUid,now=Date.now,log=()=>{}}){
 const val=async p=>(await db.ref(p).once('value')).val();
 let cutoff=null;const completed=new Map(),autoDone=new Map();
 function eligible(at){return Number.isFinite(at)&&at>=cutoff&&at>=now()-WEEK&&at<=now()+60000}
 async function initialize(){
  // A single server-side activation watermark. Restarting does not resend old
  // notifications; the first installation never blasts the historical inbox.
  const r=await db.ref(ROOT+'/activatedAt').transaction(v=>v===null?STAMP:undefined);
  cutoff=Number(r.snapshot.val());if(!Number.isFinite(cutoff)||cutoff<=0)throw Error('INVALID_ACTIVATION');return cutoff;
 }
 async function binding(code,uid){
  const [a,emp,portal]=await Promise.all([val('ess_accounts/'+code),val('employees_v2/'+code),val('portal_access/'+uid)]);
  if(!a||a.status!=='Active'||a.authUid!==uid||!emp||portal||uid===adminUid||code==='2'&&uid!==pilotUid)return false;
  try{const u=await auth.getUser(uid);return u.uid===uid&&!u.disabled}catch(e){if(e?.code==='auth/user-not-found')return false;throw e}
 }
 async function deliver(code,id,msg,subs,accountOwners){
  if(!codeOK(code)||!keyOK(id)||!eligible(msg?.createdAt)||typeof msg.title!=='string'||!msg.title.trim())return;
  const eventKey=hash(JSON.stringify([code,id]));if(completed.has(eventKey))return;
  const ref=db.ref(ROOT+'/audit/'+eventKey),source=msg.source==='PORTAL_MANUAL'?'PORTAL_MANUAL':msg.source==='FEKRA_APPROVAL'?'FEKRA_APPROVAL':'INBOX';
  // Claim before any send. Never blindly retry an ambiguous transmission
  // after process/network failure; a STARTED row remains visible for review.
  const claim=await ref.transaction(v=>v===null?{code,notificationId:id,source,action:'PUSH_STARTED',createdAt:msg.createdAt,at:STAMP,sent:0,failed:0,skipped:0}:undefined);
  if(!claim.committed){completed.set(eventKey,msg.createdAt);return;}
  completed.set(eventKey,msg.createdAt);
  let sent=0,failed=0,skipped=0,lastError='',eligibleCount=0;
  try{
   const account=await val('ess_accounts/'+code),uid=account?.authUid;
   if(!keyOK(uid)||accountOwners.get(uid)!==1||!await binding(code,uid)){skipped++;lastError='ACCOUNT_NOT_ACTIVE';}
   else {
    const owner=code+':'+uid,devices=subs.index.get(owner)||[];
    if(!devices.length){skipped++;lastError='NO_DEVICE';}
    for(const {device,record} of devices){
     const token=record.token,p='push_subscriptions/'+code+'/'+uid+'/'+device;
     if(subs.owners.get(token)?.size!==1){skipped++;lastError='TOKEN_OWNER_CONFLICT';continue;}
     const fresh=await val(p);
     if(fresh?.token!==token||!await binding(code,uid)){skipped++;lastError='BINDING_CHANGED';continue;}
     eligibleCount++;
     try{
      // No names, request type, amount, password, token or message text is
      // written to service audit or sent in a lock-screen payload.
      await messaging.send({token,notification:{title:'Fekra HR Solutions',body:'لديك إشعار جديد. افتح التطبيق للاطلاع عليه.'},data:{eventId:eventKey},android:{ttl:86400000,notification:{tag:eventKey}},webpush:{headers:{TTL:'86400'},notification:{tag:eventKey}},apns:{headers:{'apns-expiration':String(Math.floor(now()/1000)+86400)}}});
      sent++;
     }catch(e){failed++;lastError=safeError(e);
      if(['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(lastError)){
       // Compare before removing to protect a refreshed/rebound device.
       try{await db.ref(p).transaction(v=>v?.token===token&&v?.updatedAt===fresh.updatedAt?null:undefined)}catch(_){lastError='TOKEN_CLEANUP_FAILED'}
      }
     }
    }
   }
  }catch(e){failed++;lastError=safeError(e);}
  const action=failed?'PUSH_FAILED':sent?'PUSH_SENT':'PUSH_SKIPPED';
  try{await ref.update({action,sent,failed,skipped,eligibleCount,lastError,completedAt:STAMP})}catch(_){log('PUSH_AUDIT_UPDATE_FAILED')}
 }
 async function scan(data){
  if(cutoff===null)throw Error('NOT_INITIALIZED');
  for(const m of [completed,autoDone])for(const [id,at] of m)if(at<now()-WEEK)m.delete(id);
  // Existing HR notification writers are left intact. Only manager/director
  // stages lacking inbox notifications are generated from recorded decisions.
  for(const e of autoEvents(data,adminUid)){
   if(!eligible(e.at)||autoDone.has(e.id))continue;
   const emp=await val('employees_v2/'+e.code);if(!emp)continue;
   await db.ref('notifications/'+e.code+'/'+e.id).transaction(v=>v===null?e.message:undefined);
   autoDone.set(e.id,e.at);
  }
  const subs=subscriptionIndex(data.push_subscriptions),accountOwners=new Map();
  for(const a of Object.values(object(data.ess_accounts)))if(keyOK(a?.authUid))accountOwners.set(a.authUid,(accountOwners.get(a.authUid)||0)+1);
  const events=[];
  for(const [code,rows] of Object.entries(object(data.notifications)))for(const [id,msg] of Object.entries(object(rows)))if(eligible(msg?.createdAt))events.push([code,id,msg]);
  // Keep bounded concurrency for department/company-wide sends. If a database
  // claim fails, finish current operations before retrying unclaimed events.
  for(let i=0;i<events.length;i+=6){const results=await Promise.allSettled(events.slice(i,i+6).map(([code,id,msg])=>deliver(code,id,msg,subs,accountOwners)));if(results.some(r=>r.status==='rejected'))throw Error('PUSH_DB_UNAVAILABLE');}
 }
 return {initialize,scan};
}
async function startPushServices(options){
 const {db,log=console.log}=options,engine=createPushEngine(options);
 await engine.initialize();
 const data={},refs=[],ready=new Set();let running=false,dirty=true,stopped=false,timer=null;
 async function run(){
  if(running||stopped||ready.size!==paths.length||!dirty)return;
  running=true;dirty=false;
  try{await engine.scan({...data});}catch(e){dirty=true;log('FEKRA_PUSH_SCAN_'+safeError(e))}
  finally{running=false;}
 }
 for(const path of paths){
  const ref=db.ref(path),cb=snap=>{data[path]=snap.val();ready.add(path);dirty=true;};
  ref.on('value',cb,()=>{ready.delete(path);log('FEKRA_PUSH_READ_FAILED:'+path);});
  refs.push([ref,cb]);
 }
 timer=setInterval(()=>{void run()},2500);
 log('Fekra HR Services: push worker initialized; waiting for inbox events');
 return ()=>{stopped=true;clearInterval(timer);for(const [ref,cb] of refs)ref.off('value',cb)};
}
module.exports={createPushEngine,startPushServices,autoEvents,subscriptionIndex,ROOT};
