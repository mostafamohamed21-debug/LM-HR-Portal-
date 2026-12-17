const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app.js','utf8');
const cut=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i,a);return src.slice(i,j);};
const month='2026-12',period={id:month,start:'2026-11-21',lastAttendanceDate:'2026-12-20',endExclusive:'2026-12-21'};
let admin=true,closed=true,confirm=true,approvalNote='',writes=[],stored=null,ledger={},atomicError=false,valid=true,afterConfirm=()=>{},reads=[],scope=true;
const emps=[{code:'110',name:'Ahmed',gross:2000},{code:'1100',name:'Other',gross:3000}];
let ctx;
const link={month,period,byCode:{110:{review:['2026-12-07: MISSING_PUNCH','2026-12-07: TEST','2026-12-25: OUTSIDE']},1100:{review:[]}},cycleComplete:true,issues:[]};
const s={uid:'uid',admin:true,month,read:{workflow:{source:null}},loading:false,effects:{approve:{disabled:false},result:{},busy:false},monthButton:{},panes:{},mounted:new Set()};
const c=ctx=vm.createContext({console,portalAuth:{currentUser:{uid:'uid'}},portalIsAdmin:()=>admin,hrActivePage:'payroll',hrText:(a,b)=>b,lmPayrollState:{month},allEmployees:emps,getEmployeeCode:e=>e.code,getEmployeeName:e=>e.name,lmPayServiceWindow:(e,p)=>e.excluded?null:{start:p.start,last:e.end||p.lastAttendanceDate,settlement:!!e.end},lm27ActiveEmployees:()=>emps.filter(e=>!e.end),lm22Lifecycle:e=>({endDate:e.end}),lm8Date:x=>x||null,lmPayField:e=>e.hire,lmPayRound:n=>Math.round(n*100)/100,
 lmPayAttendanceLink:link,lmPayAuto:{busy:false,dirty:false,timer:null},lmPayAutoSchedule:()=>{},lmPayWorkspaceCurrent:x=>x===s&&scope&&c.hrActivePage==='payroll',lmPayWorkspaceRead:async()=>{s.read.workflow.source=stored?.publishedAt??null;},
 lmDialog:async()=>true,lmPayLinkAttendance:async()=>{},lmPayReadiness:()=>({count:valid?2:0,issues:valid?[]:['INVALID_AMOUNT']}),lmPayCycleIsClosed:()=>closed,lmPayrollCycleConfirm:async message=>{approvalNote=message;afterConfirm();return confirm;},lmPayCycleEmployees:()=>emps.filter(e=>!e.excluded),lmPayEmployee:e=>{const amount=Math.round((link.disciplinary||[]).filter(x=>x.code===e.code&&x.days!=null).reduce((n,x)=>n+x.days,0)*e.gross/30*100)/100;return {gross:e.gross,penalty:amount,disciplinaryPenalty:amount};},lmPayrollCycleRow:input=>({input,calc:{net:input.gross-100}}),firebase:{database:{ServerValue:{TIMESTAMP:{'.sv':'timestamp'}}}},clearTimeout,
 lmOtRadarRows:()=>[{code:'110',name:'Ahmed',department:'A',alert:true,amount:80},{code:'1100',name:'Other',department:'B',alert:false,amount:10}],
 db:{ref:(path='')=>({once:async()=>{reads.push(path);return {val:()=>path==='payroll_disciplinary_pilot'?ledger:path.endsWith('/publishedAt')?stored?.publishedAt??null:stored};},transaction:async fn=>{const result=fn(stored);if(result===undefined)return {committed:false};writes.push(path);stored=result;return {committed:true};},set:async v=>{writes.push(path);stored=v;},update:async patch=>{if(atomicError||ledger[month])throw Error('PERMISSION_DENIED');writes.push(...Object.keys(patch));stored=patch['payroll_cycle_sources/'+month];ledger[month]=patch['payroll_disciplinary_pilot/'+month];}})}});
