'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const cut=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i+a.length);assert(i>=0&&j>i);return app.slice(i,j)};
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<0.0001,`${actual} != ${expected}`);
const c=vm.createContext({lm3T:(ar,en)=>ar,lm3Escape:String,getEmployeeCode:e=>e.code,lmBField:(e,keys)=>keys.map(k=>e[k]).find(v=>v!=null)??null,lm3Hire:e=>e.hireDate,fahdEmployeeBirth:e=>e.birthDate,lm3Salary:()=>9000,lmArchiveToday:()=> '2026-12-31',lm19SettlementYear:()=>true,lm19PreviousBoundary:()=>2026,portalAuth:{currentUser:{uid:'test'}},lmSecurityBlockCount:m=>[1,2,4].filter(n=>m&n).length});
vm.runInContext(cut('function lm3Num(','function lm3Hire(')+cut('const LM_LEAVE_ENGINE_V2 =','/* Phase 8: read-only appraisal')+cut('function lm8Date(','function lm8Format(')+cut('const LM13=Object.freeze','/* Archive recovery: retirement')+cut('let lmPilotLeaves={},','async function lm23Save(')+cut('function lmDirectorBalance(','async function lmDirectorReviewPage(')+cut('function lm10Balance(','function lm3Apply(')+'\nthis.testLM13=LM13;',c);
const worker=(data={})=>({code:'100',hireDate:'2026-10-15',birthDate:'1990-01-01','رصيد الاجازات':1.25,...data});
const project=(e,d)=>c.lm8LeaveProjection(e,d);
const b=(e,r,d,reserve=true,ready=true)=>c.lmLeaveBalanceState(e,r,d,reserve,ready);
const leave=(type,startDate,endDate=startDate,status='Approved')=>({type,startDate,endDate,status});

