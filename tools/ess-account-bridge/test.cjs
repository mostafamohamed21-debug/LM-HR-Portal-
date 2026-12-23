'use strict';
const {createService,PROJECT}=require('./server.cjs'),assert=require('node:assert/strict');
const admin='root-admin',origin='https://test.local',other='staff';
const clone=x=>structuredClone(x);
const dbstate={ess_accounts:{'2':{authUid:'uid2',status:'Active'},'128':{authUid:'uid128',status:'Active'},'129':{authUid:'uid129',status:'Suspended'},'130':{authUid:'uid130',status:'Active'},'131':{authUid:'portal-user',status:'Active'},'132':{authUid:'dup',status:'Active'},'133':{authUid:'dup',status:'Active'},'134':{authUid:'collision',status:'Active'},'135':{authUid:'fail-link',status:'Active'}},employees_v2:Object.fromEntries(['2','128','129','130','131','132','133','134','135'].map(c=>[c,{name:c,gross:12345}])),portal_access:{'portal-user':{status:'Active'}},ess_account_audit:{},leave_requests:{'128':{old:'preserve'}},notifications:{'128':{old:{title:'preserve'}}},lacto_connect:{inbox:{uid128:{old:true}}}};
const original=clone(dbstate);
const users=new Map([['uid2',{uid:'uid2',email:'pilot@example.invalid'}],['uid129',{uid:'uid129',email:'staff129@example.invalid'}],['uid130',{uid:'uid130',email:'staff130@example.invalid',disabled:true}],['portal-user',{uid:'portal-user',email:'portal@example.invalid'}],['dup',{uid:'dup',email:'duplicate@example.invalid'}],['occupied',{uid:'occupied',email:'employee-134@ess.lactomisr.invalid'}]]);
let created=0,updates=0,links=0,seq=0,failAudit=false,revoked=0;
const notFound=()=>Object.assign(new Error('not found'),{code:'auth/user-not-found'});
function get(path){return path.split('/').filter(Boolean).reduce((x,k)=>x?.[k],dbstate)??null}
function put(path,x){let o=dbstate;const p=path.split('/').filter(Boolean);for(const k of p.slice(0,-1))o=o[k]??(o[k]={});o[p.at(-1)]=clone(x)}
const db={ref(path){return {once:async()=>({val:()=>clone(get(path))}),push:()=>db.ref(path+'/'+(++seq)),set:async x=>{if(failAudit)throw Error('audit failed');put(path,x)},update:async x=>put(path,{...get(path),...x})}}};
const auth={verifyIdToken:async token=>{if(token==='invalid')throw Error('invalid');return {uid:token,aud:token==='bad-project'?'other':PROJECT}},getUsers:async ids=>({users:ids.map(x=>users.get(x.uid)).filter(Boolean)}),getUser:async uid=>{if(!users.has(uid))throw notFound();return clone(users.get(uid))},getUserByEmail:async email=>{const x=[...users.values()].find(x=>x.email===email);if(!x)throw notFound();return clone(x)},createUser:async ({uid,email,password})=>{assert.ok(password.length>=32);created++;const u={uid,email,disabled:false};users.set(uid,u);return clone(u)},updateUser:async (uid,x)=>{updates++;const u={...users.get(uid),...x};users.set(uid,u);return clone(u)},revokeRefreshTokens:async uid=>{assert.ok(users.has(uid));revoked++;},generatePasswordResetLink:async email=>{links++;if(email.includes('135@'))throw Error('link generation failure');return 'https://example.invalid/reset?secret=private'}};
const service=createService({auth,db,adminUid:admin,origins:new Set([origin])});
let passed=0;const check=(name,x,y)=>{assert.deepEqual(x,y,name);passed++;console.log('PASS',name)};
(async()=>{await new Promise(r=>service.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+service.address().port;
async function post(path,data,token=admin,o=origin){const response=await fetch(url+'/api/ess/accounts/'+path,{method:'POST',headers:{Origin:o,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});return {status:response.status,...await response.json()}}
const req=(code,action,uid=dbstate.ess_accounts[code]?.authUid)=>({code,action,expectedUid:uid});
try{
check('untrusted origin denied',(await post('check',{},admin,'https://wrong.invalid')).status,403);
check('missing token denied',(await post('check',{},null)).status,401);
check('invalid token denied',(await post('check',{},'invalid')).status,401);
check('nonadmin denied',(await post('check',{},other)).status,403);
check('other project denied',(await post('check',{},'bad-project')).status,403);
let r=await post('check',{});check('match existing',r.rows['2'].state,'MATCHED');check('deleted user identified',r.rows['128'].state,'AUTH_MISSING');check('disabled user identified',r.rows['130'].state,'AUTH_DISABLED');check('portal binding conflict',r.rows['131'].state,'CONFLICT');check('duplicate uid conflict',r.rows['132'].state,'CONFLICT');
check('wrong uid rejected',(await post('recover',req('128','restore','uid2'))).error,'ACCOUNT_CHANGED');
check('portal account protected',(await post('recover',req('131','reset'))).error,'ACCOUNT_CONFLICT');
check('duplicate account protected',(await post('recover',req('132','reset'))).error,'ACCOUNT_CONFLICT');
check('alias collision protected',(await post('recover',req('134','restore'))).error,'LOGIN_ALIAS_OCCUPIED');
check('reset missing rejected',(await post('recover',req('128','reset'))).error,'AUTH_MISSING');
check('restore existing rejected',(await post('recover',req('2','restore'))).error,'AUTH_ALREADY_EXISTS');
check('reset disabled rejected',(await post('recover',req('130','reset'))).error,'AUTH_DISABLED');
r=await post('recover',req('2','reset'));check('reset link returned for existing account',r.link,'https://example.invalid/reset?secret=private');check('existing user email preserved',r.email,'pilot@example.invalid');check('reset did not modify Auth account',updates,0);
r=await post('recover',req('129','reset'));check('suspended account remains suspended',r.accountStatus,'Suspended');
r=await post('recover',req('129','reissue'));check('reissue link returned',r.link,'https://example.invalid/reset?secret=private');check('old password replaced',updates,1);check('refresh tokens revoked',revoked,1);check('reissue keeps suspension',r.accountStatus,'Suspended');
r=await post('recover',req('128','restore'));check('restore original UID',users.get('uid128').uid,'uid128');check('restore alias',r.email,'employee-128@ess.lactomisr.invalid');check('created count',created,1);
check('old account mappings unchanged',dbstate.ess_accounts,original.ess_accounts);check('old employee data unchanged',dbstate.employees_v2,original.employees_v2);check('old requests unchanged',dbstate.leave_requests,original.leave_requests);check('old notifications unchanged',dbstate.notifications,original.notifications);check('UID-based chat unchanged',dbstate.lacto_connect,original.lacto_connect);
r=await post('check',{});check('reconcile restored account',r.rows['128'].state,'MATCHED');
check('disabled account enable',(await post('recover',req('130','enable'))).state,'MATCHED');check('enabled auth user',users.get('uid130').disabled,false);
r=await post('recover',req('135','restore'));check('partial recovery clear diagnostic',r.error,'RESTORED_RETRY_LINK');check('UID retained after link failed',users.get('fail-link').uid,'fail-link');
failAudit=true;const before=links;r=await post('recover',req('2','reset'));check('audit unavailable blocks link',r.error,'RECOVERY_FAILED');check('no link produced without audit',links,before);failAudit=false;
check('audit no link or password',JSON.stringify(dbstate.ess_account_audit).includes('secret=private'),false);
check('audit completed server managed',Object.values(dbstate.ess_account_audit).some(a=>a.serverManaged&&a.recoveryPhase==='COMPLETE'),true);
check('audit partial failure recorded',Object.values(dbstate.ess_account_audit).some(a=>a.recoveryPhase==='RESTORED_LINK_FAILED'),true);
console.log('TOTAL',passed);
}finally{service.close()}})().catch(e=>{console.error(e);process.exitCode=1});
