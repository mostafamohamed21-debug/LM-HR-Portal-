'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const gate=fs.readFileSync('security-gate.html','utf8'),app=fs.readFileSync('app.js','utf8');
const cut=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const c=vm.createContext({Date,Intl});
vm.runInContext(cut(gate,'function gateCairoParts(','function refreshMovementView(')+cut(gate,'function transportCount(','function transportTime('),c);
const stamp=s=>Date.parse(s);
test('Cairo shift boundary clears old state at 09/21 and observes local DST',()=>{
 const am=stamp('2026-12-29T07:00:00Z'),pm=stamp('2026-12-29T19:00:00Z'),prior=stamp('2026-12-28T19:00:00Z');
 assert.equal(c.gateShiftStart(am-1),prior);assert.equal(c.gateShiftStart(am),am);assert.equal(c.gateShiftStart(pm-1),am);assert.equal(c.gateShiftStart(pm),pm);
 for(const d of ['2027-04-30','2027-10-29']){const at=c.gateWallStamp(d,'09:00'),prev=c.gateShiftStart(at-1);assert.equal(c.gateShiftStart(at),at);assert.ok([11,12,13].includes((at-prev)/3600000));}
 assert.equal(c.gateShiftStart(NaN),null);assert.throws(()=>c.gateWallStamp('2026-12-29','09:42'));
});
test('previous stale entry cannot block current shift; duplicate entry and unmatched exit still blocked',()=>{
 const now=stamp('2026-12-29T07:42:00Z'),old={at:stamp('2026-12-17T08:00:00Z'),action:'in'},recent={at:stamp('2026-12-28T19:00:00Z'),action:'in'},current={at:stamp('2026-12-29T07:01:00Z'),action:'in'};
 assert.equal(c.gateCanRecord(old,'in',now),true);assert.equal(c.gateCanRecord(old,'out',now),false);assert.equal(c.gateCanRecord(recent,'in',now),true);assert.equal(c.gateCanRecord(recent,'out',now),true);assert.equal(c.gateCanRecord(current,'in',now),false);assert.equal(c.gateCanRecord(current,'out',now),true);assert.equal(c.gateCanRecord(null,'out',now),false);
});
test('transport passenger count validates integer 0–999; each direction independent and duplicate blocked',()=>{
 for(const x of ['','-1','1.2','1000','1e2','02.0'])assert.equal(c.transportCount(x),null);
 for(const [x,n] of [['0',0],['27',27],['999',999],['٢٥',25],['۲۵',25]])assert.equal(c.transportCount(x),n);
 assert.equal(c.transportCanRecord({in:{count:27}},'in','27'),false);assert.equal(c.transportCanRecord({in:{count:27}},'out','26'),true);assert.equal(c.transportRouteId(18),'route_19');
});
test('manager list derives from explicit roster and director role; manager and employee share actual gate events',()=>{
 const directory=cut(app,'async function lmPublishSecurityDirectory','async function loadEmployeesFromFirebase');
 assert.match(directory,/director_manager_roster/);assert.match(directory,/lmPortalIsDirector\(access\)/);assert.match(directory,/isManager:managers.has\(code\)/);
 const list=cut(gate,'function renderDirectoryList','function syncDirectory');assert.match(list,/\(p.isManager===true\)===managers/);assert.match(list,/recordMovement\(p.code,kind\)/);
 const writer=cut(gate,'async function recordMovement','function notice');assert.match(writer,/security_movements\//);assert.match(writer,/ServerValue.TIMESTAMP/);
 const roster=cut(gate,'function drawRoster','const panels=');assert.match(roster,/p.isManager!==true/);assert.doesNotMatch(gate,/وقت آخر|id="roster-time"|<select disabled><option>كل الورديات/);
 const manual=cut(app,'function lmManualPunchOpen','async function lmManualPunchSave');assert.match(manual,/width:min\(1100px,96vw\)/);assert.match(manual,/hr-feature-table/);assert.match(manual,/lmCodes=\(\)=>\[\.\.\.selected\]/);
});

test('shift handover requires a fresh security login, including after reload',()=>{
 const values=new Map(),sessionStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};const ctx=vm.createContext({sessionStorage});vm.runInContext(cut(gate,'function gateSessionShift(','function refreshGateShift('),ctx);
 assert.equal(ctx.gateSessionShift(1000),true);assert.equal(ctx.gateSessionShift(1000),true);assert.equal(ctx.gateSessionShift(2000),false);assert.equal(values.get('lm_security_shift'),'1000');assert.match(gate,/!gateSessionShift\(start\)\)\{logout\(\);return;/);
});

test('security header reuses approved company logo and portal animation, with clear passenger input guidance',()=>{
 assert.match(gate,/<header><div class="gate-brand"><img src="logo.png"/);assert.match(gate,/animation:rotate3D 7s linear infinite/);assert.match(gate,/prefers-reduced-motion:reduce\)\{\.logo-soft-3d\{animation:none/);
 assert.match(gate,/id="transport-help">أدخل عدد المستقلين/);assert.match(gate,/inputMode='numeric'/);assert.match(gate,/aria-describedby','transport-help'/);
});
