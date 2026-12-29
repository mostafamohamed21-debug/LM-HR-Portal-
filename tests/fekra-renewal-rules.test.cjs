'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {ref,get,set,runTransaction,serverTimestamp}=require('firebase/database');
const core=require('../fekra-renewals.js');
assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||'',/^(localhost|127\.0\.0\.1):[0-9]+$/);
const rules=JSON.parse(fs.readFileSync('FEKRA-Firebase-Contract-Renewal-Direct-Manager-rules.json','utf8'));
const admin=rules.rules.employees_v2['.write'].match(/auth.uid === '([^']+)'/)[1];
test('isolated renewal rules: full same-department scope only for recognized manager with permission, immutable decisions, archive and transfer protection',async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-fekra-renewal',database:{rules:JSON.stringify(rules)}});
 const d=uid=>env.authenticatedContext(uid).database(),r=(db,p)=>get(ref(db,p)),w=(db,p,v)=>set(ref(db,p),v);
 const employees={
  101:{code:'101','الإدارة ':'HR',hr_service_lifecycle:{status:'active',renewalEnd:'2027-01-12'},gross:13000},
  102:{code:'102','الإدارة ':'HR',hr_service_lifecycle:{status:'active',renewalEnd:'2027-01-19'},gross:8000},
  103:{code:'103','الإدارة ':'HR',hr_service_lifecycle:{status:'active',renewalEnd:'2027-01-21'}},
  104:{code:'104','الإدارة ':'HR',hr_service_lifecycle:{status:'active'}},
  105:{code:'105','الإدارة ':'HR',hr_service_lifecycle:{status:'ended',renewalEnd:'2027-01-22'}},
  201:{code:'201','الإدارة ':'QA',hr_service_lifecycle:{status:'active',renewalEnd:'2027-01-21'}},
  202:{code:'202','الإدارة ':'QA',hr_service_lifecycle:{status:'active',renewalEnd:'2027-01-22'}},
  301:{code:'301','الإدارة ':'HR',hr_service_lifecycle:{status:'active'}},
  302:{code:'302','الإدارة ':'HR',hr_service_lifecycle:{status:'active'}},
  303:{code:'303','الإدارة ':'HR',hr_service_lifecycle:{status:'active'}},
  304:{code:'304','الإدارة ':'HR',hr_service_lifecycle:{status:'active'}},
  900:{code:'900','اسم الموظف ':'أمجد عبد المؤمن محمد','الإدارة ':'Management',hr_service_lifecycle:{status:'active',renewalEnd:'2027-01-01'}},
  108:{code:'108','اسم الموظف ':'موظف مباشر','المدير المباشر ':'أمجد عبد المؤمن محمد','الإدارة ':'Finance',hr_service_lifecycle:{status:'active',renewalEnd:'2027-01-01'}},
  109:{code:'109',directManagerCode:'900','الإدارة ':'Finance',hr_service_lifecycle:{status:'active',renewalEnd:'2027-01-01'}},
  110:{code:'110',directManagerCode:'108','الإدارة ':'Finance',hr_service_lifecycle:{status:'active',renewalEnd:'2027-01-01'}}
 };
 const edge=(employee,manager,field,value,managerField,managerValue)=>({employee,manager,field,value,...(managerField?{managerField,managerValue}:{})});
 const s108=edge('108','900','المدير المباشر ','أمجد عبد المؤمن محمد','اسم الموظف ','أمجد عبد المؤمن محمد'),s109=edge('109','900','directManagerCode','900'),s110=edge('110','108','directManagerCode','108');
 const reporting={'900':{'108':{depth:1,s0:s108},'109':{depth:1,s0:s109},'110':{depth:2,s0:s110,s1:s108}}};
 const dir=Object.fromEntries(Object.entries(employees).map(([c,e])=>[c,{code:c,'الإدارة ':e['الإدارة '],scopeDepartment:e['الإدارة '],portalActive:e.hr_service_lifecycle.status!=='ended'}]));
 const managers={101:true,201:true,301:true,303:true,304:true};
 const access=(code,approve=true,role='staff')=>({code,role,status:'Active',permissions:{'contract-renewals':{view:true,approve}}});
 const scopes={101:{mode:'own_department'},201:{mode:'own_department'},301:{mode:'reports'},302:{mode:'own_department'},303:{mode:'own_department'},304:{mode:'own_department'},900:{mode:'all'}};
 const term=(c,end)=>'contract_renewal_reviews/'+c+'/'+end,review=(uid,code,decision='RENEW',reason='')=>({decision,reason,actorUid:uid,actorCode:code,at:serverTimestamp()});
 const a=d(admin),hr=d('hr'),qa=d('qa'),reports=d('reports'),unlisted=d('unlisted'),readonly=d('readonly'),disabled=d('disabled'),director=d('director');
 try{
 await env.clearDatabase();
 await env.withSecurityRulesDisabled(c=>w(c.database(),'/',{employees_v2:employees,portal_scope_directory:dir,director_manager_roster:managers,portal_access:{hr:access('101'),qa:access('201'),reports:access('301'),unlisted:access('302'),readonly:access('303',false),disabled:{...access('304'),status:'Stopped'},director:access('900',true,'commercial_technical_director')},portal_scope_drafts:scopes,portal_reporting:reporting,portal_reporting_roster:{900:{108:true,109:true,110:true}},contract_renewal_department_roster:core.departmentIndex(dir,managers)}));
 // Reads across the actual same department even with no direct-report link.
 await assertSucceeds(r(hr,'contract_renewal_department_roster/101'));await assertSucceeds(r(qa,'contract_renewal_department_roster/201'));
 await assertFails(r(hr,'contract_renewal_department_roster/201'));await assertFails(r(hr,'contract_renewal_department_roster'));
 for(const [db,code] of [[reports,'301'],[unlisted,'302'],[readonly,'303'],[disabled,'304']])await assertFails(r(db,'contract_renewal_department_roster/'+code));
 await assertSucceeds(r(hr,'portal_scope_directory/102'));await assertSucceeds(r(hr,'employees_v2/102/hr_service_lifecycle/renewalEnd'));
 await assertSucceeds(r(hr,'employees_v2/103/hr_service_lifecycle/status'));await assertSucceeds(r(hr,'employees_v2/104/hr_service_lifecycle/renewalEnd'));
 await assertFails(r(hr,'employees_v2/102'));await assertFails(r(hr,'employees_v2/102/gross'));await assertFails(r(hr,'portal_scope_directory/202'));
 await assertFails(r(qa,'employees_v2/102/hr_service_lifecycle/renewalEnd'));await assertFails(r(hr,'employees_v2/105/hr_service_lifecycle/renewalEnd'));
 await assertSucceeds(r(hr,term('102','2027-01-19')));
 // Only the exact current term can be approved once by an authorized account.
 await assertFails(w(hr,term('102','2027-01-20'),review('hr','101')));
 await assertFails(w(hr,term('102','2027-01-19'),review('hr','101','NON_RENEW','')));
 await assertFails(w(hr,term('101','2027-01-12'),review('hr','101')));
 await assertFails(w(qa,term('102','2027-01-19'),review('qa','201')));
 await assertFails(w(readonly,term('102','2027-01-19'),review('readonly','303')));
 await assertFails(w(hr,term('201','2027-01-21'),review('hr','101')));
 await assertSucceeds(w(hr,term('102','2027-01-19'),review('hr','101')));
 await assertFails(w(hr,term('102','2027-01-19'),review('hr','101','NON_RENEW','changed')));
 await assertSucceeds(w(qa,term('202','2027-01-22'),review('qa','201','NON_RENEW','Documented reason')));
 await assertSucceeds(w(director,term('101','2027-01-12'),review('director','900')));
 await assertFails(w(director,term('103','2027-01-21'),review('director','900')));
 // The director has company scope, but renewals of non-managers are allowed only for direct reports.
 await assertSucceeds(r(director,'portal_reporting_roster/900'));
 await assertSucceeds(r(director,'portal_reporting/900/108/depth'));
 await assertFails(r(director,'portal_reporting/900/108'));await assertFails(r(director,'portal_reporting/900/110/depth'));
 await assertFails(r(hr,'portal_reporting/900/108/depth'));await assertFails(r(director,'portal_reporting_roster/101'));
 await assertSucceeds(r(director,'director_manager_roster/108'));
 await assertSucceeds(r(director,'employees_v2/108/hr_service_lifecycle/renewalEnd'));await assertSucceeds(r(director,'employees_v2/108/hr_service_lifecycle/status'));
 await assertSucceeds(r(director,term('108','2027-01-01')));
 await assertFails(r(director,term('110','2027-01-01')));await assertFails(w(director,term('110','2027-01-01'),review('director','900')));
 await assertFails(w(director,term('900','2027-01-01'),review('director','900')));
 await assertFails(w(director,term('108','2027-01-02'),review('director','900')));
 await assertFails(w(director,'portal_reporting/900/110/depth',1));
 // Explicit scope and approval are still enforced.
 await env.withSecurityRulesDisabled(c=>w(c.database(),'portal_scope_drafts/900',{mode:'employees',targetMap:{109:true}}));
 await assertFails(r(director,'portal_reporting_roster/900'));await assertFails(r(director,'portal_reporting/900/108/depth'));await assertFails(w(director,term('108','2027-01-01'),review('director','900')));
 await env.withSecurityRulesDisabled(c=>w(c.database(),'portal_scope_drafts/900',{mode:'all'}));
 await env.withSecurityRulesDisabled(c=>w(c.database(),'portal_access/director/permissions/contract-renewals/approve',false));
 await assertSucceeds(r(director,term('108','2027-01-01')));await assertFails(w(director,term('108','2027-01-01'),review('director','900')));
 await env.withSecurityRulesDisabled(c=>w(c.database(),'portal_access/director/permissions/contract-renewals/approve',true));
 // Live employee relation and matched manager name are revalidated; stale index cannot approve.
 await env.withSecurityRulesDisabled(c=>w(c.database(),'employees_v2/108/المدير المباشر ','مدير آخر'));
 await assertFails(r(director,'portal_reporting/900/108/depth'));await assertFails(w(director,term('108','2027-01-01'),review('director','900')));
 await env.withSecurityRulesDisabled(c=>w(c.database(),'employees_v2/108/المدير المباشر ','أمجد عبد المؤمن محمد'));
 await env.withSecurityRulesDisabled(c=>w(c.database(),'employees_v2/900/اسم الموظف ','اسم مختلف'));
 await assertFails(w(director,term('108','2027-01-01'),review('director','900')));
 await env.withSecurityRulesDisabled(c=>w(c.database(),'employees_v2/900/اسم الموظف ','أمجد عبد المؤمن محمد'));
 await assertSucceeds(w(director,term('108','2027-01-01'),review('director','900')));
 await assertSucceeds(w(director,term('109','2027-01-01'),review('director','900')));
 await assertFails(w(director,term('108','2027-01-01'),review('director','900','NON_RENEW','change')));

 // Stale index after a transfer cannot widen read/write: canonical field equality checked live.
 await env.withSecurityRulesDisabled(c=>w(c.database(),'employees_v2/103/الإدارة ','QA'));
 await assertFails(r(hr,'portal_scope_directory/103'));await assertFails(r(hr,'employees_v2/103/hr_service_lifecycle/renewalEnd'));
 await assertFails(w(hr,term('103','2027-01-21'),review('hr','101')));
 await assertFails(w(hr,'contract_renewal_department_roster/101/202',true));
 await assertSucceeds(w(a,'contract_renewal_department_roster',core.departmentIndex(dir,managers)));
 // Actual end completion by HR does not change payroll; ordinary manager cannot write it.
 await assertFails(w(hr,'employees_v2/104/hr_service_lifecycle/renewalEnd','2027-01-31'));
 const completion=await assertSucceeds(runTransaction(ref(a,'employees_v2/104'),emp=>emp===null?null:core.completeDate(emp,'104','2027-01-31',null,admin,serverTimestamp(),'date-audit')));
 assert.equal(completion.committed,true);assert.equal(completion.snapshot.val().hr_service_history['date-audit'].action,'COMPLETE_CONTRACT_END_DATE');assert.equal(completion.snapshot.val().hr_service_lifecycle.renewal,undefined);
 const repeat=await assertSucceeds(runTransaction(ref(a,'employees_v2/104'),emp=>emp===null?null:core.completeDate(emp,'104','2027-02-01',null,admin,serverTimestamp(),'date-audit-2')));
 assert.equal(repeat.committed,false);
 await assertSucceeds(w(hr,term('104','2027-01-31'),review('hr','101')));
 }finally{await env.cleanup();}
});