vm.runInContext(cut('async function lmPayrollCyclePublishSource(','function lmPayrollCycleMount(')+cut('function lmPayEffectsOvertimeRows(','function lmOtRadarRender(')+src.slice(src.indexOf('/* Payroll inputs presentation and handoff.')),c);
const run=x=>vm.runInContext(x,c);
(async()=>{
 const view={page:1,size:25},rows=Array.from({length:63},(_,i)=>i);
 let p=c.lmPayEffectsPage(rows,view);assert.equal(p.rows.length,25);assert.equal(p.pages,3);
 view.page=2;p=c.lmPayEffectsPage(rows,view);assert.equal(p.rows[0],25);
 view.page=3;p=c.lmPayEffectsPage(rows,view);assert.equal(p.rows.length,13);assert.equal(p.to,63);
 view.page=99;p=c.lmPayEffectsPage([1],view);assert.equal(p.page,1);
 run("lmPayEffectsState().overtime.alertOnly=true");assert.equal(c.lmPayEffectsOvertimeRows().length,1);assert.equal(run('lmPayEffectsState().attendance.reviewOnly'),false);
 c.lmPayrollState.month='2026-11';assert.equal(run('lmPayEffectsState().overtime.alertOnly'),false);c.lmPayrollState.month=month;
 console.log('PASS: 25/25/13 pagination, page clamp, independent overtime filter, reset on cycle change');
 const window=c.lmPayReviewWindow(link,'110');assert.equal(window.from,period.start);assert.equal(window.to,period.lastAttendanceDate);assert.deepEqual(Array.from(window.dates),['2026-12-07']);assert.equal(c.lmPayReviewWindow(link,'999'),null);
 run("lmPayAttendanceReviewContext={uid:'uid',code:'110'}");c.hrActivePage='attendance';assert(c.lmPayAttendanceCodeMatches('110','110'));assert(!c.lmPayAttendanceCodeMatches('1100','110'));run('lmPayAttendanceReviewContext=null');assert(c.lmPayAttendanceCodeMatches('1100','110'));c.hrActivePage='payroll';
 console.log('PASS: exact employee review, cycle bounds, deduplicated flagged dates and normal search preserved');
 // Exercise the attendance banner (outside payroll-scoped CSS) and its real click handler.
 const node=(tag,cls='',label='')=>({tag,cls,textContent:label,style:{},children:[],append(...parts){this.children.push(...parts);}});
 const els=Object.fromEntries(['lm-att-code','lm-att-from','lm-att-to','lm-att-dept','lm-att-source','lm-att-workspace'].map(id=>[id,node('div')]));
 let banner=null,tab=null,subtab=null,scheduled=0;
 els['lm-att-workspace'].before=x=>{banner=x;};
 c.document={getElementById:id=>els[id]||null};c.lmAttFiltersOpen=true;c.lmAttMode=()=>{};c.lmPayWorkspaceEl=node;
 c.lmPayWorkspaceButton=(label,fn)=>Object.assign(node('button','lm-pw-btn',label),{type:'button',onclick:fn});
 c.showHRPage=page=>{c.hrActivePage=page;};c.lmPayWorkspace=s;
 c.lmPayWorkspaceSelectTab=(_s,key)=>{tab=key;};c.lmPayEffectsSelect=(_s,key)=>{subtab=key;};c.lmPayAutoSchedule=()=>{scheduled++;};
 c.hrActivePage='attendance';run(`lmPayAttendanceReviewContext={uid:'uid',code:'110',from:'2026-11-21',to:'2026-12-20',dates:[],month:'2026-12'}`);
 assert(run('lmPayApplyAttendanceReview(lmPayAttendanceReviewContext)'));
 const back=banner.children.at(-1).children[0];assert.equal(back.tag,'button');assert.equal(back.type,'button');assert.equal(back.id,'lm-pay-att-return-btn');assert(back.className.includes('portal-action-btn'));assert(back.style.cssText.includes('linear-gradient'));assert(back.style.cssText.includes('min-height:43px'));
 assert.equal(els['lm-att-code'].value,'110');back.onclick();assert.equal(c.hrActivePage,'payroll');assert.equal(tab,'inputs');assert.equal(subtab,'attendance');assert.equal(scheduled,1);
 back.onclick();assert.equal(scheduled,1);assert.equal(run('lmPayAttendanceReviewContext'),null);
 console.log('PASS: stand-alone styled Attendance return button, same cycle and input tab, stale callback blocked');

 closed=false;assert.equal(await c.lmPayEffectsApprove(s),false);assert.equal(writes.length,0);
 closed=true;valid=false;assert.equal(await c.lmPayEffectsApprove(s),false);assert.equal(writes.length,0);valid=true;
 confirm=false;assert.equal(await c.lmPayEffectsApprove(s),false);assert.equal(writes.length,0);
 confirm=true;afterConfirm=()=>{c.lmPayAuto.dirty=true;};assert.equal(await c.lmPayEffectsApprove(s),false);assert.equal(writes.length,0);afterConfirm=()=>{};
 admin=false;assert.equal(await c.lmPayEffectsApprove(s),false);assert.equal(writes.length,0);admin=true;
 assert.equal(await c.lmPayEffectsApprove(s),true);assert.equal(writes.length,1);assert.deepEqual(writes,['payroll_cycle_sources/'+month]);assert.equal(stored.actorUid,'uid');assert.equal(stored.rows['110'].input.gross,2000);assert.equal(stored.rows['1100'].calc.net,2900);assert(approvalNote.includes('3'));assert(s.effects.approve.disabled);
 assert.equal(await c.lmPayEffectsApprove(s),false);assert.equal(writes.length,1);
 // A competing source can appear during confirmation; transaction must not overwrite.
 const prior=stored;await assert.rejects(c.lmPayrollCyclePublishSource(month,{createOnly:true}),/already approved/);assert.equal(stored,prior);assert.equal(writes.length,1);
 console.log('PASS: closed/readiness/confirmation/current-user gates, no duplication, approved handoff only, no ESS/payroll publication');
 // Roster difference identifies the actual employee; valid archived settlements stay included.
 emps.push({code:'197',name:'Archived',gross:3000,end:'2026-12-10'},{code:'198',name:'Future hire',gross:4000,excluded:true,hire:'2027-01-01'});
 const roster=c.lmPayCycleRoster(period);assert.equal(roster.activeCount,3);assert.equal(roster.employees.length,3);assert.equal(roster.extra[0].code,'197');assert.equal(roster.extra[0].end,'2026-12-10');assert.equal(roster.excluded[0].code,'198');emps.splice(2);
 console.log('PASS: same dashboard cohort reconciled with cycle: extra archived and excluded future hire explicitly named');
 // Sanctions: pending/rejected records do not enter the amount; exact existing amounts and carry fields survive.
 link.disciplinarySource={110:{a:{date:'2026-12-02',sanction:'one',status:'Approved'},b:{date:'2026-12-03',sanction:'pending',status:'Pending'}},1100:{c:{date:'2026-12-04',sanction:'cancelled',status:'Cancelled'}}};
 link.disciplinary=[{code:'110',id:'a',date:'2026-12-02',sanction:'one',days:3,carriedIn:1,carriedOut:2}];
 const review=c.lmPayDisciplinaryReviewRows(link,emps);assert.equal(review[0].amount,200);assert.equal(review[0].parts.length,2);assert(review[0].review);assert.equal(review[1].amount,null);
 const settlement=c.lmPayPrepareSanctionSettlement(link,emps,'uid');assert.equal(settlement.rows['110'].amount,200);assert.equal(settlement.rows['110'].items[0].carriedOut,2);assert.equal(settlement.rows['110'].items[0].carriedIn,1);assert(!settlement.rows['1100']);
 stored=null;ledger={};writes=[];s.read.workflow.source=null;s.effects.approve.disabled=false;
 link.disciplinary.push({code:'1100',id:'d',date:'2026-12-05',sanction:'unresolved',days:null});
 assert.equal(await c.lmPayEffectsApprove(s),false);assert.equal(writes.length,0);link.disciplinary.pop();
 atomicError=true;assert.equal(await c.lmPayEffectsApprove(s),false);assert.equal(stored,null);assert.equal(Object.keys(ledger).length,0);atomicError=false;
 assert.equal(await c.lmPayEffectsApprove(s),true);assert.equal(writes.length,2);assert.deepEqual(writes,['payroll_cycle_sources/'+month,'payroll_disciplinary_pilot/'+month]);assert.equal(stored.rows['110'].input.penalty,200);assert.equal(ledger[month].rows['110'].amount,200);
 assert.equal(await c.lmPayEffectsApprove(s),false);assert.equal(writes.length,2);
 link.disciplinaryLocked=ledger[month];assert.equal(c.lmPayPrepareSanctionSettlement(link,emps,'uid'),null);
 console.log('PASS: eligible sanctions only, pending displayed but excluded, invalid financial item blocked, atomic handoff+carry ledger, no duplicate and existing lock preserved');
})().catch(e=>{console.error(e);process.exitCode=1;});

