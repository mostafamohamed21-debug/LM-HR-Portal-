'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8');
const c=vm.createContext({lmPayRound:n=>Math.round((Number(n)+Number.EPSILON)*100)/100});
vm.runInContext(app.slice(app.indexOf('function lmDeathSettlementPreview('),app.indexOf('function lmFinalSettlementOpen(')),c);
const calc=(v={},net=2000,reason='death')=>c.lmDeathSettlementPreview(reason,{lastWage:10000,grantWage:10000,insuredWage:6500,transport:500,paid:0,...v},net);
test('death-only company settlement: two gross funeral months, one gross death month and two insured months, net counted once',()=>{
 const d=calc();assert.equal(d.funeral,20000);assert.equal(d.deathMonth,10000);assert.equal(d.nextTwo,13000);assert.equal(d.grantTotal,23000);assert.equal(d.additional,43500);assert.equal(d.combined,45500);assert.equal(d.remaining,45500);
 assert.equal(calc({},2000,'resignation'),null);assert.equal(calc({},2000,'retirement'),null);
});
test('editable wage bases and company payments recompute accurately; no statutory duplicate or net-wage basis',()=>{
 const d=calc({lastWage:12000,grantWage:11000,insuredWage:7500,paid:1000},1800);
 assert.equal(d.funeral,24000);assert.equal(d.deathMonth,11000);assert.equal(d.nextTwo,15000);assert.equal(d.grantTotal,26000);assert.equal(d.remaining,51300);assert.equal(calc({},500).nextTwo,13000);assert.equal(Object.hasOwn(d,'proposedGrant'),false);
});
test('funeral minimum and missing evidence do not yield invented totals',()=>{
 assert.equal(calc({lastWage:100}).funeral,1000);
 for(const transport of ['',null,-1,'abc',Infinity]){const d=calc({transport});assert.equal(d.additional,null);assert.equal(d.combined,null);}
 assert.equal(calc({insuredWage:''}).combined,null);assert.equal(calc({grantWage:''}).combined,null);assert.equal(calc({paid:''}).remaining,null);assert.equal(calc({lastWage:0}).funeral,null);
});
test('actual settlement preview uses death reason, existing engine for base net and no database writes',()=>{
 const a=app.slice(app.indexOf('function lmFinalSettlementOpen('),app.indexOf('function lmPayServiceWindow('));
 assert.match(a,/lm22Lifecycle\(r.e\).reason==='death'/);assert.match(a,/lmDeathSettlementPreview\('death',values,net\)/);assert.match(a,/const c=lmPayCalc\(\{\.\.\.base,\.\.\.payrollFields,gross,insurance,other:v.other\}\)/);
 assert.match(a,/data-death-field/);assert.doesNotMatch(a,/المادة 169|الحساب المرجعي|تقديري|غير معتمد|قانون العمل|statutory reference|company estimate|Not approved for payment|Final settlement draft/i);assert.doesNotMatch(a,/db\.ref|\.update\(|\.set\(/);
 assert.match(html,/app\.js\?v=20261230-disability-report-v4/);
});
