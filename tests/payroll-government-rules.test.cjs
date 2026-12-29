'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {ref,get,set,update,serverTimestamp}=require('firebase/database');
assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||'',/^(localhost|127\.0\.0\.1):[0-9]+$/,'Local emulator only');
const rulesPath=process.env.GOV_RULES_FILE||'FEKRA-Firebase-Government-Payments-rules.json';
const config={taxVersion:2,taxPhone:.2,taxTransport:0,taxGlasses:0,insuranceMin:2700,insuranceMax:16700,overtimeCapVersion:1};
const app=fs.readFileSync('app.js','utf8'),extract=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
const engine=vm.createContext({lmPayNum:(v,d=0)=>v==null||v===''||!Number.isFinite(Number(v))?d:Number(v)});
vm.runInContext(extract('function lmPayTax(','/* Live attendance')+extract('const LM_PC_INPUT=','const LM_PC_INPUT_RETURNS=')+extract('function lmPayCalcWithGrants(','function lmPayrollCycleRows('),engine);
const base=JSON.parse(JSON.stringify(engine.lmPayrollCycleRow({gross:9500,insurance:7400},config)));
const rules=JSON.parse(fs.readFileSync(rulesPath,'utf8'));
const admin=rules.rules.employees_v2['.write'].match(/auth.uid === '([^']+)'/)[1];
const cycle='2027-01',path='payroll_cycle_sources/'+cycle;
const source=(wage,code='128')=>({start:'2026-12-21',endExclusive:'2027-01-21',publishedAt:serverTimestamp(),actorUid:admin,config,rows:{[code]:{...base,name:'Test',departmentAtFreeze:'HR',overtimeRaw:0,...(wage===undefined?{}:{basicWageAtFreeze:wage})}}});
test('full rules: valid wage, source integrity, no new roles or historical changes',async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-fekra-government',database:{rules:JSON.stringify(rules)}});
 const d=u=>env.authenticatedContext(u).database(),adb=d(admin),other=d('other'),ess=d('ess'),anon=env.unauthenticatedContext().database();
 const w=(db,p,v)=>set(ref(db,p),v),r=(db,p)=>get(ref(db,p));
 try{
  await env.clearDatabase();await env.withSecurityRulesDisabled(c=>w(c.database(),'/',{employees_v2:{128:{code:'128'},129:{code:'129'}},ess_accounts:{128:{authUid:'ess',status:'Active'}}}));
  await assertFails(w(other,'employees_v2/128/basicWage',5000));await assertFails(w(ess,'employees_v2/128/basicWage',5000));await assertFails(w(adb,'employees_v2/128/basicWage',-1));await assertFails(w(adb,'employees_v2/128/basicWage','5000'));
  await assertSucceeds(w(adb,'employees_v2/128/basicWage',5234.56));await assertFails(w(adb,path,source(5000)));await assertFails(w(adb,path,source(undefined)));
  await assertFails(w(other,path,source(5234.56)));await assertSucceeds(w(adb,path,source(5234.56)));await assertFails(r(anon,path));await assertFails(r(ess,path));
  await assertSucceeds(w(adb,'employees_v2/128/basicWage',6000));assert.equal((await r(adb,path+'/rows/128/basicWageAtFreeze')).val(),5234.56);
  await assertFails(w(adb,path+'/rows/128/basicWageAtFreeze',6000));
  const old=(await r(adb,path)).val(),version=String(old.publishedAt),history='payroll_cycle_source_history/'+cycle+'/'+version;
  await env.withSecurityRulesDisabled(c=>w(c.database(),'payroll_cycle_input_returns/'+cycle+'/'+version,{batch:'revision0001'}));
  const corrected={...source(6000),correctedFrom:old.publishedAt,correctedBatch:'revision0001'};
  const spoofed={...old,rows:{128:{...old.rows[128],basicWageAtFreeze:6000}}};
  await assertFails(update(ref(adb),{[path]:corrected,[history]:{source:spoofed}}));
  await assertSucceeds(update(ref(adb),{[path]:corrected,[history]:{source:old}}));
  assert.equal((await r(adb,history+'/source/rows/128/basicWageAtFreeze')).val(),5234.56);
  assert.equal((await r(adb,path+'/rows/128/basicWageAtFreeze')).val(),6000);
  await env.clearDatabase();await env.withSecurityRulesDisabled(c=>w(c.database(),'/',{employees_v2:{129:{code:'129'}}}));
  await assertSucceeds(w(adb,path,source(undefined,'129')));assert.equal((await r(adb,path+'/rows/129/basicWageAtFreeze')).exists(),false);
 }finally{await env.cleanup();}
});
