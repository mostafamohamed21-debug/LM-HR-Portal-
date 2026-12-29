'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8'),baseline=app.slice(app.indexOf('const LM_ANNUAL_RAISE ='),app.indexOf('function lmAnnualRaisePreview('));
const lookup=app.slice(app.indexOf('function lmRaiseDecisionForYear('),app.indexOf('async function lmPayRaisePage('));
const D=require('../fekra-decision-delivery.js'),FekraPersonnel=require('../fekra-personnel.js');
const ctx=vm.createContext({FekraPersonnel,FekraDecisionDelivery:D,lm8Date:x=>x,lmBField:(e,ks)=>ks.map(k=>e[k]).find(v=>v!==undefined),lmV5Norm:x=>String(x||'').trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي'),getField:(e,...ks)=>ks.map(k=>e[k]).find(v=>v!==undefined)||''});
vm.runInContext(baseline+'\n'+lookup,ctx);
const make=(rate=7,year=2027,key='2026-5',extra={})=>{
 const [docYear,number]=key.split('-'),annualRaise={year,rate,effectiveDate:year+'-01-01',mode:'PREVIEW_ONLY'},audience=D.resolve([{code:'101'}],'ALL');
 const record={year:docYear,number,status:'REGISTERED',documentType:'decision',type:'general',title:'Approved annual raise',annualRaise,audience,testMode:false,...extra};
 return {...record,history:{1:structuredClone(record)}};
};
test('raise year is linked to an immutable official decision, even when document issued in previous year',()=>{
 const d=make(),r=ctx.lmRaiseDecisionForYear({'2026-5':d},2027);
 assert.equal(r.key,'2026-5');assert.equal(r.rate,7);assert.equal(r.effectiveDate,'2027-01-01');
 assert.equal(ctx.lmRaiseDecisionForYear({'2026-5':d},2028),null);
 assert.equal(ctx.lmRaiseDecisionForYear({'2026-5':make(7,2027,'2026-5',{testMode:true})},2027),null);
 assert.equal(ctx.lmRaiseDecisionForYear({'2026-5':make(7,2027,'2026-5',{status:'DRAFT'})},2027),null);
});
test('duplicate approved decisions and tampered history fail closed; old trial cannot override actual decision',()=>{
 const a=make(),b=make(9,2027,'2026-6');
 assert.throws(()=>ctx.lmRaiseDecisionForYear({'2026-5':a,'2026-6':b},2027),/RAISE_DECISION_CONFLICT/);
 b.testMode=true;assert.equal(ctx.lmRaiseDecisionForYear({'2026-5':a,'2026-6':b},2027).rate,7);
 a.annualRaise.rate=11;assert.throws(()=>ctx.lmRaiseDecisionForYear({'2026-5':a},2027),/RAISE_DECISION_INVALID/);
 const c=make();c.annualRaise.effectiveDate='2028-01-01';assert.throws(()=>ctx.lmRaiseDecisionForYear({'2026-5':c},2027),/RAISE_DECISION_INVALID/);
});
test('registered rate feeds unchanged December insurance-wage engine; uninsured excluded and partial month retained',()=>{
 const r=ctx.lmRaiseDecisionForYear({'2026-5':make()},2027),e={hireDate:'2026-07-20',insuranceWage:6000,grossSalary:10000,insuranceStatus:'Insured'};
 const calculated=ctx.lmRaiseDecisionEmployee(e,r.year,r.rate);assert.equal(calculated.calc.months,6);assert.equal(calculated.calc.increase,210);assert.equal(calculated.calc.updatedGross,10210);
 assert.equal(ctx.lmRaiseDecisionEmployee({...e,insuranceStatus:'غير مؤمن عليه'},r.year,r.rate).calc.reason,'NOT_INSURED');
 assert.equal(e.grossSalary,10000);
 assert.equal(ctx.lmRaiseDecisionEmployee({...e,hireDate:'2027-01-01'},r.year,r.rate).calc.reason,'NOT_HIRED_BY_DECEMBER');
});
test('print action is visible in registered decision list and uses A4 letterhead margin plus RTL signature',()=>{
 assert.match(app,/function lmDecisionDocument\(d,printNow=false\)/);
 assert.match(app,/@page\{size:A4;margin:30mm 20mm 20mm\}/);
 assert.match(app,/print\.append\(document\.createTextNode\(hrText\('طباعة','Print'\)\)\)/);
 assert.match(app,/\(\)=>lmDecisionDocument\(d,true\)/);
 assert.match(app,/footer\.append\(issued,signature\)/);
 assert.match(app,/w\.requestAnimationFrame\(\(\)=>w\.requestAnimationFrame\(\(\)=>w\.print\(\)\)\)/);
});
