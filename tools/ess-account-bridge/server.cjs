'use strict';
// localhost-only, trusted Firebase Admin companion. No credentials, passwords or action links are persisted/logged.
const http=require('node:http'),crypto=require('node:crypto');
const PROJECT='lm-hr-portal',DB_URL='https://lm-hr-portal-default-rtdb.firebaseio.com';
const ADMIN_UID='iwiAJHISsqaMAVtT3NG3SNqaQ7m2';
const ORIGINS=new Set(['https://mostafamohamed21-debug.github.io','https://lm-hr-portal.web.app','https://lm-hr-portal.firebaseapp.com']);
const STAMP={'.sv':'timestamp'};
const fail=(code,status=400)=>{const e=new Error(code);e.publicCode=code;e.status=status;throw e};
const validCode=code=>typeof code==='string'&&/^\d{1,20}$/.test(code);
const missing=e=>e?.code==='auth/user-not-found';
function createService({auth,db,adminUid=ADMIN_UID,origins=ORIGINS}){
 const busy=new Set();let checking=false;
 const val=async path=>(await db.ref(path).once('value')).val();
 async function authorize(req){
  const token=String(req.headers.authorization||'').match(/^Bearer ([^\s]+)$/)?.[1];
  if(!token)fail('AUTH_REQUIRED',401);
  let actor;try{actor=await auth.verifyIdToken(token,true)}catch(_){fail('AUTH_INVALID',401)}
  if(actor.uid!==adminUid||actor.aud!==PROJECT)fail('ADMIN_REQUIRED',403);
  return actor.uid;
 }
 function classify(account,user,conflict){
  if(conflict||!account?.authUid)return 'CONFLICT';
  if(!user)return 'AUTH_MISSING';
  if(user.disabled)return 'AUTH_DISABLED';
  if(!user.email)return 'EMAIL_MISSING';
  return 'MATCHED';
 }
 async function check(){
  if(checking)fail('CHECK_BUSY',409);checking=true;
  try{
   const [accounts,portal]=await Promise.all([val('ess_accounts'),val('portal_access')]);
   const rows=Object.entries(accounts||{}).filter(([c])=>validCode(c));
   const byUid=new Map();for(const [,a] of rows)if(typeof a?.authUid==='string')byUid.set(a.authUid,(byUid.get(a.authUid)||0)+1);
   const unique=[...byUid.keys()],users=new Map();
   for(let i=0;i<unique.length;i+=100){
    const batch=await auth.getUsers(unique.slice(i,i+100).map(uid=>({uid})));
    for(const user of batch.users)users.set(user.uid,user);
   }
   return {rows:Object.fromEntries(rows.map(([code,a])=>{const uid=a?.authUid;return [code,{state:classify(a,users.get(uid),uid===adminUid||!!portal?.[uid]||byUid.get(uid)!==1),uid:uid||''}]})),checkedAt:Date.now()};
  }finally{checking=false}
 }
 async function current(code,expectedUid){
  if(!validCode(code)||typeof expectedUid!=='string'||!expectedUid||expectedUid.length>128||/[.#$\[\]\/]/.test(expectedUid))fail('INVALID_ACCOUNT');
  const [accounts,emp,portal]=await Promise.all([val('ess_accounts'),val('employees_v2/'+code),val('portal_access/'+expectedUid)]);
  const account=accounts?.[code];
  if(!emp||!account||account.authUid!==expectedUid||!['Active','Suspended'].includes(account.status))fail('ACCOUNT_CHANGED',409);
  if(expectedUid===adminUid||portal||Object.entries(accounts).some(([c,a])=>c!==code&&a?.authUid===expectedUid))fail('ACCOUNT_CONFLICT',403);
  return account;
 }
 async function readUser(uid){try{return await auth.getUser(uid)}catch(e){if(missing(e))return null;throw e}}
 async function recover(actor,input){
  const {code,expectedUid,action}=input||{};
  if(!['reset','restore','enable','reissue'].includes(action))fail('INVALID_ACTION');
  if(!validCode(code)||busy.has(code))fail('ACCOUNT_BUSY_OR_INVALID',409);busy.add(code);
  let audit,created=false,enabled=false,rotated=false;
  try{
   const account=await current(code,expectedUid);let user=await readUser(expectedUid);
   if(action==='restore'&&user)fail('AUTH_ALREADY_EXISTS',409);
   if(action!=='restore'&&!user)fail('AUTH_MISSING',409);
   if(['reset','reissue'].includes(action)&&user.disabled)fail('AUTH_DISABLED',409);
   if(action==='enable'&&!user.disabled)fail('AUTH_ALREADY_ENABLED',409);
   if(['reset','reissue'].includes(action)&&!user.email)fail('EMAIL_MISSING',409);
   // Never trust a browser-supplied identity or destination email. For missing Auth users,
   // reuse the exact historic UID and a unique internal login address; do not touch employee data.
   const alias='employee-'+code+'@ess.lactomisr.invalid';
   if(action==='restore'){
    let existing;try{existing=await auth.getUserByEmail(alias)}catch(e){if(!missing(e))throw e}
    if(existing)fail('LOGIN_ALIAS_OCCUPIED',409);
   }
   audit=db.ref('ess_account_audit').push();
   await audit.set({code,action:{reset:'AUTH_RECOVERY_LINK',restore:'AUTH_RESTORE',enable:'AUTH_ENABLE',reissue:'AUTH_REISSUE'}[action],actorUid:actor,createdAt:STAMP,serverManaged:true,recoveryPhase:'STARTED'});
   // Recheck authoritative binding directly before any privileged action.
   await current(code,expectedUid);
   if(action==='restore'){
    user=await auth.createUser({uid:expectedUid,email:alias,password:crypto.randomBytes(32).toString('base64url'),emailVerified:false,disabled:false});
    created=true;
   }else if(action==='enable'){
    user=await auth.updateUser(expectedUid,{disabled:false});enabled=true;
   }else if(action==='reissue'){
    user=await auth.updateUser(expectedUid,{password:crypto.randomBytes(32).toString('base64url')});rotated=true;
    await auth.revokeRefreshTokens(expectedUid);
   }
   if(action==='enable'){
    await audit.update({recoveryPhase:'COMPLETE',completedAt:STAMP});
    return {state:'MATCHED',accountStatus:account.status};
   }
   // Generate Firebase's one-time action link, not an email and not a stored password.
   // The existing account email is always used when it still exists.
   const link=await auth.generatePasswordResetLink(user.email);
   if(typeof link!=='string'||!link.startsWith('https://'))fail('LINK_INVALID',502);
   // A failure after mutation is recoverable by requesting a new link; preserve a STARTED audit record.
   let auditWarning=false;
   try{await audit.update({recoveryPhase:'COMPLETE',completedAt:STAMP})}catch(_){auditWarning=true}
   return {state:'MATCHED',accountStatus:account.status,email:user.email,link,auditWarning};
  }catch(e){
   if(audit)try{await audit.update({recoveryPhase:created?'RESTORED_LINK_FAILED':rotated?'ROTATED_LINK_FAILED':enabled?'ENABLED_AUDIT_FAILED':'FAILED',completedAt:STAMP,errorCode:e.publicCode||(/^[a-z0-9\/-]+$/i.test(String(e.code||''))?String(e.code||'UNKNOWN'):'UNKNOWN')})}catch(_){}
   if(created)fail('RESTORED_RETRY_LINK',409);
   if(rotated)fail('REISSUE_RETRY_LINK',409);
   if(enabled)fail('ENABLED_REFRESH',409);
   if(e.publicCode)throw e;
   if(e.code==='auth/email-already-exists'||e.code==='auth/uid-already-exists')fail('ACCOUNT_CONFLICT',409);
   fail('RECOVERY_FAILED',502);
  }finally{busy.delete(code)}
 }
 async function body(req){let size=0,parts=[];for await(const chunk of req){size+=chunk.length;if(size>4096)fail('BODY_TOO_LARGE',413);parts.push(chunk)}try{return JSON.parse(Buffer.concat(parts).toString()||'{}')}catch(_){fail('INVALID_JSON')}}
 return http.createServer(async(req,res)=>{
  const origin=req.headers.origin;
  const send=(status,object)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(object));};
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Vary','Origin');
  if(!origins.has(origin)){send(403,{error:'ORIGIN_DENIED'});return;}
  res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');res.setHeader('Access-Control-Allow-Private-Network','true');
  if(req.method==='OPTIONS'){res.statusCode=204;res.end();return;}
  if(req.method!=='POST'||!['/api/ess/accounts/check','/api/ess/accounts/recover'].includes(req.url)){send(404,{error:'NOT_FOUND'});return;}
  try{const actor=await authorize(req);const data=await body(req);const result=req.url.endsWith('/check')?await check():await recover(actor,data);send(200,result);}
  catch(e){send(e.status||502,{error:e.publicCode||'SERVICE_UNAVAILABLE'});}
 });
}
if(require.main===module){
 const {initializeApp,applicationDefault}=require('firebase-admin/app');
 const {getAuth}=require('firebase-admin/auth'),{getDatabase}=require('firebase-admin/database'),{getMessaging}=require('firebase-admin/messaging');
 if(!process.env.GOOGLE_APPLICATION_CREDENTIALS){console.error('Set GOOGLE_APPLICATION_CREDENTIALS to the private Firebase service account JSON path.');process.exit(1)}
 const key=JSON.parse(require('node:fs').readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS,'utf8'));
 if(key.project_id!==PROJECT){console.error('Credentials do not belong to lm-hr-portal.');process.exit(1)}
 const app=initializeApp({credential:applicationDefault(),projectId:PROJECT,databaseURL:DB_URL});
 const auth=getAuth(app),db=getDatabase(app),messaging=getMessaging(app);
 const {startPushServices}=require('./push.cjs');
 const server=createService({auth,db});
 server.listen(4372,'127.0.0.1',()=>{
  console.log('Fekra HR Services ready at 127.0.0.1:4372');
  const start=()=>startPushServices({auth,db,messaging,adminUid:ADMIN_UID}).catch(()=>{console.error('FEKRA_PUSH_INIT_FAILED; retrying in 60 seconds');setTimeout(start,60000)});
  void start();
 });
}
module.exports={createService,PROJECT};
