'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const app=fs.readFileSync(__dirname+'/../app.js','utf8'),cut=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
const c=vm.createContext({lmPayNum:(v,d=0)=>v==null||v===''||!Number.isFinite(Number(v))?d:Number(v)});
vm.runInContext(cut('function lmPayTax(','/* Live attendance'),c);
const cfg={taxVersion:2,taxPhone:.2,taxTransport:0,taxGlasses:0,insuranceMin:2700,insuranceMax:16700};
const calc=(mode,target,opts={},config=cfg)=>c.lmWageCalculator(mode,target,opts,config);
test('forward repeats the current official payroll engine including insurance/tax/allowance settings',()=>{
 const o={insurance:7400,phone:500,transport:300,glasses:100,meal:250,bonus:600,included:true,insured:true};
 for(const gross of [9500,15399.99,65000,100000]){const r=calc('gross',gross,o);assert.equal(r.calc.net,c.lmPayCalc({...o,gross},cfg).net);assert.equal(r.gross,gross);}
 assert.equal(calc('gross',9500,{insurance:7400}).calc.net,8132.58);
});
test('net to gross round-trips exact net across fixed/derived insurance, included/excluded allowances, tax cliffs, uninsured and secondary',()=>{
 for(const o of [{insurance:7400,phone:500,transport:300,meal:200},{phone:500,transport:300,meal:200,bonus:600,included:false},{insured:false,phone:350},{secondary:true,insurance:10000,lateness:40,penalty:100}])
 for(const gross of [5000,9500,10000.01,56500,63500,71950,84000,100000,140000]){
  const f=calc('gross',gross,o),r=calc('net',f.calc.net,o);
  assert.equal(r.calc.net,f.calc.net,JSON.stringify({gross,o,r}));assert.equal(r.exact,true);
 }
});
test('direct and inverse do not mutate input or engine settings',()=>{const o={insurance:7400,phone:700},before=JSON.stringify([o,cfg]);const r=calc('net',9000,o);assert.equal(r.calc.net,9000);assert.equal(JSON.stringify([o,cfg]),before);assert.match(app,/حاسبة الأجر/);});
test('invalid amounts and config do not produce numbers',()=>{for(const v of [-1,'',NaN,Infinity,'foo','1.001',true])assert.throws(()=>calc('gross',v),/INVALID/);assert.throws(()=>calc('net',9000,{phone:-5}),/INVALID/);assert.throws(()=>calc('net',9000,{}, {...cfg,insuranceMax:20}),/INVALID/);});
