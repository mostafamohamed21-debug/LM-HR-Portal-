'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8');
const c=vm.createContext({lmPayRound:n=>Math.round((Number(n)+Number.EPSILON)*100)/100});
vm.runInContext(app.slice(app.indexOf('function lmDeathSettlementPreview('),app.indexOf('function lmFinalSettlementOpen(')),c);
const calc=(v={},net=2000,reason='death')=>c.lmDeathSettlementPreview(reason,{lastWage:10000,grantWage:10000,insuredWage:6500,transport:500,paid:0,...v},net);
test('death-only draft: funeral, 3-month statutory grant, transport and earned-pay base counted once',()=>{
 const d=calc();assert.equal(d.funeral,20000);assert.equal(d.deathMonth,10000);assert.equal(d.nextTwo,20000);assert.equal(d.grantTotal,30000);assert.equal(d.companyExtra,20500);assert.equal(d.companyBeforeGrant,22500);assert.equal(d.additional,50500);assert.equal(d.combined,52500);assert.equal(d.remaining,52500);
 assert.equal(calc({},2000,'resignation'),null);assert.equal(calc({},2000,'retirement'),null);
});
test('requested company estimate is separate; two insured months plus month grant and funeral, never added to reference too',()=>{
 const d=calc();assert.equal(d.proposedMonth,10000);assert.equal(d.proposedNextTwo,13000);assert.equal(d.proposedGrant,23000);assert.equal(d.proposedAdditional,43500);assert.equal(d.proposedCombined,45500);assert.equal(d.grantDifference,7000);
 assert.equal(calc({paid:1000}).proposedRemaining,44500);
});
test('funeral legal minimum and missing evidence do not yield invented totals',()=>{
 assert.equal(calc({lastWage:100}).funeral,1000);
 for(const transport of ['',null,-1,'abc',Infinity]){const d=calc({transport});assert.equal(d.additional,null);assert.equal(d.proposedAdditional,null);assert.equal(d.combined,null);}
 const d=calc({insuredWage:''});assert.equal(d.proposedCombined,null);assert.equal(d.combined,52500);
 assert.equal(calc({grantWage:''}).combined,null);assert.equal(calc({paid:''}).remaining,null);assert.equal(calc({lastWage:0}).funeral,null);
});
test('actual settlement preview uses death reason, existing engine for base net and no database writes',()=>{
 const a=app.slice(app.indexOf('function lmFinalSettlementOpen('),app.indexOf('function lmPayServiceWindow('));
 assert.match(a,/lm22Lifecycle\(r.e\).reason==='death'/);assert.match(a,/lmDeathSettlementPreview\('death',values,net\)/);assert.match(a,/const c=lmPayCalc\(\{\.\.\.base,\.\.\.v,gross,insurance,other:v.other\}\)/);
 assert.match(a,/data-death-field/);assert.match(a,/death\?'<p>'\+esc\(deathNote\)/);assert.doesNotMatch(a,/db\.ref|\.update\(|\.set\(/);
 assert.match(html,/app\.js\?v=20261230-death-settlement-v1/);
});
