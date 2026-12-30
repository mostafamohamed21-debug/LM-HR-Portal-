'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8'),html=fs.readFileSync('index.html','utf8');
const cut=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)+a.length));
const rows=[{code:'1',name:'One',hr_five_percent:{enabled:true}},{code:'2',name:'Manager',hr_five_percent:{enabled:true}},{code:'3',name:'Three',hr_five_percent:{enabled:false}},{code:'4',name:'Four'},{code:'5',name:'Director',hr_five_percent:{enabled:true}},{code:'6',name:'Archived',archived:true,hr_five_percent:{enabled:true}}];
function harness(){
 let mode='',chosen,exported,printed,err=[],deny=false,access={role:'admin',uid:'u'},writeCalls=0;
 const context={Set,allEmployees:rows,currentLang:'en',hrActivePage:'employees',activeEmployeeCode:null,portalAuth:{currentUser:{uid:'u'}},portalIsAdmin:()=>true,lmPortalIsDirector:a=>a.role==='commercial_technical_director'&&a.status==='Active',getEmployeeCode:e=>e.code,getEmployeeName:e=>e.name,getField:()=>'',lm23IsArchived:e=>!!e.archived,document:{getElementById:id=>id==='lm-filter-disability'?{value:mode}:null},lmFilterSpecs:[],lmFilteredEmployeeRows:null,lm23ShowArchive:false,lmAppliedSearchQuery:'',lmPrintAccess:async()=>access,lmPrintSameAccess:(a,b)=>a===b,lmPrintView:()=>true,readEmployeeSources:async()=>rows,lmPrintColumns:()=>[{id:'code',label:'Code',read:e=>e.code},{id:'name',label:'Name',read:e=>e.name},{id:'five-percent',label:'Disability',read:e=>e.hr_five_percent?.enabled===true?'Yes':'No'}],lmPrintPicker:(a,b,c,d,fn,opts)=>{chosen={fn,opts}},lmPrintOpen:()=>({}),lmPrintShow:(w,t,p)=>{printed=p[0]},
 lmPrintColumnGroups:c=>[c],lmPrintError:(w,e)=>err.push(e.message),hrText:(a,b)=>b,lmDialog:async x=>err.push(x),showToast:()=>{},db:{ref:path=>({once:async()=>{if(deny)throw Error('DENIED');return {val:()=>path==='director_manager_roster'?{'2':true}:path==='portal_access'?{d:{role:'commercial_technical_director',status:'Active',code:'5'}}:null}},set:()=>writeCalls++})},window:{XLSX:true},XLSX:{utils:{aoa_to_sheet:g=>({g}),book_new:()=>({}),book_append_sheet:(b,s)=>b.sheet=s},writeFile:(b,n)=>exported={b,n}}};
 vm.createContext(context);
 vm.runInContext(cut('function lmFilteredEmployeeRows(records)','function filterEmployees()')+cut('function lmExportCell(value)','function lmExportFilteredEmployees()')+cut('function lmExportFilteredEmployees()','/* Employee reports:')+cut('function lmEmployeeReportRows(','function renderTable('),context);
 return {ctx:context,mode:x=>mode=x,deny:()=>deny=true,result:()=>({chosen,exported,printed,err,writeCalls}),open:m=>context.lmOpenEmployeeReportPicker(m),run:async(ids,exclude)=>chosen.fn(ids,{disabled:false},()=>{},exclude)};
}
test('5% filter distinguishes recorded yes/no and missing, active and archive stay separate',()=>{
 const h=harness();for(const [mode,expected] of [['yes',['1','2','5']],['no',['3']],['unknown',['4']],['',['1','2','3','4','5']]]){h.mode(mode);assert.equal(JSON.stringify(h.ctx.lmFilteredEmployeeRows(rows).map(e=>e.code)),JSON.stringify(expected));}
 h.mode('yes');h.ctx.lm23ShowArchive=true;assert.equal(h.ctx.lmFilteredEmployeeRows(rows)[0].code,'6');
});
test('print and Excel share selected columns, scope, disability filter and approved manager exclusion',async()=>{
 const h=harness();h.mode('yes');h.open('excel');assert.equal(h.result().chosen.opts.allowExclude,true);await h.run(['name'],true);
 assert.equal(h.result().exported.n.endsWith('.xlsx'),true);assert.equal(JSON.stringify(h.result().exported.b.sheet.g),JSON.stringify([['Name'],['One']]));
 h.open('print');await h.run(['code','name'],true);assert.equal(JSON.stringify(h.result().printed.rows),JSON.stringify([['1','One']]));assert.equal(h.result().writeCalls,0);
});
test('selecting disability in report picker filters both Excel and print without using the page filter',async()=>{
 const h=harness();h.open('excel');await h.run(['name','five-percent'],false);
 assert.equal(JSON.stringify(h.result().exported.b.sheet.g),JSON.stringify([['Name','Disability'],['One','Yes'],['Manager','Yes'],['Director','Yes']]));
 h.open('print');await h.run(['name','five-percent'],true);
 assert.equal(JSON.stringify(h.result().printed.rows),JSON.stringify([['One','Yes']]));
 h.open('print');await h.run(['code'],false);
 assert.equal(JSON.stringify(h.result().printed.rows),JSON.stringify([['1'],['2'],['3'],['4'],['5']]));
 assert.equal(h.result().writeCalls,0);
});
test('disability selection intersects existing filters and never falls back to unregistered employees',async()=>{
 const h=harness();h.mode('no');h.open('excel');await h.run(['name','five-percent'],false);
 assert.equal(h.result().exported,undefined);assert.match(h.result().err.join(),/No results/);
 const j=harness();j.ctx.lm23ShowArchive=true;j.open('print');await j.run(['code','five-percent'],false);
 assert.equal(JSON.stringify(j.result().printed.rows),JSON.stringify([['6','Yes']]));
});
test('denied roster or changed account fails without exporting unfiltered rows',async()=>{
 const h=harness();h.open('excel');h.deny();await h.run(['name'],true);assert.equal(h.result().exported,undefined);assert.match(h.result().err.join(),/DENIED/);
 const j=harness();j.open('excel');j.ctx.portalAuth.currentUser.uid='other';await j.run(['name'],false);assert.equal(j.result().exported,undefined);
});
test('profile settlement uses recorded end date rather than selected payroll cycle and has safe direct access',()=>{
 const c=vm.createContext({LactoPayrollCycle:{schedule:(m)=>m==='2026-12'?{id:m,start:'2026-11-21',lastAttendanceDate:'2026-12-20'}:{id:m,start:'2026-12-21',lastAttendanceDate:'2027-01-20'}},lmPayNextMonth:()=> '2027-01'});
 vm.runInContext(cut('function lmSettlementPeriodForEnd(','async function lmOpenProfileFinalSettlement('),c);
 assert.equal(c.lmSettlementPeriodForEnd('2026-12-20',{}).id,'2026-12');assert.equal(c.lmSettlementPeriodForEnd('2026-12-21',{}).id,'2027-01');assert.equal(c.lmSettlementPeriodForEnd('',{}),null);
 assert.match(app,/settlement.onclick=\(\)=>lmOpenProfileFinalSettlement\(emp\)/);assert.match(app,/profile\?lmPayEmployeeBase\(e\):lmPayEmployee\(e\)/);assert.match(app,/fahdCurrentBinding\(binding\).*String\(binding.code\)===code/);assert.match(html,/id="lm-filter-disability"/);
});
test('actual archived profile entry re-reads the correct employee and refuses stale or mismatched profiles',async()=>{
 let launched,live={code:'10',archived:true,endDate:'2026-12-24'},valid=true;
 const c=vm.createContext({fahdEditing:{code:'10'},hrActivePage:'employees',currentLang:'en',portalAuth:{currentUser:{uid:'u'}},getEmployeeCode:e=>e.code,portalIsAdmin:()=>true,fahdCurrentBinding:()=>valid,fahdIsEditing:false,fahdBusy:false,lmPrintAccess:async()=>({role:'admin'}),lmPrintSameAccess:()=>true,PORTAL_EMPLOYEE_COLLECTION:'employees_v2',db:{ref:path=>({once:async()=>({val:()=>live})})},lm23IsArchived:e=>e.archived,lm22Lifecycle:e=>e,lm8Date:v=>v,lmSafeCycleSettings:()=>({}),lmSettlementPeriodForEnd:date=>({id:date.slice(0,7)}),portalSafeRecord:e=>e,lmFinalSettlementOpen:(code,profile)=>{launched={code,profile}},hrText:(a,b)=>b,lmDialog:()=>{}});
 vm.runInContext(cut('async function lmOpenProfileFinalSettlement(','function lmFinalSettlementOpen('),c);
 await c.lmOpenProfileFinalSettlement({code:'10'});assert.equal(launched.code,'10');assert.equal(launched.profile.employee,live);
 launched=null;live={...live,code:'11'};await c.lmOpenProfileFinalSettlement({code:'10'});assert.equal(launched,null);
 live={...live,code:'10'};valid=false;await c.lmOpenProfileFinalSettlement({code:'10'});assert.equal(launched,null);
});
test('actual profile final settlement modal uses death inputs, prints all rows with common print renderer and guards profile switch',()=>{
 let modal,printed,printCount=0,valid=true;
 const make=()=>({isConnected:true,style:{},setAttribute(){},remove(){this.isConnected=false},addEventListener(k,cb){this.change=cb},querySelector(s){return this.nodes[s]||null},querySelectorAll(s){return this.inputs.filter(e=>s==='[data-field]'?e.dataset.field:e.dataset.deathField)},set innerHTML(v){this.nodes=Object.fromEntries(['[data-result]','[data-preview]','[data-print]','[data-close]'].map(k=>[k,{}]));this.inputs=[...v.matchAll(/data-(death-field|field)="([^"]+)"[^>]*value="([^"]*)"/g)].map(m=>({dataset:{[m[1]==='field'?'field':'deathField']:m[2]},value:m[3]}));this.markup=v;}});
 const employee={code:'10',reason:'death',endDate:'2026-12-24'};
 const c=vm.createContext({document:{getElementById:()=>modal,createElement:make,body:{append:m=>modal=m}},portalIsAdmin:()=>true,portalAuth:{currentUser:{uid:'u'}},currentLang:'en',hrActivePage:'employees',currentUserData:{code:'admin'},getEmployeeCode:e=>e.code,getEmployeeName:()=> 'Test',lmPayServiceWindow:()=>({settlement:true,start:'2026-12-21',last:'2026-12-24'}),lmPayEmployeeBase:()=>({gross:10000,insurance:6500}),lmPayNum:v=>Number(v)||0,lmPayRound:v=>Math.round(v*100)/100,lmPayInsuredWage:(g,i)=>i,lmPayCalc:()=>({earning:2000,net:1800,insuranceEmployee:200,tax:0,martyrs:0,deductions:200}),lm22Lifecycle:e=>e,lm8Date:()=>null,lmPayField:()=>null,lmFinalGratuity:()=>null,hrText:(a,b)=>b,escapeHtml:String,lmPayMoney:v=>Number(v).toFixed(2),LM23_REASONS:{death:['الوفاة','Death']},lmPrintOpen:()=>({button:{},document:{getElementById:()=>null},close(){}}),lmPrintShow:(win,title,parts)=>{printed=parts[0];win.document.getElementById=()=>win.button;win.button.onclick=()=>printCount++}});
 vm.runInContext(cut('function lmDeathSettlementPreview(','function lmPayServiceWindow('),c);
 c.lmFinalSettlementOpen('10',{period:{id:'2027-01'},employee,valid:()=>valid});
 assert.equal(modal.querySelectorAll('[data-death-field]').length,5);
 for(const e of modal.querySelectorAll('[data-death-field]'))if(e.dataset.deathField==='transport')e.value='500';else if(e.dataset.deathField==='paid')e.value='0';
 modal.change();assert.match(modal.nodes['[data-result]'].innerHTML,/23000\.00/);
 modal.nodes['[data-print]'].onclick();assert.equal(printCount,1);assert.equal(printed.rows.find(r=>Array.isArray(r)&&r[0]==='Total death grant')[1],'23000.00 EGP');assert.equal(printed.rows.find(r=>Array.isArray(r)&&r[0]==='Service end date')[1],'2026-12-24');assert.equal(printed.rows.find(r=>Array.isArray(r)&&r[0]==='Grant for following two months — insurance contribution wage')[1],'13000.00 EGP');assert.doesNotMatch(JSON.stringify(printed),/statutory reference|company estimate|not approved|draft|Art\. 169/i);
 valid=false;printed=null;modal.nodes['[data-preview]'].onclick();assert.equal(printed,null);
});
