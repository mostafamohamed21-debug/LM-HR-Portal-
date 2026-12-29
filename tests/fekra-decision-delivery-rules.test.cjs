'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {ref,get,set,runTransaction,serverTimestamp}=require('firebase/database');
const D=require('../fekra-decision-delivery.js');
assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||'',/^(localhost|127\.0\.0\.1):[0-9]+$/);
const rules=JSON.parse(fs.readFileSync(process.env.FEKRA_DECISION_RULES||'FEKRA-Firebase-Security-Reports-rules.json','utf8'));
test('existing Firebase rules allow immutable scoped decision and ESS receipt, no unauthorized reads or broadening',async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-fekra-decision-delivery',database:{rules:JSON.stringify(rules)}}),adminUid=rules.rules['.read'].match(/auth.uid === '([^']+)'/)[1],d=uid=>env.authenticatedContext(uid).database(),admin=d(adminUid),a=d('employee101'),b=d('employee102'),other=d('employee103');
 const db={ref:p=>({once:()=>get(ref(admin,p)),transaction:(fn)=>runTransaction(ref(admin,p),fn,{applyLocally:false})})};
 const key='2027-1',path=c=>'notifications/'+c+'/decision-'+key,stamp=serverTimestamp(),audience=D.resolve([{code:'101'},{code:'102'},{code:'103'}],'EMPLOYEES',['101','102']);
 const record={year:'2027',number:'1',issued:'2027-01-01',type:'general',documentType:'instruction',title:'Decision test',body:'Test only in emulator',authority:'Test',original:'',from:'',to:'',recitals:'',recall:false,status:'REGISTERED',revision:1,requiresAcknowledgement:true,testMode:false,createdBy:adminUid,updatedBy:adminUid,createdAt:stamp,updatedAt:stamp,audience};
 try{
  await env.clearDatabase();await env.withSecurityRulesDisabled(x=>set(ref(x.database(),'ess_accounts'),Object.fromEntries(['101','102','103'].map(c=>[c,{authUid:'employee'+c,status:'Active'}]))));
  await assertSucceeds(set(ref(admin,'administrative_decisions/'+key),{...record,history:{1:record}}));
  const saved=(await get(ref(admin,'administrative_decisions/'+key))).val(),opts={db,key,record:saved,uid:adminUid,stamp,guard:()=>true,send:true};
  let result=await D.process(opts);assert.equal(result.delivered,2);assert.ok(!(await get(ref(admin,path('103')))).exists());assert.ok(!(await get(ref(admin,path('2')))).exists());
  await assertSucceeds(get(ref(a,path('101'))));await assertFails(get(ref(other,path('101'))));await assertFails(get(ref(other,'administrative_decisions/'+key)));
  await assertSucceeds(set(ref(a,path('101')+'/acknowledgement'),{status:'ACKNOWLEDGED',at:serverTimestamp(),reason:''}));await assertSucceeds(set(ref(b,path('102')+'/acknowledgement'),{status:'ISSUE',at:serverTimestamp(),reason:'Question'}));
  const before=(await get(ref(admin,path('101')))).val();result=await D.process(opts);assert.equal(result.counts.ACKNOWLEDGED,1);assert.equal(result.counts.ISSUE,1);assert.deepEqual((await get(ref(admin,path('101')))).val(),before);
  await assertFails(set(ref(a,path('101')+'/acknowledgement'),{status:'ISSUE',at:serverTimestamp(),reason:'changed'}));
  await assertFails(set(ref(admin,'administrative_decisions/'+key+'/audience/count'),3));
  await assertFails(set(ref(other,path('103')),D.payload(key,saved,'employee103','',serverTimestamp())));
 }finally{await env.cleanup();}
});
