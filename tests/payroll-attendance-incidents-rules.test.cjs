'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||'',/^(localhost|127\.0\.0\.1):\d+$/,'Local emulator only');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {ref,get,set,update,runTransaction,serverTimestamp}=require('firebase/database');
const rules=JSON.parse(fs.readFileSync(process.env.GOV_RULES_FILE||'FEKRA-Firebase-Government-Payments-rules.json','utf8'));
const admin=rules.rules.employees_v2['.write'].match(/auth.uid === '([^']+)'/)[1];
test('existing rules permit deterministic pending incident transaction only for authorized actor; approval remains separate',async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-fekra-government',database:{rules:JSON.stringify(rules)}});
 const db=u=>env.authenticatedContext(u).database(),adb=db(admin),outsider=db('outsider'),anon=env.unauthenticatedContext().database();
 const path='disciplinary_incidents/128/attendance_2026-12-29_late_arrival',row={code:'128',clause:'2-أ',group:1,date:'2026-12-29',notes:'Attendance / الحضور: فعلي 31 د؛ مأذون 0 د؛ مدة المخالفة 31 د.',status:'Pending',actorUid:admin,createdAt:serverTimestamp()};
 try{
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async c=>set(ref(c.database(),'employees_v2/128'),{code:'128'}));
  await assertFails(set(ref(outsider,path),{...row,actorUid:'outsider'}));await assertFails(set(ref(anon,path),row));
  await assertFails(set(ref(adb,path),{...row,status:'Approved',sanction:'نصف يوم',repetition:1}));
  const result=await assertSucceeds(runTransaction(ref(adb,path),v=>v==null?row:undefined));assert.equal(result.committed,true);
  const duplicate=await runTransaction(ref(adb,path),v=>v==null?row:undefined);assert.equal(duplicate.committed,false);
  await assertFails(update(ref(outsider,path),{status:'Approved',reviewUid:'outsider',reviewAt:serverTimestamp(),reviewReason:'Fake',sanction:'نصف يوم',repetition:1}));
  await assertSucceeds(update(ref(adb,path),{status:'Approved',reviewUid:admin,reviewAt:serverTimestamp(),reviewReason:'Verified evidence',sanction:'نصف يوم',repetition:1}));
  assert.equal((await get(ref(adb,path))).val().status,'Approved');
 }finally{await env.cleanup();}
});
