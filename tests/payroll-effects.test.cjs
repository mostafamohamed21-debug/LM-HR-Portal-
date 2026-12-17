const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app.js','utf8');
const cut=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i,a);return src.slice(i,j);};
const month='2026-12',period={id:month,start:'2026-11-21',lastAttendanceDate:'2026-12-20',endExclusive:'2026-12-21'};
let admin=true,closed=true,confirm=true,approvalNote='',writes=[],stored=null,valid=true,afterConfirm=()=>{},reads=[],scope=true;
const emps=[{code:'110',name:'Ahmed',gross:2000},{code:'1100',name:'Other',gross:3000}];
let ctx;
const link={month,period,byCode:{110:{review:['2026-12-07: MISSING_PUNCH','2026-12-07: TEST','2026-12-25: OUTSIDE']},1100:{review:[]}},cycleComplete:true,issues:[]};
const s={uid:'uid',admin:true,month,read:{workflow:{source:null}},loading:false,effects:{approve:{disabled:false},result:{},busy:false},monthButton:{},panes:{},mounted:new Set()};
const c=ctx=vm.createContext({console,portalAuth:{currentUser:{uid:'uid'}},portalIsAdmin:()=>admin,hrActivePage:'payroll',hrText:(a,b)=>b,lmPayrollState:{month},allEmployees:emps,getEmployeeCode:e=>e.code,getEmployeeName:e=>e.name,lmPayServiceWindow:(e,p)=>({start:p.start,last:p.lastAttendanceDate}),
 lmPayAttendanceLink:link,lmPayAuto:{busy:false,dirty:false,timer:null},lmPayAutoSchedule:()=>{},lmPayWorkspaceCurrent:x=>x===s&&scope&&c.hrActivePage==='payroll',lmPayWorkspaceRead:async()=>{s.read.workflow.source=stored?.publishedAt??null;},
 lmDialog:async()=>true,lmPayLinkAttendance:async()=>{},lmPayReadiness:()=>({count:valid?2:0,issues:valid?[]:['INVALID_AMOUNT']}),lmPayCycleIsClosed:()=>closed,lmPayrollCycleConfirm:async message=>{approvalNote=message;afterConfirm();return confirm;},lmPayCycleEmployees:()=>emps,lmPayEmployee:e=>({gross:e.gross}),lmPayrollCycleRow:input=>({input,calc:{net:input.gross-100}}),firebase:{database:{ServerValue:{TIMESTAMP:{'.sv':'timestamp'}}}},clearTimeout,
 lmOtRadarRows:()=>[{code:'110',name:'Ahmed',department:'A',alert:true,amount:80},{code:'1100',name:'Other',department:'B',alert:false,amount:10}],
 db:{ref:path=>({once:async()=>{reads.push(path);return {val:()=>stored?.publishedAt??null};},transaction:async fn=>{const result=fn(stored);if(result===undefined)return {committed:false};writes.push(path);stored=result;return {committed:true};},set:async v=>{writes.push(path);stored=v;}})}});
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
})().catch(e=>{console.error(e);process.exitCode=1;});