test('hire month counts and 15 rate remains through first 12 months, then 21 in anniversary month',()=>{
 const e=worker();for(const [d,annual,accrued] of [['2026-10-15',15,1.25],['2026-11-02',15,2.5],['2026-12-31',15,3.75],['2027-01-01',15,1.25],['2027-09-30',15,11.25],['2027-10-15',21,13],['2027-12-31',21,16.5],['2028-03-31',21,5.25]]){const v=project(e,d);assert.equal(v.annual,annual);close(v.accrued,accrued);}
 assert.equal(project(e,'2027-04-14').eligible,false);assert.equal(project(e,'2027-04-15').eligible,true);
 close(c.lmLeaveAccruedRange(e,'2026-10-01','2028-12-31'),41.25);
});
test('age 50, company tenure and verified insurance only take effect from qualifying month',()=>{
 const age=worker({hireDate:'2020-01-01',birthDate:'1977-07-15'});
 assert.equal(project(age,'2027-07-14').annual,21);assert.equal(project(age,'2027-07-15').annual,30);close(project(age,'2027-07-15').accrued,13);
 close(project(age,'2027-12-31').accrued,25.5);
 const old=worker({hireDate:'2017-05-15'});close(project(old,'2027-05-15').accrued,9.5);
 const verified=worker({hr_extra_insurance:{enabled:true,verified:true,years:9,submittedAt:'2028-01-15'}});
 assert.equal(project(verified,'2028-01-14').annual,21);assert.equal(project(verified,'2028-01-15').annual,30);close(c.lmLeaveAccruedRange(verified,'2026-10-01','2028-12-31'),50.25);
 const insufficient=worker({hr_extra_insurance:{enabled:true,verified:true,years:8,submittedAt:'2028-01-15'}});
 assert.equal(project(insufficient,'2028-01-15').annual,21);assert.equal(project(insufficient,'2028-10-15').annual,30);
 const notVerified=worker({hr_extra_insurance:{enabled:true,verified:false,years:12,submittedAt:'2027-02-15'}});
 assert.equal(project(notVerified,'2027-03-01').annual,15);
 const prequal=worker({insuredYears:10,insuranceApprovalDate:'2026-10-15'});assert.equal(project(prequal,'2026-10-15').annual,30);
});
test('legacy October credit not duplicated; historical debits excluded; only approved annual and emergency reduce current balance',()=>{
 const e=worker(),ledger={old:leave('annual','2026-09-27','2026-09-30'),a:leave('annual','2026-11-10'),em:leave('emergency','2026-12-04'),sick:leave('sick','2026-11-11','2026-11-13'),mat:leave('maternity','2026-12-05','2026-12-10'),unpaid:leave('unpaid','2026-12-11'),pending:leave('annual','2026-12-12','2026-12-14','Pending'),rejected:leave('annual','2026-12-15','2026-12-18','Rejected')};
 const v=b(e,ledger,'2026-12-31');close(v.earned,2.5);close(v.used,2);close(v.remaining,1.75);assert.equal(v.available,0);
 close(b(e,{},'2026-12-31').remaining,3.75);close(b(e,ledger,'2027-04-15').available,6.75);
});
test('approved future leave is reserved now but not charged to historical termination; clipped security allocation and crossing dates',()=>{
 const e=worker({hireDate:'2020-01-01','رصيد الاجازات':20}),records={future:leave('annual','2027-01-02','2027-01-03'),cross:leave('annual','2026-12-30','2027-01-02'),security:{type:'annual',status:'Approved',securityAllocation:{'2026-09-30':7,'2026-10-01':3,'2027-01-03':1}}};
 assert.equal(b(e,records,'2026-12-31').used,9);assert.equal(b(e,records,'2026-12-31',false).used,4);
 assert.equal(c.lmLeaveDays(leave('annual','2026-09-30','2026-10-02'),'2026-10-01','2026-10-01'),1);
});
test('5% categories, later dated import and unavailable ledger do not fabricate balance',()=>{
 const e=worker({hireDate:'2020-01-01','رصيد الاجازات':10,hr_leave_balance_anchor:{effectiveDate:'2027-01-15'}});
 close(b(e,{old:leave('annual','2027-01-15'),new:leave('annual','2027-01-16')},'2027-02-01').remaining,10.75);
 assert.equal(b(e,{},'2027-02-01',true,false).remaining,null);
 assert.equal(b({...e,_leaveAnchorUnavailable:true},{},'2027-02-01').remaining,null);
 assert.equal(project({...e,hr_five_percent:{enabled:true,workStatus:'working'}},'2027-02-01').annual,45);
 assert.equal(b({...e,hr_five_percent:{enabled:true,workStatus:'outside'}},{},'2027-02-01').remaining,0);
});
test('settlement and as-of use same monthly rates, preserve full-year 15-day benchmark, no write',()=>{
 const e=worker(),v=c.testLM13.cap(e,2029);close(v.entitlement,41.25);close(v.cap,7.5);assert.equal(v.benchmark,45);
 close(c.lm24AccruedInCycle(e,2029,'2027-03-01').earned,7.5);
 close(c.lm24AccruedInCycle(e,2029,'2029-01-01').earned,41.25);
 const d=worker({hr_five_percent:{enabled:true,workStatus:'working'}});close(c.testLM13.cap(d,2029).cap,45);
 const long=worker({hireDate:'2010-01-01'});close(c.testLM13.cap(long,2029).cap,45);
});
test('admin and director balance helpers agree, early access stays zero, tab is not floating',()=>{
 const e=worker(),r={a:leave('emergency','2026-12-01')},v=c.lmDirectorBalance(e,r);
 close(v.remaining,b(e,r,'2026-12-31').remaining);assert.equal(v.available,0);
 assert.match(app,/key:'settlements',label:t\('التسويات ودورات التسوية'/);assert.match(app,/root.querySelector\('#lm-leave-top-actions'\)\?\.remove\(\)/);
 assert.match(app,/lmLeaveBalanceState\(e,lmPilotLeaves/);
});

test('new hires after opening snapshot with no recorded carry-in accrue from hire; old missing balances stay unknown',()=>{
 const e=worker({'رصيد الاجازات':null});
 close(b(e,{},'2026-12-31').remaining,3.75);
 assert.equal(b({...e,hireDate:'2020-01-01'},{},'2026-12-31').remaining,null);
 assert.equal(b(worker({hireDate:'2020-01-01','رصيد الاجازات':10,hr_leave_balance_anchor:{effectiveDate:'2026-12-01',opening:9}}),{},'2026-12-31').remaining,null);
});
test('legacy unverified total insurance cannot silently increase or reduce an independent entitlement',()=>{
 assert.equal(project(worker({hireDate:'2010-01-01',insuredYears:15}),'2026-12-31').annual,30);
 assert.equal(project(worker({insuredYears:12}),'2026-12-31').ok,false);
});

test('established employees already credited full 2026 annual leave: no duplicate months or rounding of actual opening',()=>{
 const e=worker({hireDate:'2017-01-01','رصيد الاجازات':31});
 const ledger={old:leave('annual','2026-09-30'),approved:leave('annual','2026-11-04'),pending:leave('annual','2026-12-04','2026-12-04','Pending')};
 close(b(e,{},'2026-12-31').remaining,31);
 close(b(e,ledger,'2026-12-31').earned,0);
 close(b(e,ledger,'2026-12-31').remaining,30);
 close(b({...e,'رصيد الاجازات':2}, {},'2026-12-31').remaining,2);
 close(b({...e,hireDate:'2010-01-01','رصيد الاجازات':39}, {},'2026-12-31').remaining,39);
 close(b({...e,'رصيد الاجازات':31.25}, {},'2026-12-31').remaining,31.25);
 close(b(e,ledger,'2027-01-01').remaining,32.5);
 close(b({...e,hr_leave_balance_anchor:{effectiveDate:'2026-10-01',opening:31}}, {},'2026-12-31').remaining,31);
 close(c.lmDirectorBalance(e,ledger).remaining,30);
});
test('legacy credit retains prospective rate increases and new/transition hires keep actual monthly accrual',()=>{
 const e=worker({hireDate:'2017-01-01',birthDate:'1976-11-15','رصيد الاجازات':31});
 close(b(e,{},'2026-12-31').earned,1.5);
 close(b(worker(),{},'2026-12-31').remaining,3.75);
 const transition=worker({hireDate:'2025-10-15','رصيد الاجازات':10});
 close(b(transition,{},'2026-12-31').earned,3.5);
 const dated=worker({hireDate:'2017-01-01','رصيد الاجازات':31,hr_leave_balance_anchor:{effectiveDate:'2026-11-15',opening:31}});
 close(b(dated,{},'2026-12-31').earned,1.75);
});

test('outside workforce has zero operational leave and advance without onboarding tooltip at any tenure',()=>{
 for(const hireDate of ['2026-10-15','2010-01-01']){
  const e=worker({hireDate,hr_five_percent:{enabled:true,workStatus:'outside'},'رصيد الاجازات':20});
  const calc=project(e,'2026-12-31');
  assert.equal(calc.annual,0);assert.equal(calc.accrued,0);
  assert.equal(calc.normalAdvanceLimit,0);assert.equal(calc.availableStandardAdvance,0);
  assert.equal(b(e,{},'2026-12-31').remaining,0);
  assert.equal(c.lm10Emergency(e).remaining,0);
  assert.equal(c.lm10BalanceHtml({e,balance:0},calc),'0');
  assert.equal(c.lm10BalanceHtml({e,balance:0},{ok:false}),'0');
 }
 const fresh=worker(),calc=project(fresh,'2026-12-31');
 assert.equal(calc.normalAdvanceLimit,3);assert.equal(calc.availableStandardAdvance,3);
 assert.match(c.lm10BalanceHtml({e:fresh,balance:3.75},calc),/lm10-hover/);
 const working=worker({hr_five_percent:{enabled:true,workStatus:'working'}});
 assert.match(c.lm10BalanceHtml({e:working,balance:11.25},project(working,'2026-12-31')), /lm10-hover/);
});
