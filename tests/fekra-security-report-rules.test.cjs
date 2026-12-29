'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {ref,get,set,serverTimestamp}=require('firebase/database');
const R=require('../fekra-security-report.js');
assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||'',/^(localhost|127\.0\.0\.1):[0-9]+$/);
const rules=JSON.parse(fs.readFileSync(process.env.FEKRA_SECURITY_REPORT_RULES||'FEKRA-Firebase-Security-Reports-rules.json','utf8'));
test('only authorized security staff can submit all five reviews once; immutable, server-timed, no payroll access',async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-fekra-security-report',database:{rules:JSON.stringify(rules)}}),d=uid=>env.authenticatedContext(uid).database(), guard=d('guard'), viewer=d('viewer'), outsider=d('outsider'),partial=d('partial');
 const now=Date.now(),s=R.shiftAt(now),prior=R.shiftAt(s-1),cut=R.shiftEnd(prior)-1;
 const access=(code,create,visitors=true)=>({status:'Active',role:'staff',code,permissions:{security:{view:true},visitors:{view:visitors},security_reports:{view:true,create}}});
 const marker=(extra={})=>({shiftStart:prior,reviewedThrough:cut,at:serverTimestamp(),actorUid:'guard',actorCode:'155',reviews:Object.fromEntries(R.KEYS.map(k=>[k,{reviewed:true,note:k==='transport'?'reviewed':' '}])) ,...extra});
 const path='security_shift_reports/'+prior;
 try{
  await env.clearDatabase();await env.withSecurityRulesDisabled(x=>set(ref(x.database(),'portal_access'),{guard:access('155',true),viewer:access('157',false),partial:access('358',true,false)}));
  await assertFails(set(ref(viewer,path),marker({actorUid:'viewer',actorCode:'157'})));
  await assertFails(set(ref(partial,path),marker({actorUid:'partial',actorCode:'358'})));
  await assertFails(set(ref(guard,path),marker({actorCode:'999'})));
  await assertFails(set(ref(guard,path),marker({at:now-50000})));
  await assertFails(set(ref(guard,path),marker({reviewedThrough:R.shiftEnd(prior)})));
  const invalid=marker();delete invalid.reviews.visits;await assertFails(set(ref(guard,path),invalid));
  await assertFails(set(ref(guard,path),marker({total:999})));
  const bad=marker();bad.reviews.visits.note='a'.repeat(1001);await assertFails(set(ref(guard,path),bad));
  const valid=marker();valid.reviews.visits.note='';await assertSucceeds(set(ref(guard,path),valid));
  assert.equal((await get(ref(viewer,path))).val().reviews.visits.note,'');
  await assertFails(get(ref(outsider,path)));
  await assertFails(set(ref(guard,path),marker()));
  await assertFails(set(ref(guard,path),null));
  await assertFails(set(ref(guard,path+'/reviews/employees/note'),'changed'));
  await assertFails(set(ref(guard,'manual_attendance_punches/forged'),{code:'101'}));
  const badStart=prior+1000;await assertFails(set(ref(guard,'security_shift_reports/'+badStart),marker({shiftStart:badStart})));
 }finally{await env.cleanup();}
});
