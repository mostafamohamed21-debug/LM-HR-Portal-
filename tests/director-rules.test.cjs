const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {ref,get,set,update,serverTimestamp,query,orderByChild,equalTo,enableLogging}=require('firebase/database');
const fs=require('node:fs'),assert=require('node:assert/strict');
const ADMIN='iwiAJHISsqaMAVtT3NG3SNqaQ7m2',ESS2='M71mbs2B5lVSJtRfL4790Dc692H3',ROLE='commercial_technical_director';
const permissions=Object.fromEntries(['dashboard','employees','attendance','payroll','appraisal'].map(x=>[x,{view:true}]));
const proof='a'.repeat(64);
async function main(){
 if(process.env.LM_DEBUG)enableLogging(true);
 const env=await initializeTestEnvironment({projectId:'demo-lm-director',database:{rules:fs.readFileSync('firebase_commercial_technical_director.json','utf8')}});
 let passed=0;const ok=async(label,promise)=>{await assertSucceeds(promise);console.log('PASS allow:',label);passed++};const no=async(label,promise)=>{await assertFails(promise);console.log('PASS deny:',label);passed++};
 const db=(uid,token={})=>env.authenticatedContext(uid,token).database();
 const hr=db('hr-uid',{email:'portal-20@staff.lactomisr.invalid'});
 const admin=db(ADMIN), director=db('director-uid',{email:'portal-2@staff.lactomisr.invalid'}), manager=db('manager-uid',{email:'portal-11@staff.lactomisr.invalid'}), payroll=db('payroll-uid',{email:'portal-122@staff.lactomisr.invalid'}), security=db('security-uid',{email:'portal-155@staff.lactomisr.invalid'}), ess2=db(ESS2), ess128=db('ess128'), attacker=db('attacker',{email:'portal-2@staff.lactomisr.invalid'}), newcomer=db('staff-new',{email:'portal-99@staff.lactomisr.invalid'});
 const read=(d,p)=>get(ref(d,p));const write=(d,p,v)=>set(ref(d,p),v);
 try{
 await env.clearDatabase();
 await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database()),{
 employees_v2:{2:{code:'2','الإدارة ':'Executive'},11:{code:'11','الإدارة ':'Production'},12:{code:'12','الإدارة ':'Production'},20:{code:'20','الإدارة ':'HR'},99:{code:'99','الإدارة ':'Production'},122:{code:'122','الإدارة ':'HR'},128:{code:'128','الإدارة ':'QC'},155:{code:'155','الإدارة ':'Security'}},
 portal_access:{'manager-uid':{code:'11',role:'staff',status:'Active',permissions:{employees:{view:true},attendance:{view:true},appraisal:{view:true,approve:true},disciplinary:{view:true,create:true,approve:true}}},'hr-uid':{code:'20',role:'staff',status:'Active',permissions:{employees:{view:true},attendance:{view:true}}},'payroll-uid':{code:'122',role:'staff',status:'Active',permissions:{payroll:{view:true,create:true}}},'security-uid':{code:'155',role:'staff',status:'Active',permissions:{security:{view:true,create:true}}}},
 portal_scope_drafts:{11:{mode:'own_department'},20:{mode:'all'},122:{mode:'all'}},
 ess_accounts:{2:{authUid:ESS2,status:'Active'},128:{authUid:'ess128',status:'Active'}},
 manager_attendance_results:{12:{'2026-12-01':{hours:8}},128:{'2026-12-01':{hours:8}}},
 payroll_published:{12:{'2026-12':{gross:1000,net:900}}},
 appraisal_manager_submissions:{12:{'2026-12':{status:'MANAGER_APPROVED',total:80}}},
 security_directory:{12:{code:'12'}}
 });});
 const invite=(role,perms)=>({status:'Pending',tokenHash:proof,role,permissions:perms,actorUid:ADMIN,updatedAt:serverTimestamp(),auditId:'test-audit'});
 const claim=uid=>({authUid:uid,proof,createdAt:serverTimestamp()});
 const account=(code,role,perms)=>({code,role,status:'Active',permissions:perms});
 await ok('administrator can issue director role to another code',write(admin,'portal_activation/11',invite(ROLE,permissions)));
 await ok('administrator may grant payroll approval in invitation',write(admin,'portal_activation/2',invite(ROLE,{...permissions,payroll:{view:true,approve:true}})));
 await ok('issue director invitation',write(admin,'portal_activation/2',invite(ROLE,permissions)));
 await no('unauthenticated invitation role read',read(env.unauthenticatedContext().database(),'portal_activation/2/role'));
 await no('read role before claim',read(director,'portal_activation/2/role'));
 await no('incorrect proof',write(attacker,'portal_activation_claims/2',{...claim('attacker'),proof:'b'.repeat(64)}));
 await ok('director activation claim',write(director,'portal_activation_claims/2',claim('director-uid')));
 await ok('read issued role after claim',read(director,'portal_activation/2/role'));
 assert.equal((await read(director,'portal_activation/2/role')).val(),ROLE);
 await ok('read issued permissions',read(director,'portal_activation/2/permissions'));
 await no('reuse claim',write(attacker,'portal_activation_claims/2',claim('attacker')));
 await no('downgrade issued role',write(director,'portal_access/director-uid',account('2','staff',permissions)));
 await no('inject administrative permission',write(director,'portal_access/director-uid',account('2',ROLE,{...permissions,accounts:{view:true}})));
 await ok('create independent account',write(director,'portal_access/director-uid',account('2',ROLE,permissions)));
 await ok('login reads own access record',read(director,'portal_access/director-uid'));
 await no('read other accounts',read(director,'portal_access'));
 await no('self permission update',write(director,'portal_access/director-uid/permissions/payroll/approve',true));
 await ok('all employee records',read(director,'employees_v2'));
 await ok('company attendance projection',read(director,'manager_attendance_results/128'));
 await ok('published salaries',read(director,'payroll_published'));
 await ok('manager submissions',read(director,'appraisal_manager_submissions'));
 await ok('approved appraisal records',read(director,'appraisal_monthly'));
 await ok('explicit payroll view includes legacy draft reading',read(director,'payroll_drafts'));
 await no('employee edit',write(director,'employees_v2/12/phone','555'));
 await no('attendance edit',write(director,'manager_attendance_results/12/2026-12-01/hours',12));
 await no('payroll edit',write(director,'payroll_published/12/2026-12/net',100));
 await no('appraisal write before phase 2',write(director,'appraisal_manager_submissions/128/2026-12',{status:'MANAGER_APPROVED'}));
 await no('security directory',read(director,'security_directory'));
 await no('issue another account',write(director,'portal_activation/20',invite('staff',{employees:{view:true}})));
 await ok('admin stop director',write(admin,'portal_access/director-uid/status','Stopped'));
 await no('stopped director read',read(director,'appraisal_manager_submissions'));
 await ok('admin reactivate director',write(admin,'portal_access/director-uid/status','Active'));
 await ok('reactivated director read',read(director,'appraisal_manager_submissions'));
 await ok('staff manager department query',get(query(ref(manager,'employees_v2'),orderByChild('الإدارة '),equalTo('Production'))));
 await no('staff manager cross department',read(manager,'employees_v2/128'));
 await ok('staff manager scoped attendance',read(manager,'manager_attendance_results/12'));
 await no('staff manager cross department attendance',read(manager,'manager_attendance_results/128'));
 await no('staff manager director review',read(manager,'appraisal_manager_submissions'));
 // Regression tests for the two recovered roots.
 const incident=(code,uid)=>({code,clause:'LATE-1',group:1,date:'2026-12-14',notes:'Test incident',status:'Pending',actorUid:uid,createdAt:serverTimestamp()});
 const review={status:'Approved',reviewUid:'manager-uid',reviewAt:serverTimestamp(),reviewReason:'Test approval',sanction:'Warning',repetition:1};
 const incPath='disciplinary_incidents/12/example';
 await ok('manager creates incident in own department',write(manager,incPath,incident('12','manager-uid')));
 await ok('manager reads own department incident',read(manager,incPath));
 await no('manager reads incident outside own department',read(manager,'disciplinary_incidents/128'));
 await no('manager creates incident outside own department',write(manager,'disciplinary_incidents/128/example',incident('128','manager-uid')));
 await no('manager cannot approve incident with spoofed UID',update(ref(manager,incPath),{...review,reviewUid:ADMIN}));
 await ok('manager approves own department incident',update(ref(manager,incPath),review));
 await no('manager cannot cancel approved incident',update(ref(manager,incPath),{status:'Cancelled',cancelUid:'manager-uid',cancelAt:serverTimestamp(),cancelReason:'Test cancellation'}));
 await no('director cannot read disciplinary records in phase one',read(director,incPath));
 await no('director cannot write disciplinary incident',write(director,'disciplinary_incidents/12/director',incident('12','director-uid')));
 await no('ESS cannot read disciplinary records',read(ess128,incPath));
 await ok('admin cancels approved incident',update(ref(admin,incPath),{status:'Cancelled',cancelUid:ADMIN,cancelAt:serverTimestamp(),cancelReason:'Test cancellation'}));
 assert.equal((await read(admin,incPath)).val().status,'Cancelled');
 await no('admin cannot delete incident audit history',write(admin,incPath,null));
 await ok('admin publishes manager attendance',write(admin,'manager_attendance_results/12/2026-12-02',{hours:8}));
 await no('ordinary manager cannot edit published attendance',write(manager,'manager_attendance_results/12/2026-12-02/hours',12));
 await no('ESS cannot read manager attendance projection',read(ess128,'manager_attendance_results/128'));
 await ok('staff manager submission unchanged',write(manager,'appraisal_manager_submissions/99/2026-12',{status:'MANAGER_APPROVED',actorUid:'manager-uid',createdAt:serverTimestamp(),notes:'test',total:80,s0:80,s1:80,s2:80,s3:80,s4:80}));
 await ok('payroll staff existing view',read(payroll,'payroll_published'));
 await ok('HR manager existing all employee view',read(hr,'employees_v2'));
 await no('HR manager without payroll permission',read(hr,'payroll_published'));
 await ok('security existing directory view',read(security,'security_directory'));
 await ok('ESS code 2 still reads own record',read(ess2,'employees_v2/2'));
 await no('ESS code 2 cannot read director submissions',read(ess2,'appraisal_manager_submissions'));
 await ok('ESS code 128 own record',read(ess128,'employees_v2/128'));
 await no('ESS code 128 other employee',read(ess128,'employees_v2/12'));
 await ok('regular staff issue',write(admin,'portal_activation/99',invite('staff',{employees:{view:true}})));
 await ok('regular staff claim',write(newcomer,'portal_activation_claims/99',claim('staff-new')));
 await ok('regular staff create',write(newcomer,'portal_access/staff-new',account('99','staff',{employees:{view:true}})));
 await ok('admin existing account list',read(admin,'portal_access'));
 await ok('admin may assign director role to different code',write(admin,'portal_access/manager-uid/role',ROLE));await ok('restore manager workspace role',write(admin,'portal_access/manager-uid/role','staff'));
 await ok('admin may grant director payroll approval',write(admin,'portal_access/director-uid/permissions/payroll/approve',true));await ok('admin revokes payroll approval',write(admin,'portal_access/director-uid/permissions/payroll/approve',null));
 await env.withSecurityRulesDisabled(async ctx=>{await set(ref(ctx.database(),'portal_access/director-uid'),account('2','staff',{employees:{view:true},payroll:{view:true,approve:true}}));});
 await ok('admin explicitly converts existing code 2 staff UID',update(ref(admin),{'portal_access/director-uid/role':ROLE,'portal_access/director-uid/permissions':permissions}));
 assert.equal((await read(director,'portal_access/director-uid')).val().role,ROLE);
 await no('converted account cannot edit payroll',write(director,'payroll_published/12/2026-12/net',100));
 console.log('TOTAL PASSED:',passed);
 }finally{await env.cleanup();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
