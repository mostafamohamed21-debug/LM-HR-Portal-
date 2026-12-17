const fs=require('node:fs'),{initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {ref,get,set,serverTimestamp}=require('firebase/database');
const ADMIN='iwiAJHISsqaMAVtT3NG3SNqaQ7m2',ROLE='commercial_technical_director';
const permissions={employees:{view:true},appraisal:{view:true},'service-center':{view:true},attendance:{view:true},leave:{view:true},disciplinary:{view:true}};
const rules=fs.readFileSync('firebase_commercial_technical_director.json','utf8');
(async()=>{const env=await initializeTestEnvironment({projectId:'demo-lm-director',database:{rules}});let n=0;
const db=u=>env.authenticatedContext(u).database(),a=db(ADMIN),m=db('mgr'),d=db('dir'),ess=db('ess'),anon=env.unauthenticatedContext().database();
const read=(x,p)=>get(ref(x,p)),write=(x,p,v)=>set(ref(x,p),v);
const ok=async(l,p)=>{await assertSucceeds(p);n++;console.log('PASS allow:',l)},no=async(l,p)=>{await assertFails(p);n++;console.log('PASS deny:',l)};
try{await env.clearDatabase();await env.withSecurityRulesDisabled(ctx=>write(ctx.database(),'/',{
 employees_v2:{110:{'الإدارة ':'Finance'},111:{'الإدارة ':'Finance'},197:{'الإدارة ':'Engineering'},2:{'الإدارة ':'Executive'}},
 portal_access:{mgr:{code:'110',role:'staff',status:'Active',permissions},dir:{code:'2',role:ROLE,status:'Active',permissions}},
 portal_scope_drafts:{110:{mode:'own_department'},2:{mode:'employees',targetMap:{197:true}}},
 ess_accounts:{111:{authUid:'ess',status:'Active'}},
 loan_requests:{111:{r:{code:'111',amount:3000,status:'Pending'}},197:{r:{code:'197',amount:5000,status:'Pending'}},2:{r:{code:'2',amount:6000,status:'Pending'}}},
 appraisal_manager_submissions:{111:{'2026-11':{status:'MANAGER_APPROVED',total:90}},197:{'2026-11':{status:'MANAGER_APPROVED',total:80}}},
 appraisal_monthly:{111:{'2026-11':{status:'APPROVED',total:91}},197:{'2026-11':{status:'APPROVED',total:81}}},
 manager_attendance_results:{111:{'2026-12-01':{hours:8}},197:{'2026-12-01':{hours:7}}},
 leave_requests:{111:{r:{code:'111',status:'Pending'}},197:{r:{code:'197',status:'Pending'}}},
 disciplinary_incidents:{111:{r:{code:'111',status:'Approved'}},197:{r:{code:'197',status:'Approved'}}},
 payroll_published:{111:{'2026-11':{gross:100,net:80}},197:{'2026-11':{gross:200,net:180}}}
}));
for(const p of ['loan_requests','appraisal_monthly','appraisal_manager_submissions','manager_attendance_results','leave_requests','disciplinary_incidents']){
 await ok('admin '+p,read(a,p+'/111'));await ok('manager own department '+p,read(m,p+'/111'));await no('manager other department '+p,read(m,p+'/197'));await no('manager root '+p,read(m,p));await ok('director selected employee '+p,read(d,p+'/197'));await no('director unselected employee '+p,read(d,p+'/111'));
}
await no('not granted payroll',read(m,'payroll_published/111'));await ok('ESS own request preserved',read(ess,'loan_requests/111'));await no('ESS other employee',read(ess,'loan_requests/197'));await no('ESS appraisal',read(ess,'appraisal_monthly/111'));await no('anonymous loan',read(anon,'loan_requests/111'));
await no('manager cannot overwrite approval result',write(m,'appraisal_monthly/111/2026-11/total',100));await no('manager cannot overwrite loan amount',write(m,'loan_requests/111/r/amount',0));
await ok('admin revokes service-center view',write(a,'portal_access/mgr/permissions/service-center',null));await no('revoked loan access',read(m,'loan_requests/111'));await ok('admin revokes appraisal view',write(a,'portal_access/mgr/permissions/appraisal',null));await no('revoked appraisal access',read(m,'appraisal_monthly/111'));await no('revoked submission access',read(m,'appraisal_manager_submissions/111'));
await ok('admin restores appraisal view',write(a,'portal_access/mgr/permissions/appraisal',{view:true}));await ok('admin revokes employee view',write(a,'portal_access/mgr/permissions/employees',null));await no('employee profile without employee view',read(m,'appraisal_monthly/111'));
await ok('director scope still selected',read(d,'appraisal_monthly/197'));await no('director cannot see old ESS code 2 without selected scope',read(d,'loan_requests/2'));
console.log('EMPLOYEE SECTIONS RULES PASSED:',n);
}finally{await env.cleanup();}})().catch(e=>{console.error(e);process.exitCode=1;});
