'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync(__dirname+'/../app.js','utf8');
const part=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
const period={id:'2027-01',start:'2026-12-21',endExclusive:'2027-01-21'};
const day='2026-12-29',key=(type='late_arrival',date=day,code='128')=>code+'|'+date+'|'+type;
const make=(exempt=()=>false)=>{
 const ctx=vm.createContext({lmAttendanceExempt:exempt,lmPayRound:n=>Math.round((Number(n)+Number.EPSILON)*100)/100,lmPayNum:n=>Number(n)||0});
 vm.runInContext(part('function lmPayAttendanceGrace(','function lmPayOpenAttendanceIncident('),ctx);
 return ctx;
};
const data=(ctx,min,requests=[],incidents={},type='late_arrival')=>JSON.parse(JSON.stringify(ctx.lmPayAttendanceIncidents(new Map([[key(type),min]]),requests,incidents,{},period)))[0];
test('company grace: 9:29 and 9:30 do not create sanction; 9:31 is full 31 minutes, not 1',()=>{
 const c=make();
 for(const minutes of [1,29,30]){const r=data(c,minutes);assert.equal(r.minutes,0);assert.equal(r.state,'EXCUSED');assert.deepEqual(r.clauses,[]);}
 const r=data(c,31);assert.equal(r.minutes,31);assert.equal(r.actual,31);assert.equal(r.state,'PROPOSED');assert.deepEqual(r.clauses,['2-أ','2-ب']);
 assert.deepEqual(data(c,60).clauses,['2-أ','2-ب']);assert.equal(data(c,61).state,'ATTENDANCE_REVIEW');
 assert.throws(()=>c.lmPayAttendanceGrace(-1),/INVALID/);
});
test('early leave has its own inclusive 20-minute grace; 21 retains full minutes, disruption is never guessed',()=>{
 const c=make();
 for(const minutes of [1,19,20]){const r=data(c,minutes,[],{},'early_leave');assert.equal(r.minutes,0);assert.equal(r.state,'EXCUSED');assert.deepEqual(r.clauses,[]);}
 const r=data(c,21,[],{},'early_leave');assert.equal(r.minutes,21);assert.deepEqual(r.clauses,['6','7']);assert.equal(r.state,'PROPOSED');
 const permit=(consumed,status='Approved')=>({code:'128',date:day,type:'early_leave',status,consumed,review:'PROVISIONAL_USAGE'});
 assert.equal(data(c,40,[permit(20)],{},'early_leave').minutes,0);
 assert.equal(data(c,41,[permit(20)],{},'early_leave').minutes,21);
 assert.equal(data(c,21,[permit(0,'Pending')],{},'early_leave').state,'PERMISSION_REVIEW');
});
const permit=(override={})=>({code:'128',date:day,type:'late_arrival',status:'Approved',consumed:31,covered:31,review:'PROVISIONAL_USAGE',...override});
test('approved permission applied first; balance excess is not misconduct, unresolved permissions block proposal',()=>{
 const c=make();
 assert.equal(data(c,31,[permit()]).state,'EXCUSED');
 assert.equal(data(c,31,[permit({covered:0})]).state,'EXCUSED');
 assert.equal(data(c,60,[permit({consumed:29,covered:29})]).minutes,31);
 assert.equal(data(c,45,[permit({consumed:20,covered:20})]).minutes,0);
 for(const r of [[permit({status:'Pending'})],[permit(),permit()],[permit({consumed:null})],[permit({review:'PRIOR_PERMISSION_REVIEW'})]]){
  const x=data(c,31,r);assert.equal(x.state,'PERMISSION_REVIEW');assert.equal(x.minutes,null);assert.deepEqual(x.clauses,[]);
 }
 assert.equal(data(c,31,[permit({status:'Rejected'})]).minutes,31);
});
test('exempt employees, nonverified/zero evidence, and out-of-period dates never generate candidates',()=>{
 assert.equal(data(make(()=>true),31),undefined);const c=make();
 assert.equal(data(c,0),undefined);assert.equal(data(c,NaN),undefined);
 assert.equal(c.lmPayAttendanceIncidents(new Map([[key('late_arrival','2026-12-20'),31]]),[],{}, {},period).length,0);
});
test('manual, rejected or approved matching incidents suppress duplicate creation; different employees/types are independent',()=>{
 const c=make();
 for(const status of ['Pending','Approved','Rejected','Cancelled','Executed']){
  const x=data(c,31,[],{'128':{manual:{date:day,clause:'1-أ',group:1,status}}});assert.equal(x.state,'EXISTING');assert.equal(x.existing[0].id,'manual');
 }
 assert.equal(data(c,31,[],{'129':{manual:{date:day,clause:'2-أ',group:1,status:'Approved'}}}).state,'PROPOSED');
 assert.equal(data(c,31,[],{'128':{manual:{date:day,clause:'6',group:1,status:'Approved'}}}).state,'PROPOSED');
});
function submissionFixture({frozen=false,stale=false,existing=false,committed=true,admin=true,minutes=31}={}){
 const c=make(),x=data(c,minutes);let writes=[],refresh=0,reads=[];
 const stored=existing?{manual:{date:day,group:1,clause:'2-أ',status:'Approved'}}:{};
 Object.assign(c,{lmPortalRequirePermission:async()=>({uid:'u'}),portalIsAdmin:()=>admin,portalAuth:{currentUser:{uid:'u'}},lmPayrollState:{month:'2027-01'},
  lmPayLinkAttendance:async()=>({attendanceIncidents:[stale?{...x,minutes:32}:x]}),lmPayAutoSchedule:()=>refresh++,firebase:{database:{ServerValue:{TIMESTAMP:123}}},
  db:{ref(path){reads.push(path);return {once:async()=>({exists:()=>frozen,val:()=>stored}),child(id){return {transaction:async updater=>{const v=updater(committed?null:{status:'Pending'});if(v)writes.push({path,id,v});return {committed:!!v};}}}};}}
 });
 return {c,x,writes,reads,get refresh(){return refresh}};
}
test('submission rechecks current user, frozen state, live attendance and duplicate records; writes existing pending schema only',async()=>{
 const h=submissionFixture();
 assert.equal(await h.c.lmPaySubmitAttendanceIncident(period.id,h.x,'2-أ','Verified circumstance'),true);
 assert.equal(h.writes.length,1);assert.equal(h.writes[0].path,'disciplinary_incidents/128');assert.equal(h.writes[0].id,'attendance_'+day+'_late_arrival');
 const v=h.writes[0].v;assert.equal(v.status,'Pending');assert.equal(v.clause,'2-أ');assert.equal(v.group,1);assert.equal(v.actorUid,'u');assert.match(v.notes,/31/);assert.equal(v.sanction,undefined);assert.equal(v.repetition,undefined);assert.equal(h.refresh,1);
 for(const opts of [{frozen:true},{stale:true},{existing:true},{committed:false},{admin:false}]){const a=submissionFixture(opts);await assert.rejects(a.c.lmPaySubmitAttendanceIncident(period.id,a.x,'2-أ','Evidence'));assert.equal(a.writes.length,0);}
 const a=submissionFixture();await assert.rejects(a.c.lmPaySubmitAttendanceIncident(period.id,a.x,'10','Evidence'));assert.equal(a.writes.length,0);
});
test('integration consumes only closed validated regular-shift evidence; mission, security, single punches and special days excluded',()=>{
 const p=part('async function lmPayLinkAttendance(','function lmPayPermissionDayPreview(');
 assert.match(p,/if\(lmSecurityPlan\(plan\)\)continue/);assert.match(p,/new Set\(times\)\.size<2/);assert.match(p,/if\(!mission&&/);
 assert.match(p,/cairoHour<9/);assert.match(p,/SHIFT_EXCEPTION/);assert.match(p,/ADMINISTRATIVE_DECISION/);
 assert.match(p,/lmPayAttendanceIncidents\(disciplineEvidence,linkedResult\.permissions,disciplinary,policies,period\)/);
 assert.match(p,/const verifiedDates=new Set\(daily\.filter/);assert.match(p,/lmPayAddAbsenceEvidence\(disciplineEvidence,\{plans,exceptions,windows,observed,verifiedDates,/);
 assert.doesNotMatch(p,/disciplinary_incidents[^\n]+\.set\(/);
 assert.match(app,/lmPayRenderAttendanceIncidents\(host,link,/);
});
test('pending candidate never becomes a financial penalty; existing approved incident feeds unchanged five-day settlement',()=>{
 const c=make();vm.runInContext(part('function lmPayDisciplinaryInventory(','function lmCancelDisciplinary('),c);
 const base={date:day,clause:'2-أ',group:1,sanction:'نصف يوم'},prior={'2026-12':{status:'PILOT_APPROVED',endExclusive:period.start,rows:{}}};
 let out=c.lmPayDisciplinaryInventory({'128':{one:{...base,status:'Pending'}}},period,prior);
 assert.equal(out.length,0);
 out=c.lmPayDisciplinaryInventory({'128':{one:{...base,status:'Approved'}}},period,prior);
 assert.equal(out.length,1);assert.equal(out[0].days,.5);
});

test('actual late-time deduction is full minutes after grace, rounded once, separately from approved sanctions',()=>{
 const c=make();const ev=new Map([[key('late_arrival','2026-12-25'),29],[key('late_arrival','2026-12-26'),30],[key(),31],[key('early_leave'),52]]);
 const rows=c.lmPayAttendanceLateness(ev,c.lmPayAttendanceIncidents(ev,[],{}, {},period),{});
 assert.equal(rows['128'].minutes,31);assert.equal(rows['128'].verifiedDays,3);assert.equal(c.lmPayAttendanceLateAmount(rows['128'],9600),20.67);
 assert.equal(c.lmPayAttendanceLateAmount(undefined,9600),null);
 Object.assign(c,{getEmployeeCode:e=>e.code,lmPayrollState:{month:period.id},lmPayAttendanceLink:{month:period.id,period,byCode:{'128':{verifiedDays:3,day:0,night:0}},latenessByCode:rows,disciplinary:[{code:'128',days:.5}]}});
 vm.runInContext(part('function lmPayLinkedInput(','function lmPayMonthPickerMarkup('),c);
 const input=c.lmPayLinkedInput({code:'128'},{gross:9600,lateness:100,penalty:0});
 assert.equal(input.lateness,20.67);assert.equal(input.latenessManualPrevious,100);assert.equal(input.penalty,160);assert.equal(input.latenessMinutes,31);
 assert.equal(c.lmPayLinkedInput({code:'129'},{gross:9600,lateness:50,penalty:0}).lateness,50);
 assert.match(app,/r.input.latenessUnresolved>0/);
});
test('unresolved permissions above grace block final source, grace-only time remains zero',()=>{
 const c=make(),ev=new Map([[key(),31]]);
 const rows=c.lmPayAttendanceLateness(ev,c.lmPayAttendanceIncidents(ev,[permit({status:'Pending'})],{}, {},period),{});
 assert.equal(rows['128'].unresolved,1);assert.equal(rows['128'].minutes,0);
 const small=new Map([[key(),30]]);assert.equal(c.lmPayAttendanceLateness(small,c.lmPayAttendanceIncidents(small,[permit({status:'Pending'})],{}, {},period),{})['128'].unresolved,0);
});

test('approved auto incident cannot freeze after corrected evidence or duplicate approved incident',()=>{
 const c=make(),id='attendance_'+day+'_late_arrival',v={date:day,clause:'2-أ',group:1,status:'Approved',notes:'Attendance / الحضور: فعلي 31 د؛ مأذون 0 د؛ مدة المخالفة 31 د. reason'};
 const incidents={'128':{[id]:v}};
 const evidence=new Map([[key(),31]]);
 const candidates=c.lmPayAttendanceIncidents(evidence,[],incidents,{},period);
 assert.equal(c.lmPayAttendanceSanctionIssues(candidates,incidents,period).length,0);
 for(const min of [0,29,30,32,61]){
  const changed=c.lmPayAttendanceIncidents(new Map([[key(),min]]),[],incidents,{},period);
  assert.equal(c.lmPayAttendanceSanctionIssues(changed,incidents,period).length,1);
 }
 const duplicate={'128':{[id]:v,manual:v}};
 assert.equal(c.lmPayAttendanceSanctionIssues(c.lmPayAttendanceIncidents(evidence,[],duplicate,{},period),duplicate,period).length,1);
});

test('potential absence requires scheduled ordinary work, closed dates and credible imports, no work evidence or excuse',()=>{
 const c=make(),date=day,code='128',plan={code,date,shift:'A',pattern:'short',kind:'WORK'},k=code+'|'+date;
 Object.assign(c,{lmV5ShiftAdd:(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10),lmV5ShiftKey:(c,d)=>c+'|'+d,lmIsHoliday:(d,h)=>h.includes(d)});
 function scan(overrides={}){const ev=new Map();c.lmPayAddAbsenceEvidence(ev,{plans:{[k]:plan},exceptions:{},windows:new Map([[code,{start:period.start,last:day}]]),observed:new Set(),verifiedDates:new Set([day]),leaves:{},missions:{},permissions:[],policies:{},holidayRanges:[],temporaryRules:[],today:'2026-12-30',cairoHour:10,...overrides});return ev;}
 const evidence=scan();assert.equal(evidence.size,1);const r=c.lmPayAttendanceIncidents(evidence,[],{}, {},period)[0];assert.equal(r.type,'absence');assert.equal(r.state,'PROPOSED');assert.deepEqual([...r.clauses],['10']);
 for(const override of [{verifiedDates:new Set()},{cairoHour:8},{observed:new Set([k])},{holidayRanges:[date]},{temporaryRules:[{from:date,to:date}]},{exceptions:{[k]:{kind:'CANCEL'}}},{plans:{[k]:{...plan,kind:'REST'}}},{plans:{[k]:{...plan,kind:'LEAVE'}}},{plans:{[k]:{...plan,shift:'D',pattern:'security'}}},{leaves:{[code]:{one:{status:'Pending',startDate:date,endDate:date}}}},{missions:{[code]:{one:{status:'Approved',date}}}},{permissions:[{code,date,status:'Pending'}]}])assert.equal(scan(override).size,0);
 const existing={128:{one:{date,group:1,clause:'10',status:'Pending'}}};
 assert.equal(c.lmPayAttendanceIncidents(evidence,[],existing,{},period)[0].state,'EXISTING');
 assert.equal(c.lmPayAttendanceLateness(evidence,[r],{})[code],undefined);
});
test('HR register reuses existing detector and writes only pending after live verification',async()=>{
 const a=submissionFixture();Object.assign(a.c,{hrActivePage:'disciplinary',lmActiveCycleMonth:()=>period.id});
 assert.equal(await a.c.lmPaySubmitAttendanceIncident(period.id,a.x,'2-أ','Verified',{fromDiscipline:true}),true);
 assert.equal(a.writes[0].v.status,'Pending');
 assert.match(app,/lmPayRenderAttendanceIncidents\(auto,link,names,\{fromDiscipline:true/);
});

test('long delay can request all three exceptions; no invented sanction, no immediate waiver',async()=>{
 for(const exceptionKind of ['manager','humanitarian','force_majeure']){
  const h=submissionFixture({minutes:75});
  assert.equal(h.x.state,'ATTENDANCE_REVIEW');
  await h.c.lmPaySubmitAttendanceIncident(period.id,h.x,'EXCEPTION','Manager reference / documented excuse',{exceptionKind});
  const v=h.writes[0].v;
  assert.equal(v.status,'Pending');assert.equal(v.clause,'EXCEPTION');assert.equal(v.sanction,undefined);assert.equal(h.c.lmDiscExceptionRequest(v),exceptionKind);
  const r=data(h.c,75,[],{128:{[h.x.id]:v}});assert.equal(r.state,'EXISTING');assert.equal(r.waiveLate,false);
 }
 for(const opts of [{frozen:true},{stale:true},{existing:true},{admin:false}]){
  const h=submissionFixture({minutes:75,...opts});await assert.rejects(h.c.lmPaySubmitAttendanceIncident(period.id,h.x,'EXCEPTION','Reason',{exceptionKind:'manager'}));assert.equal(h.writes.length,0);
 }
 const h=submissionFixture({minutes:75});await assert.rejects(h.c.lmPaySubmitAttendanceIncident(period.id,h.x,'EXCEPTION','',{exceptionKind:'manager'}));await assert.rejects(h.c.lmPaySubmitAttendanceIncident(period.id,h.x,'EXCEPTION','Reason',{exceptionKind:'bogus'}));
});
test('reviewed exception scope preserves actual evidence and only explicit verified late-time waiver changes deduction',()=>{
 const c=make(),id='attendance_'+day+'_late_arrival',ev=new Map([[key(),75]]);
 const v={code:'128',date:day,clause:'EXCEPTION',group:1,status:'Rejected',reviewUid:'reviewer',reviewAt:123,notes:'ATTENDANCE_EXCEPTION_V1:manager\nAttendance / الحضور: فعلي 75 د؛ مأذون 0 د؛ مدة المخالفة 75 د. manager reference'};
 for(const scope of ['discipline','late_time']){
  const record={...v,reviewReason:'ATTENDANCE_EXCEPTION_APPROVED_V1:manager:'+scope+'\nDocumented'};
  const records={128:{[id]:record}},r=data(c,75,[],records);
  assert.equal(r.state,'EXCEPTION_APPROVED');assert.equal(r.actual,75);assert.equal(r.minutes,75);assert.equal(r.waiveLate,scope==='late_time');
  assert.equal(c.lmPayAttendanceLateness(ev,[r],{})['128'].minutes,scope==='late_time'?0:75);
  const changed=data(c,76,[],records);assert.equal(changed.state,'EXCEPTION_REVIEW');assert.equal(changed.waiveLate,false);
  assert.equal(data(c,75,[permit({status:'Pending'})],records).waiveLate,false);
  assert.equal(data(c,75,[],{128:{[id]:record,manual:{date:day,group:1,clause:'2-أ',status:'Approved'}}}).waiveLate,false);
  assert.equal(data(c,75,[],{128:{[id]:{...record,reviewUid:''}}}).waiveLate,false);
  assert.equal(data(c,75,[],{129:{[id]:record}}).waiveLate,false);
 }
});
