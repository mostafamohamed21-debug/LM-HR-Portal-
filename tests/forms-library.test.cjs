const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {ref,get,set,serverTimestamp}=require('firebase/database');
const ADMIN='iwiAJHISsqaMAVtT3NG3SNqaQ7m2',ROLE='commercial_technical_director',path='forms_library_templates/template0001';
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-lm-director',database:{rules:fs.readFileSync('firebase_commercial_technical_director.json','utf8')}});
 let n=0;const ok=async(l,p)=>{await assertSucceeds(p);console.log('PASS allow:',l);n++};const no=async(l,p)=>{await assertFails(p);console.log('PASS deny:',l);n++};
 const db=u=>env.authenticatedContext(u).database(),admin=db(ADMIN),hr=db('hr'),worker=db('worker'),senior=db('senior'),manager=db('manager'),director=db('director'),ess=db('ess'),anon=env.unauthenticatedContext().database();
 const account=(code,role,permissions)=>({code,role,status:'Active',permissions});
 const read=(d,p)=>get(ref(d,p)),write=(d,p,v)=>set(ref(d,p),v);
 const full={'forms-library':{view:true,create:true,edit:true,delete:true}},view={'forms-library':{view:true}};
 const template=(uid,body='Test {{name}}')=>({title:'Blank template',body,actorUid:uid,updatedAt:serverTimestamp()});
 try{
 await env.clearDatabase();await env.withSecurityRulesDisabled(async ctx=>set(ref(ctx.database()),{
 employees_v2:{20:{code:'20'},120:{code:'120'},128:{code:'128'},522:{code:'522'},11:{code:'11'},2:{code:'2'}},
 portal_access:{hr:account('20','staff',{employees:{view:true}}),worker:account('522','staff',{employees:{view:true}}),senior:account('128','staff',{employees:{view:true}}),manager:account('11','staff',{employees:{view:true}}),director:account('2',ROLE,{payroll:{view:true}})},ess_accounts:{128:{authUid:'ess',status:'Active'}}}));
 await no('unauthenticated template access',read(anon,'forms_library_templates'));
 await no('legacy employee access does not imply forms library permission',read(hr,'forms_library_templates'));
 await ok('admin creates custom template',write(admin,path,template(ADMIN)));
 await ok('enable HR manager view',write(admin,'portal_access/hr/permissions',view));
 await ok('enable HR employee view',write(admin,'portal_access/worker/permissions',view));
 await ok('enable senior personnel editor',write(admin,'portal_access/senior/permissions',full));
 await ok('admin may assign editing to HR manager',write(admin,'portal_access/hr/permissions/forms-library/edit',true));await ok('admin revokes edit',write(admin,'portal_access/hr/permissions/forms-library/edit',null));
 await ok('admin may assign forms access to another manager',write(admin,'portal_access/manager/permissions',view));await ok('revoke temporary grant',write(admin,'portal_access/manager/permissions/forms-library',null));
 await ok('admin may grant director forms view',write(admin,'portal_access/director/permissions/forms-library',{view:true}));await ok('revoke temporary grant',write(admin,'portal_access/director/permissions/forms-library',null));
 await ok('HR reads catalog',read(hr,'forms_library_templates'));
 await ok('HR employee reads catalog',read(worker,'forms_library_templates'));
 await no('HR manager cannot issue a template edit',write(hr,path,template('hr')));
 await no('HR employee cannot delete template',write(worker,path,null));
 await ok('senior personnel editor updates template',write(senior,path,template('senior','Hello {{name}}')));
 await no('senior cannot spoof actor',write(senior,path,template(ADMIN)));
 await ok('senior creates custom template',write(senior,'forms_library_templates/template0002',template('senior')));
 await no('arbitrary extra fields denied',write(senior,'forms_library_templates/template0002',{...template('senior'),employeeSalary:1000}));
 await ok('senior deletes custom template',write(senior,'forms_library_templates/template0002',null));
 await no('ESS cannot read template catalog',read(ess,'forms_library_templates'));
 await no('HR cannot read personnel files merely by template permission',read(hr,'employees_v2'));
 await ok('admin disables senior permission',write(admin,'portal_access/senior/permissions/forms-library',null));
 await no('revoked user cannot read catalog',read(senior,'forms_library_templates'));
 const s=fs.readFileSync('app.js','utf8'),a=s.indexOf('function lmFormsAllowedAction'),b=s.indexOf('function lmFormsPrint',a),ctx=vm.createContext({});
 vm.runInContext(s.slice(a,b),ctx);
 assert.equal(vm.runInContext("lmFormsRender('Hello {{name}} {{job}}',{name:'Test'})",ctx),'Hello Test ....................');n++;
 assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext("lmFormsTokens('{{name}} {{name}} {{job}}')",ctx))),['name','job']);n++;
 assert.equal(vm.runInContext("lmFormsAllowedAction('128','edit')",ctx),true);n++;
 assert.equal(vm.runInContext("lmFormsAllowedAction('20','edit')",ctx),true);n++;
 console.log('TOTAL FORMS PASSED:',n);
 }finally{await env.cleanup();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
