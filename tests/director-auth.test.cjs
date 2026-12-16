const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const firebase=require('firebase/compat/app');require('firebase/compat/auth');require('firebase/compat/database');
const {initializeTestEnvironment}=require('@firebase/rules-unit-testing');
const {set,ref}=require('firebase/database');
const PROJECT='demo-lm-director',ROLE='commercial_technical_director';
const app=fs.readFileSync('app.js','utf8');
function block(start,end){const a=app.indexOf(start),b=app.indexOf(end,a);assert(a>=0&&b>a,start);return app.slice(a,b);}
const modules=['dashboard','employees','attendance','payroll','appraisal'];
const permissions=Object.fromEntries(modules.map(m=>[m,{view:true}]));
async function main(){
 const env=await initializeTestEnvironment({projectId:PROJECT,database:{rules:fs.readFileSync('firebase_commercial_technical_director.json','utf8')}});
 const instance=firebase.initializeApp({apiKey:'demo-api-key',projectId:PROJECT,authDomain:PROJECT+'.firebaseapp.com',databaseURL:'http://127.0.0.1:9000?ns='+PROJECT},'director-auth');
 const auth=instance.auth();auth.useEmulator('http://127.0.0.1:9099',{disableWarnings:true});
 // Node has no browser sessionStorage; only adapt persistence here. Authentication and RTDB calls use the real emulators.
 const realPersistence=auth.setPersistence.bind(auth);auth.setPersistence=()=>realPersistence(firebase.auth.Auth.Persistence.NONE);
 const db=instance.database();db.useEmulator('127.0.0.1',9000);
 const els={'login-emp-code':{value:'2'},'lm-portal-activation-token':{value:'abcde234'},'login-password':{value:'demo-password-2'},'confirm-new-password':{value:'demo-password-2'},'first-password-setup':{classList:{add(){}}}};
 let message,route,signOutErrors=0;
 const ctx=vm.createContext({db,portalAuth:auth,firebase,crypto:globalThis.crypto,TextEncoder,console,document:{getElementById:id=>els[id]},hrText:(ar,en)=>en,showLoginMessage:(msg,status)=>message={msg,status},sessionStorage:{setItem(){},removeItem(){}},window:{location:{assign:url=>route=url}},portalIsAdmin:()=>false,lmPortalEnterOriginalWorkspace:async(code,user)=>{route={code,uid:user.uid};}});
 vm.runInContext(
 "const PORTAL_ADMIN_CODE='778';"+block("const LM_DIRECTOR_ROLE", "let lmPortalNavigationAccess=null;")+block("async function lmPortalStaffLogin(", "let allEmployees =")+block("let lmPortalActivationBusy=false;", "async function completeLogin(").replace("}catch(e){\n if(created","}catch(e){console.error(e);\n if(created")+block("function lmPortalPagePermission(", "function showHRPage(")+
 "function lmWorkflowPermission(a,m,x){return lmPortalHasPermission(a,m,x);} const LM_PORTAL_PERMISSION_MODULES="+JSON.stringify([...modules,'security','reports','leave'].map(m=>[m]))+";const LM_PORTAL_PERMISSION_ACTIONS=[['view'],['edit'],['approve']];",ctx);
 try{
  await env.clearDatabase();
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('abcde234'))).toString('hex');
  await env.withSecurityRulesDisabled(async admin=>{await set(ref(admin.database()),{employees_v2:{2:{code:'2'}},portal_activation:{2:{status:'Pending',tokenHash:hash,role:ROLE,permissions,actorUid:'test-admin',updatedAt:Date.now(),auditId:'demo'}},ess_accounts:{2:{authUid:'existing-ess',status:'Active'}}});});
  await vm.runInContext('createFirstPassword()',ctx);
  assert.equal(message.status,'success',message?.msg);assert.equal(auth.currentUser,null);console.log('PASS actual app createFirstPassword with Firebase Auth and RTDB emulators');
  await vm.runInContext("lmPortalStaffLogin('2','demo-password-2')",ctx);
  assert.equal(route.code,'2');assert.equal(route.uid,auth.currentUser.uid);console.log('PASS actual app lmPortalStaffLogin accepted independent role');
  const live=(await db.ref('portal_access/'+auth.currentUser.uid).once('value')).val();assert.equal(live.role,ROLE);assert.equal(live.code,'2');
  for(const page of modules)assert.equal(vm.runInContext('lmPortalCanOpenPage('+JSON.stringify(page)+','+JSON.stringify(live)+')',ctx),true,page);
  for(const page of ['accounts','reports','leave-balances','disciplinary','security','notifications'])assert.equal(vm.runInContext('lmPortalCanOpenPage('+JSON.stringify(page)+','+JSON.stringify(live)+')',ctx),false,page);
  console.log('PASS actual page authorization allow/deny');
  await vm.runInContext("lmPortalRequirePermission('payroll','view')",ctx);
  await assert.rejects(vm.runInContext("lmPortalRequirePermission('payroll','approve')",ctx),/ACCESS_DENIED/);
  await assert.rejects(vm.runInContext("lmPortalRequirePermission('employees','edit')",ctx),/ACCESS_DENIED/);
  console.log('PASS actual central authorization blocks edits and payroll approval');
  await auth.signOut();await assert.rejects(vm.runInContext("lmPortalStaffLogin('2','wrong-password')",ctx));assert.equal(auth.currentUser,null);console.log('PASS incorrect password denied');
  await env.withSecurityRulesDisabled(async admin=>{await set(ref(admin.database(),'portal_access/'+route.uid+'/status'),'Stopped');});
  await assert.rejects(vm.runInContext("lmPortalStaffLogin('2','demo-password-2')",ctx));assert.equal(auth.currentUser,null);console.log('PASS stopped account denied at login');
  await env.withSecurityRulesDisabled(async admin=>{const snap=await require('firebase/database').get(ref(admin.database(),'ess_accounts/2'));assert.equal(snap.val().authUid,'existing-ess');});
  console.log('PASS independent portal activation did not change ESS code 2');
  console.log('TOTAL AUTH/APP PASSED: 7');
 } finally {await auth.signOut().catch(()=>{});await instance.delete();await env.cleanup();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
