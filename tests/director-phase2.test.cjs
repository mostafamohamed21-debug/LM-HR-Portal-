const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {ref,get,set,update,serverTimestamp}=require('firebase/database');
const ADMIN='iwiAJHISsqaMAVtT3NG3SNqaQ7m2',ROLE='commercial_technical_director';
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-lm-director',database:{rules:fs.readFileSync('firebase_commercial_technical_director.json','utf8')}});
 let n=0;const ok=async(label,p)=>{await assertSucceeds(p);console.log('PASS allow:',label);n++};const no=async(label,p)=>{await assertFails(p);console.log('PASS deny:',label);n++};
 const db=u=>env.authenticatedContext(u).database(),admin=db(ADMIN),dir=db('director'),staff=db('staff'),ess=db('ess128'),read=(d,p)=>get(ref(d,p)),write=(d,p,v)=>set(ref(d,p),v);
 const permissions={dashboard:{view:true},employees:{view:true},leave:{view:true,approve:true},'service-center':{view:true,approve:true},attendance:{view:true},payroll:{view:true},appraisal:{view:true}};
 const finish=(path,status,by=ADMIN,connection=admin)=>update(ref(connection,path),{status,reviewedBy:by,reviewedAt:serverTimestamp()});
 const review=(decision='Approved',actorUid='director')=>({decision,actorUid,reviewedAt:serverTimestamp()});
 const summary={gross:2000,overtime:200,employeeCount:2,actorUid:ADMIN,publishedAt:serverTimestamp(),cycleComplete:true};
 const req=(code,type='annual')=>({code,type,status:'Pending',startDate:'2026-12-16',endDate:'2026-12-17'});
 try{
 await env.clearDatabase();
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database()),{
 employees_v2:{2:{code:'2'},11:{code:'11'},12:{code:'12'},128:{code:'128'}},
 portal_access:{director:{role:ROLE,status:'Active',code:'2',permissions:{employees:{view:true},dashboard:{view:true},attendance:{view:true},payroll:{view:true},appraisal:{view:true}}},staff:{role:'staff',code:'11',status:'Active',permissions:{leave:{view:true,approve:true},'service-center':{view:true,approve:true}}}},
 ess_accounts:{128:{authUid:'ess128',status:'Active'}},
 leave_requests:{2:{self:req('2','unpaid')},11:{manager:req('11'),done:{...req('11'),status:'Approved'}},12:{ordinary:req('12')},128:{unpaid:req('128','unpaid'),ordinary:req('128')}},
 loan_requests:{128:{loan:{code:'128',status:'Pending',amount:500}},2:{self:{code:'2',status:'Pending',amount:500}}}
 }));
 await no('legacy director has no implicit leave access',read(dir,'leave_requests'));
 await no('legacy director has no implicit loan access',read(dir,'loan_requests'));
 await ok('admin grants optional director modules',write(admin,'portal_access/director/permissions',permissions));
 await no('director cannot award self permissions',write(dir,'portal_access/director/permissions/appraisal/approve',true));
 await ok('admin may grant director payroll approval',write(admin,'portal_access/director/permissions/payroll/approve',true));await ok('admin revokes grant',write(admin,'portal_access/director/permissions/payroll/approve',null));
 await no('unknown action rejected',write(admin,'portal_access/director/permissions/leave/unknown',true));
 await ok('leave permission independent of employee file view',write(admin,'portal_access/director/permissions/employees',null));await ok('restore explicitly granted employee view',write(admin,'portal_access/director/permissions/employees',{view:true}));
 await ok('admin can turn off individual view',write(admin,'portal_access/director/permissions/dashboard',null));
 await no('director cannot add reporting managers',write(dir,'director_manager_roster/11',true));
 await no('admin cannot add director to own roster',write(admin,'director_manager_roster/2',true));
 await ok('admin identifies department manager',write(admin,'director_manager_roster/11',true));
 await ok('director can read roster',read(dir,'director_manager_roster'));
 await ok('director can view leave requests',read(dir,'leave_requests'));
 await ok('director can view loan requests',read(dir,'loan_requests'));
 await no('director cannot directly change leave status',write(dir,'leave_requests/11/manager/status','Approved'));
 await no('director cannot directly change loan status',write(dir,'loan_requests/128/loan/status','Approved'));
 await no('director cannot approve own leave',write(dir,'director_request_reviews/leave_requests/2/self',review()));
 await no('director cannot approve own loan',write(dir,'director_request_reviews/loan_requests/2/self',review()));
 await no('director cannot review normal employee annual leave',write(dir,'director_request_reviews/leave_requests/12/ordinary',review()));
 await no('director cannot review completed leave',write(dir,'director_request_reviews/leave_requests/11/done',review()));
 await no('director cannot review missing request',write(dir,'director_request_reviews/loan_requests/128/missing',review()));
 await no('director cannot spoof decision actor',write(dir,'director_request_reviews/leave_requests/11/manager',review('Approved',ADMIN)));
 await no('staff cannot use director approval even with approve flag',write(staff,'director_request_reviews/leave_requests/11/manager',review('Approved','staff')));
 await no('ESS cannot read director decision queue',read(ess,'director_request_reviews/leave_requests'));
 await no('HR cannot execute manager leave before approval',finish('leave_requests/11/manager','Approved'));
 await no('HR cannot execute unpaid leave before approval',finish('leave_requests/128/unpaid','Approved'));
 await no('HR cannot execute loan before approval',finish('loan_requests/128/loan','Approved'));
 await ok('ordinary employee leave unaffected',finish('leave_requests/12/ordinary','Approved'));
 await ok('director approves manager leave',write(dir,'director_request_reviews/leave_requests/11/manager',review()));
 await no('director cannot overwrite decision',write(dir,'director_request_reviews/leave_requests/11/manager',review('Rejected')));
 await no('director cannot delete decision',write(dir,'director_request_reviews/leave_requests/11/manager',null));
 await no('HR cannot execute contradictory decision',finish('leave_requests/11/manager','Rejected'));
 await no('ordinary staff cannot execute routed manager leave',finish('leave_requests/11/manager','Approved','staff',staff));
 await ok('HR executes approved manager leave',finish('leave_requests/11/manager','Approved'));
 await ok('director approves unpaid leave',write(dir,'director_request_reviews/leave_requests/128/unpaid',review()));
 await ok('HR executes approved unpaid leave',finish('leave_requests/128/unpaid','Approved'));
 await ok('director rejects loan',write(dir,'director_request_reviews/loan_requests/128/loan',review('Rejected')));
 await no('HR cannot approve rejected loan',finish('loan_requests/128/loan','Approved'));
 await ok('HR executes rejected loan',finish('loan_requests/128/loan','Rejected'));
 await ok('admin publishes cycle summary',write(admin,'director_payroll_summaries/2026-12',summary));
 await ok('director sees summary',read(dir,'director_payroll_summaries'));
 await no('director cannot publish summary',write(dir,'director_payroll_summaries/2026-12',{...summary,actorUid:'director'}));
 await no('ESS cannot see summary',read(ess,'director_payroll_summaries'));
 await no('admin cannot publish malformed cycle',write(admin,'director_payroll_summaries/2026-13',summary));
 await ok('admin disables leave approval only',write(admin,'portal_access/director/permissions/leave/approve',null));
 await ok('view still allowed',read(dir,'leave_requests'));
 await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database(),'leave_requests/11/second'),req('11')));
 await no('read-only director cannot approve leave',write(dir,'director_request_reviews/leave_requests/11/second',review()));
 await ok('admin disables leave views',write(admin,'portal_access/director/permissions/leave',null));
 await no('revoked leave view enforced',read(dir,'leave_requests'));
 await ok('admin can reduce account to payroll view only',write(admin,'portal_access/director/permissions',{payroll:{view:true}}));
 await no('revoked loan view enforced',read(dir,'loan_requests'));
 await ok('admin can remove every view',write(admin,'portal_access/director/permissions',null));
 await no('all views revoked: no payroll summary',read(dir,'director_payroll_summaries'));
 await ok('admin stops director',write(admin,'portal_access/director/status','Stopped'));
 await no('stopped director cannot see summary',read(dir,'director_payroll_summaries'));
 // Actual pure application functions.
 const app=fs.readFileSync('app.js','utf8');const block=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
 const context=vm.createContext({hrText:(_,en)=>en,lm3Money:n=>String(n),console});
 vm.runInContext(block('function lmDirectorPreviousMonth','async function lmDirectorPublishPayrollSummary')+block('function lmDirectorAttendanceStats','async function lmDirectorAttendance()'),context);
 assert.equal(vm.runInContext("lmDirectorPreviousMonth('2027-01')",context),'2026-12');n++;
 assert.equal(vm.runInContext('lmDirectorPercent(200,2000)',context),'10.00%');n++;
 assert.equal(vm.runInContext('lmDirectorPercent(1,0)',context),'—');n++;
 assert.equal(vm.runInContext("lmDirectorPayrollKPIs({}, {'2026-12':{gross:2000,overtime:200},'2026-11':{gross:1000,overtime:100}},'2026-12')[1][1]",context),'100.00%');n++;
 assert.equal(vm.runInContext("lmDirectorPayrollKPIs({}, {},'2026-12')[2][1]",context),'—');n++;
 const result=vm.runInContext("lmDirectorAttendanceStats({1:{'2026-12-01':{entry:'x',shift:'A',status:'CALCULATED_A'}},2:{'2026-12-01':{entry:'',shift:'A',status:'NO_PUNCH'}},3:{'2026-12-01':{entry:'x',shift:'A',status:'REST'}}},'2026-12-01')",context);
 assert.deepEqual(JSON.parse(JSON.stringify(result)),{records:3,present:2,scheduled:2,scheduledPresent:1});n++;
 console.log('TOTAL PHASE 2 PASSED:',n);
 }finally{await env.cleanup();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
