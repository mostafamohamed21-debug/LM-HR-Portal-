'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {ref,get,set,update,serverTimestamp}=require('firebase/database');
assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||'',/^(localhost|127\.0\.0\.1):[0-9]+$/);
const rules=JSON.parse(fs.readFileSync(process.env.FEKRA_SECURITY_RULES||'FEKRA-Firebase-Security-Shift-rules.json','utf8'));
test('roster writes are atomic, authorized, immutable, timestamp-bound and isolated from payroll',async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-fekra-roster',database:{rules:JSON.stringify(rules)}});
 const d=uid=>env.authenticatedContext(uid).database(),access=(code,create=true)=>({code,role:'security',status:'Active',permissions:{security:{view:true,create}}});
 const guard=d('guard'),reader=d('reader'),outsider=d('outsider'),admin=d(rules.rules.employees_v2['.write'].match(/auth.uid === '([^']+)'/)[1]);
 const vm=require('node:vm'),gate=fs.readFileSync('security-gate.html','utf8'),c=vm.createContext({Intl,Date});vm.runInContext(gate.slice(gate.indexOf('function gateCairoParts('),gate.indexOf('function refreshMovementView(')),c);const at=c.gateShiftStart(Date.now()-60000),path=(code,a=at,action='in')=>'security_roster_requests/'+code+'/roster_'+a+'_'+action;
 const row=(a=at,action='in')=>({action,at:serverTimestamp(),reportedAt:a,actorUid:'guard',actorCode:'155',reason:'Manual gate roster'});
 try{await env.clearDatabase();await env.withSecurityRulesDisabled(c=>set(ref(c.database()),{portal_access:{guard:access('155'),reader:access('157',false),stopped:{...access('158'),status:'Stopped'}},director_manager_roster:{105:true},security_directory:{101:{code:'101'},102:{code:'102'},103:{code:'103'},104:{code:'104',isManager:true},105:{code:'105'}}}));
 await assertSucceeds(update(ref(guard),{[path('101')]:row(),[path('102')]:row()}));await assertSucceeds(get(ref(admin,'security_roster_requests')));
 await assertFails(set(ref(guard,path('101')),row()));await assertFails(set(ref(guard,path('101')),null));
 await assertFails(set(ref(guard,path('103',at+42*60000)),row(at+42*60000)));await assertFails(set(ref(guard,path('104')),row()));await assertFails(set(ref(guard,path('105')),row()));await assertFails(set(ref(guard,path('103')), {...row(),actorCode:'999'}));
 await assertFails(set(ref(guard,path('103')), {...row(),actorUid:'other'}));await assertFails(set(ref(guard,path('999')),row()));
 await assertFails(set(ref(reader,path('103')), {...row(),actorCode:'157',actorUid:'reader'}));
 await assertFails(set(ref(outsider,path('103')),row()));await assertFails(get(ref(outsider,'security_roster_requests')));
 await assertFails(set(ref(guard,path('103',Date.now()+60000)),row(Date.now()+60000)));
 const old=at-3*86400000;await assertFails(set(ref(guard,path('103',old)),row(old)));
 await assertFails(set(ref(guard,path('103')), {...row(),at:at}));await assertFails(set(ref(guard,path('103')), {...row(),extra:true}));
 await assertFails(set(ref(guard,path('103',at,'out')),row()));await assertFails(set(ref(guard,'manual_attendance_punches/fake'),{code:'103'}));await assertFails(set(ref(guard,'attendance_punch_exclusions/fake'),{code:'103'}));
 await assertFails(update(ref(guard),{[path('103')]:row(),[path('101')]:row()}));assert.equal((await get(ref(admin,path('103')))).exists(),false);
 }finally{await env.cleanup();}
});
