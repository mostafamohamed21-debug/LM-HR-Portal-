'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync(__dirname+'/../app.js','utf8');
const part=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
const c=vm.createContext({window:{},currentLang:'en',lmSafeCycleSettings:()=>({startDay:21}),getField:(e,...keys)=>keys.map(k=>e[k]).find(Boolean)||''});
vm.runInContext(part('(function(root,factory){const api=factory();if(typeof module===\'object\'&&module.exports)module.exports=api;if(root)root.LactoPayrollCycle=api;}','function lmSafeCycleSettings(').split('const lmSafeCycleSettingsKey')[0],c);
c.LactoPayrollCycle=c.window.LactoPayrollCycle;
vm.runInContext(part('function lmDepartmentDisplayLabels(','function lmMilkClassDept('),c);
vm.runInContext(part('function lmDisciplinaryCycleForDate(','async function lmOpenDisciplinaryReview('),c);
test('department labels keep original keys and translate when source data provides them',()=>{
 const people=[{'الإدارة':'الإنتاج','department':'Production'},{'الإدارة':'الموارد البشرية','department':'Human Resources'},{'الإدارة':'إدارة أخرى'}],key=e=>e['الإدارة'];
 const en=c.lmDepartmentDisplayLabels(people,key,'en'),ar=c.lmDepartmentDisplayLabels(people,key,'ar');
 assert.equal(en('الإنتاج'),'Production');assert.equal(en('الموارد البشرية'),'Human Resources');assert.equal(en('إدارة أخرى'),'إدارة أخرى');assert.equal(ar('الإنتاج'),'الإنتاج');
 assert.match(app,/departmentLabel\(d\)/);
});
test('incident repetitions use configured cycle instead of calendar month or all history',()=>{
 const offence={id:'10',group:1},row=(date,status='Approved',clause='10')=>({date,status,clause,group:1});
 const history={previous:row('2026-12-20'),one:row('2026-12-21'),two:row('2027-01-02','Executed'),pending:row('2027-01-03','Pending'),different:row('2027-01-03','Approved','7'),future:row('2027-01-06')};
 const r=c.lmDisciplinaryRegistrationHistory(history,offence,'2027-01-04');
 assert.equal(r.period.id,'2027-01');assert.equal(r.approved.length,2);assert.equal(r.pending.length,1);assert.equal(r.repetition,3);
 assert.equal(c.lmDisciplinaryMatchesCycle('2026-12-21','2027-01'),true);assert.equal(c.lmDisciplinaryMatchesCycle('2027-01-21','2027-01'),false);
});
