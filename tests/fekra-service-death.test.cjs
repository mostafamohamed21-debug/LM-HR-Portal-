'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const closing=require('../payroll-closing-reports.js');
const app=fs.readFileSync('app.js','utf8');
const extract=(start,end)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)));
const plain=v=>JSON.parse(JSON.stringify(v));
function fixture({lang='ar',confirm=true,admin=true}={}){
 const emp={code:'9001',_firebasePath:'employees_v2/9001',gross:9500,hr_service_lifecycle:{status:'active'}};
 let options,save,reason,end,writes=[],dialogs=[],closed=false;
 const c=vm.createContext({currentLang:lang,allEmployees:[emp],getEmployeeCode:e=>e.code,portalAuth:{currentUser:{uid:'test-admin'}},portalIsAdmin:()=>admin,
  PORTAL_EMPLOYEE_COLLECTION:'employees_v2',db:{ref:path=>({push:()=>({key:'event1'}),once:async()=>({val:()=>({})}),update:async changes=>writes.push({path,changes:plain(changes)})})},firebase:{database:{ServerValue:{TIMESTAMP:123}}},
  lm23Now:()=> '2026-12-30',lm23SixtyDate:()=>null,lm23AlertNeeded:()=>false,
  lm24Modal:(title,build)=>build({append(){}},()=>{closed=true}),lm24Field:(card,label,opts)=>{options=plain(opts);return reason={value:''}},lm24Date:(card,label,value)=>end={value},lm24El:()=>({}),lm24Actions:(card,close,fn)=>{save=fn},
  lmDialog:async(msg,ask)=>{dialogs.push(msg);return ask?confirm:true},
  lm3Num:Number,lmBField:()=>12,lm3Hire:()=> '2020-01-01',LM13:{date:x=>x},lmLeaveUsed:()=>2,lmLeaveBalanceState:()=>({opening:12,earned:3.5,used:2,remaining:13.5}),lm3Salary:e=>e.gross,
  lm22RenderLifecycle(){},filterEmployees(){},updateDashboardStats(){}
 });
 vm.runInContext(app.match(/^const LM23_REASONS=.*$/m)[0]+'\n'+extract('function lm22Text(','function lm23Now(')+extract('function lmLeaveEndSnapshot(','async function lm24Restore(')+extract('function lm22EditLifecycle(','function lm24Renew('),c);
 c.lm22EditLifecycle('9001');
 return {emp,c,options,choose:async (code='death',date='2026-12-30')=>{reason.value=code;end.value=date;await save({disabled:false})},writes,dialogs,closed:()=>closed};
}
test('death is offered in both languages without removing existing reasons',()=>{
 for(const [lang,label] of [['ar','الوفاة'],['en','Death']]){
  const f=fixture({lang});assert.deepEqual(f.options.find(x=>x[0]==='death'),['death',label]);
  assert.deepEqual(f.options.map(x=>x[0]),['','resignation','retirement','abandonment','dismissal','contract_expiry','death']);
 }
});
test('confirmed death uses existing atomic archive, history and estimated settlement path; no salary or balance write',async()=>{
 const f=fixture();await f.choose();assert.equal(f.writes.length,1);const {path,changes}=f.writes[0];
 assert.equal(path,'employees_v2/9001');assert.deepEqual(Object.keys(changes).sort(),['hr_leave_end_service_snapshot','hr_service_history/event1','hr_service_lifecycle']);
 assert.equal(changes.hr_service_lifecycle.status,'ended');assert.equal(changes.hr_service_lifecycle.reason,'death');assert.equal(changes.hr_service_lifecycle.endDate,'2026-12-30');assert.notEqual(changes.hr_service_lifecycle.retirementDecision,'end');
 assert.equal(changes['hr_service_history/event1'].next.reason,'death');assert.equal(changes['hr_service_history/event1'].action,'END_SERVICE_ARCHIVE');assert.equal(changes.hr_leave_end_service_snapshot.reason,'death');assert.equal(changes.hr_leave_end_service_snapshot.simulationOnly,true);assert.equal(f.emp.gross,9500);assert.equal(f.closed(),true);
 const record={hr_service_lifecycle:changes.hr_service_lifecycle,hr_service_history:{event1:changes['hr_service_history/event1']}};
 for(const [lang,label] of [['ar','الوفاة'],['en','Death']]){
  const reason=vm.runInContext("r=>LM23_REASONS[r]?.["+ (lang==='ar'?0:1)+"]",f.c);
  const rows=closing.departures({'9001':record},'2026-12',{reason});assert.equal(rows[0].reason,label);assert.equal(rows[0].revision,'event1');
 }
});
test('cancelled confirmation, future date or non-admin never writes',async()=>{
 for(const settings of [{confirm:false},{admin:false}]){const f=fixture(settings);await f.choose();assert.equal(f.writes.length,0);assert.equal(f.closed(),false);}
 const f=fixture();await f.choose('death','2026-12-31');assert.equal(f.writes.length,0);assert.equal(f.closed(),false);
});
