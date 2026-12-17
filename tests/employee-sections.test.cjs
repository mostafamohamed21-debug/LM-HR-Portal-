// Model + async loading regression against the actual Employee 360 functions.
// Synthetic records only; database reads are mocked and verified, not written.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app.js','utf8'),cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i,a);return src.slice(i,j);};
const emp={code:'110','الأجر الشامل':12000,'أجر الاشتراك التأميني':8000,'رصيد الاجازات':15};
const paths=[],paint=[],checks=[];let admin=true,active=true,deny=false,gate=null;
const c=vm.createContext({console,currentLang:'ar',hrText:(a,b)=>a,essCairoDay:ms=>new Date(ms).toISOString().slice(0,10),getEmployeeCode:e=>e.code,lm3Salary:e=>e['الأجر الشامل'],lmBField:(e,keys)=>keys.map(k=>e[k]).find(x=>x!=null),lm3Num:v=>v==null||v===''?null:Number.isFinite(Number(v))?Number(v):null,lm3Money:v=>String(v)+' EGP',lmBilingualLeaveType:v=>v,lmDisciplinaryCatalogue:[{id:'11',group:1,ar:'تأخير',en:'Lateness'}],portalIsAdmin:()=>admin,lmPortalNavigationAccess:{role:'staff',status:'Active',permissions:{employees:{view:true},attendance:{view:true}}},lmPortalHasPermission:(a,m)=>a?.permissions?.[m]?.view===true,lmPortalRequirePermission:async(m)=>{checks.push(m);if(deny)throw Error('PERMISSION_DENIED');},db:{ref:path=>({once:async()=>{paths.push(path);if(gate)await gate;return {val:()=>({'2026-12-01':{shift:'A',entry:'2026-12-01T09:00:00',status:'CALCULATED_A'}})};}})}});
vm.runInContext(cut('function lmLeaveDays(','function lmLeaveUsed(')+cut('function lmDirectorBalance(','async function lmDirectorReviewPage(')+cut('const LM_PROFILE_SECTIONS=','/* Employee 360: read the canonical disciplinary incident register'),c);
const run=s=>vm.runInContext(s,c),model=(section,data)=>{c.emp=emp;c.data=data;return run('lmProfileModel('+JSON.stringify(section)+',emp,data)');};
(async()=>{
 const pub={'2026-11':{gross:1000,net:850},'2026-12':{gross:1200,net:900}};
 const store={'payroll_published/110':pub,'payroll_cycle_final/2026-11':{batch:'revision0001'},'payroll_cycle_drafts/2026-11/revision0001/rows/110':{input:{gross:1000,overtime:35,bonus:10,loan:0},calc:{net:850,deductions:150}},'payroll_cycle_final/2026-12':{batch:'revision0002'},'payroll_cycle_drafts/2026-12/revision0002/rows/110':{input:{gross:999,overtime:9999},calc:{net:999}}};
 const read=async p=>{paths.push(p);return store[p]??null};
 const result=await c.lmProfileRead('financial','110',read,true);
 assert.deepEqual(Object.keys(result.details),['2026-11']);
 assert(paths.every(p=>p.includes('110')||/^payroll_cycle_final\/2026-\d\d$/.test(p)));
 assert(!paths.some(p=>p==='payroll_published'||p==='payroll_cycle_drafts'));
 const fin=model('financial',result);assert.equal(fin.rows[0].cells[3],'—');assert.equal(fin.rows[1].cells[3],'35 EGP');assert.equal(fin.rows[1].cells[6],'0 EGP');assert(fin.breakdowns['2026-11']);assert(!fin.breakdowns['2026-12']);
 let count=paths.length;await c.lmProfileRead('financial','110',read,false);assert.equal(paths.length,count+1);
 console.log('PASS: published payroll only; matching final breakdowns, missing data and zero kept distinct');
 const att=model('attendance',{records:{'2026-12-01':{shift:'A',entry:'2026-12-01T21:00:00',exit:'2026-12-02T09:00:00',hours:12,dayOt:0,nightOt:4,status:'CALCULATED_A'},'2026-12-02':{code:'197',hours:99},bad:{hours:999}}});
 assert.equal(att.rows.length,1);assert.equal(att.rows[0].cells[3],'09:00 (2026-12-02)');assert.equal(att.rows[0].cells[5],0);
 const leaves=model('leaves',{records:{a:{code:'110',status:'Approved',type:'annual',startDate:'2026-11-29',endDate:'2026-12-02'},b:{status:'Approved',type:'unpaid',startDate:'2026-12-03',endDate:'2026-12-05'},c:{status:'Pending',type:'annual',startDate:'2026-12-05',endDate:'2026-12-05'},d:{code:'197',status:'Approved',type:'annual',startDate:'2026-12-01',endDate:'2026-12-10'}}});
 assert.equal(leaves.cards[1][1],4);assert.equal(leaves.cards[2][1],11);assert.equal(c.lmProfileFilteredRows(leaves.rows,'2026-12-01','2026-12-01').length,1);
 console.log('PASS: attendance overnight and leave overlaps, unpaid excluded, other employee excluded');
 const disc=model('disciplinary',{records:{a:{status:'Cancelled',date:'2026-12-01',clause:'11',group:1,sanction:'خصم يوم'},b:{status:'Approved',date:'2026-12-02',clause:'11',group:1,sanction:'إنذار'}}});assert.equal(disc.rows.length,2);assert.equal(disc.cards[2][1],1);assert.equal(disc.rows[1].cells[4],'ملغى');
 const loan=model('loans',{records:{a:{code:'110',amount:5000,months:'5',installment:1000,status:'Approved',timestamp:Date.UTC(2026,11,1),reason:'test'},b:{code:'197',amount:99999}}});assert.equal(loan.rows.length,1);assert.equal(loan.rows[0].cells[1],'5000 EGP');assert.equal(loan.rows[0].cells[3],'1000 EGP');assert.deepEqual(Array.from(loan.rows[0].cells.slice(4,7)),['—','—','—']);
 const perf=model('performance',{manager:{'2026-10':{status:'MANAGER_APPROVED',total:95},'2026-11':{status:'MANAGER_APPROVED',total:90}},final:{'2026-11':{status:'APPROVED',total:85},'2026-12':{status:'APPROVED',total:0}}});assert.equal(perf.rows.length,3);assert.deepEqual(Array.from(perf.annual[0]),['2026',2,2,'42.50']);assert.equal(perf.rows[2].cells[2],null);assert.equal(perf.rows[0].cells[2],0);
 console.log('PASS: disciplinary status, actual ESS loan fields, managerial vs approved monthly results');
 admin=false;assert(c.lmProfileCanView('attendance'));assert(!c.lmProfileCanView('financial'));assert(!c.lmProfileCanView('loans'));c.lmPortalNavigationAccess.permissions.employees.view=false;assert(!c.lmProfileCanView('attendance'));c.lmPortalNavigationAccess.permissions.employees.view=true;
 c.lmProfilePaint=(host,section,data)=>{paint.push({section,data});host.textContent='painted';};
 const h={textContent:''};paths.length=0;deny=true;assert.equal(await c.lmProfileLoad('attendance',emp,{},h,()=>active),false);assert.equal(paths.length,0);assert(h.textContent.includes('PERMISSION_DENIED'));deny=false;
 let resolve;gate=new Promise(r=>resolve=r);active=true;const pending=c.lmProfileLoad('attendance',emp,{},h,()=>active);await new Promise(r=>setImmediate(r));assert.deepEqual(paths,['manager_attendance_results/110']);active=false;resolve();await pending;assert(!paint.length);gate=null;
 active=true;assert.equal(await c.lmProfileLoad('attendance',emp,{},h,()=>active),true);assert.equal(paint.length,1);assert(checks.includes('employees')&&checks.includes('attendance'));
 console.log('PASS: denied access makes no read; stale results never display after switching; exact code paths');
 console.log('EMPLOYEE SECTIONS MODEL PASSED');
})().catch(e=>{console.error(e);process.exitCode=1;});
