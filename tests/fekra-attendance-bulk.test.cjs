'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8'),gate=fs.readFileSync('security-gate.html','utf8');
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const date='2026-12-28',rt=Date.parse(date+'T07:00:00Z');
function core(){
 const c=vm.createContext({lmAttDate:r=>r.date,lmAttTime:r=>r.time,lmPunchExcluded:(r,x)=>!!x[r.id],Date,Intl});
 vm.runInContext(cut(app,'const LM_GATE_DUPLICATE_MS=','function lmGateReviewRows')+cut(app,'function lmGateReviewState(','function lmGateReviewGuard'),c);return c;
}
test('roster timestamp, identity, source and time-window validation; actual gate still unchanged',()=>{
 const c=core(),raw={at:rt+3600000,reportedAt:rt,action:'in',actorUid:'guard',actorCode:'155',reason:'paper attendance'};
 const id='roster_'+rt+'_in',event=c.lmGateEvent('101',id,raw);assert.equal(event.date,date);assert.equal(event.time,'09:00:00');assert.equal(event.at,raw.at);assert.equal(event.roster,true);assert.equal(c.lmGateEventPath(event),'security_roster_requests/101/'+id);
 assert.equal(c.lmGateEvent('101',id,{...raw,reportedAt:rt+60000}),null);assert.equal(c.lmGateEvent('101',id,{...raw,at:rt-1}),null);assert.equal(c.lmGateEvent('101',id,{...raw,reason:''}),null);
 assert.equal(c.lmGateEvent('101','actual_gate_event',{at:rt,action:'in',actorUid:'guard',actorCode:'155'}).roster,false);
});
test('09:00 roster cannot replace 09:42 device punch; later imports suppress roster only; separate employee unaffected',()=>{
 const c=core(),event=c.lmGateEvent('101','roster_'+rt+'_in',{at:rt+3600000,reportedAt:rt,action:'in',actorUid:'guard',actorCode:'155',reason:'paper attendance'});
 const roster={id:event.key,code:'101',date,time:'09:00:00',punch:'IN',origin:'manual'},device={id:'z1',code:'101',date,time:'09:42:00',punch:'IN',origin:'device'},other={id:'z2',code:'102',date,time:'09:42:00',origin:'device'};
 assert.equal(c.lmGateReviewState(event,{}, {},c.lmGateEvidenceIndex([device,other])).key,'matched');
 const all=[roster,device,other];assert.deepEqual(Array.from(c.lmGateDedupEvidence(all)).map(x=>x.id),['z1','z2']);
 assert.equal(c.lmGateReviewState(event,{}, {},c.lmGateEvidenceIndex([other])).key,'pending');
 assert.deepEqual(Array.from(c.lmGateDedupEvidence([roster,{...device,punch:'OUT'}])).map(x=>x.id),[roster.id,'z1']);
 assert.deepEqual(Array.from(c.lmGateDedupEvidence([roster,{...device,time:'21:00:00'}])).map(x=>x.id),[roster.id,'z1']);
 const second={...event,key:'gate_101_roster_'+(rt+60000)+'_in',time:'09:01:00'};assert.equal(c.lmGateReviewState(second,{}, {},c.lmGateEvidenceIndex([roster])).key,'matched');
});
test('Cairo roster permits only scheduled times and rejects custom, future, stale and invalid dates',()=>{
 const c=vm.createContext({Date,Intl});vm.runInContext(cut(gate,'function gateCairoParts(','function refreshMovementView(')+cut(gate,'function rosterWallStamp(','function syncRoster('),c);
 assert.equal(c.rosterWallStamp(date,'09:00',rt+7200000),rt);assert.throws(()=>c.rosterWallStamp(date,'09:42',rt+7200000));assert.throws(()=>c.rosterWallStamp(date,'21:00',rt+7200000));assert.throws(()=>c.rosterWallStamp('2026-02-30','09:00',rt));assert.throws(()=>c.rosterWallStamp(date,'09:00',rt+49*3600000));
});
async function manual({codes=['101','102'],action='IN',duplicate=false,auth=true,changed=false}={}){
 const objects={'lm-manual-date':{value:date},'lm-manual-hh':{value:'09'},'lm-manual-mm':{value:'00'},'lm-manual-ss':{value:'00'},'lm-manual-type':{value:action},'lm-manual-reason':{value:'paper attendance'},'lm-manual-status':{textContent:''},'lm-manual-overlay':{remove(){}}},btn={disabled:false},form={lmCodes:()=>codes,isConnected:true,querySelector:()=>btn};let writes=[],reads=0;
 const existing={code:'101',date,time:'09:00:00',origin:'device',id:'old'};
 const c=vm.createContext({console,Date,Intl,hrText:(ar,en)=>en,portalIsAdmin:()=>auth,currentUserData:{code:'778'},portalAuth:{currentUser:{uid:'admin'}},PORTAL_ADMIN_UID:'admin',PORTAL_EMPLOYEE_COLLECTION:'employees',document:{getElementById:k=>objects[k]},lmV5ShiftDay:x=>x,essCairoDay:()=> '2026-12-29',lmGateReadEvidence:async()=>({index:new Map((duplicate||changed&&reads++>0)?[['101',[{row:existing}]]]:[]),exclusions:{}}),lmAttDate:r=>r.date,lmAttTime:r=>r.time,lmAttStamp:()=>0,lmGateDedupEvidence:r=>r,lmPunchExclusionKey:()=>'',lmAttWorkspace:{rows:[]},lm23IsArchived:()=>false,lmV5ShiftKey:(a,b)=>a+'_'+b,lmDialog:async()=>true,lmAttEmployeeName:r=>r.code,lmAuditWorkstation:async()=> 'UNAVAILABLE',lmAttLoad:async()=>{},firebase:{database:{ServerValue:{TIMESTAMP:'server'}}},db:{ref:p=>p?{once:async()=>({val:()=>p==='employees'?{'101':{code:'101'},'102':{code:'102'}}:{}})}:{update:async u=>writes.push(u)}},lmAttReadCache:null});
 vm.runInContext(cut(app,'async function lmManualPunchSave(e){','function lmPunchExclusionKey'),c);await c.lmManualPunchSave({preventDefault(){},currentTarget:form});return {writes,status:objects['lm-manual-status'].textContent};
}
test('manual bulk writes all selected employees atomically with audit, duplicate retry fails closed',async()=>{
 let r=await manual();assert.equal(r.writes.length,1);assert.deepEqual(Object.keys(r.writes[0]),['manual_attendance_punches/manual_101_'+date+'_090000','manual_attendance_punches/manual_102_'+date+'_090000']);assert.ok(Object.values(r.writes[0]).every(x=>x.actorUid==='admin'&&x.reason==='paper attendance'&&x.createdAt==='server'));
 for(const options of [{duplicate:true},{changed:true},{action:'OUT'},{auth:false},{codes:['101','999']}]){r=await manual(options);assert.equal(r.writes.length,0,JSON.stringify(options));}
});
test('exclusion and wage preview retain original ledger and original report printer',()=>{
 const ex=cut(app,'async function lmExcludePunchOpen','// Session-only normalized attendance cache');
 assert.match(ex,/مسح جماعي للفلتر/);assert.match(ex,/attendance_punch_exclusions\//);assert.doesNotMatch(ex,/db\.ref\([^)]*\)\.remove\(/);
 const wage=cut(app,'function lmOpenWageCalculator','/* Live attendance');assert.match(wage,/lmPrintShow\(w,title.textContent/);assert.match(wage,/snapshot=null;print.disabled=true/);assert.match(wage,/print.disabled=false/);
 assert.ok(gate.includes("updates['security_roster_requests/'+c+'/'+id]"));assert.match(gate,/خطوط النقل/);
});