// Exercise the actual service-window implementation (not the mock used for the UI flow).
const cohort=Array.from({length:343},(_,i)=>({code:String(i+1),name:'Active '+(i+1),hire:'2020-01-01',hr_service_lifecycle:{status:'active'}}));
cohort.push({code:'999',name:'Archived example',hire:'2020-01-01',hr_service_lifecycle:{status:'ended',endDate:'2026-12-02'}});
const countContext=vm.createContext({allEmployees:cohort,Date,lmPayField:e=>e.hire,getEmployeeCode:e=>e.code,getEmployeeName:e=>e.name});
vm.runInContext(cut('function lm22Lifecycle(','function lm23Now(')+cut('function lm23IsArchived(','function lm23AlertNeeded(')+cut('function lm27ActiveEmployees(','function updateDashboardStats(')+cut('function lm8Date(','function lm8Value(')+cut('function lmPayServiceWindow(','function lmPayRenderRows(')+cut('function lmPayCycleRoster(','function lmPayRenderRoster('),countContext);
let actual=countContext.lmPayCycleRoster(period);
assert.equal(actual.activeCount,343);assert.equal(actual.employees.length,344);assert.equal(actual.extra[0].code,'999');assert.equal(actual.extra[0].window.settlement,true);
cohort.at(-1).hr_service_lifecycle.endDate='2026-11-20';actual=countContext.lmPayCycleRoster(period);assert.equal(actual.employees.length,343);assert.equal(actual.extra.length,0);
console.log('PASS: real service-window logic reproduces 343/344 for a valid in-cycle archived record and returns 343 when archived before cycle');
