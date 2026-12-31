'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8'),ui=fs.readFileSync('fekra-leave-ui.js','utf8');
const cut=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i+a.length);assert(i>=0&&j>i);return app.slice(i,j)};
const employees=[
 {code:'1',name:'Current',dept:'A',hr_service_lifecycle:{status:'active'}},
 {code:'2',name:'Resigned',dept:'B',hr_service_lifecycle:{status:'ended',reason:'resignation',endDate:'2026-12-01'}},
 {code:'3',name:'Deceased',dept:'B',hr_service_lifecycle:{status:'ended',reason:'death',endDate:'2026-12-15'}},
 {code:'4',name:'Legacy active',dept:'A'},
 {code:'5',name:'Scoped inactive',dept:'B',portalActive:false},
 {code:'6',name:'Retired but working',dept:'A',hr_service_lifecycle:{status:'active',retirementDecision:'continue'}}
];
function harness(){
 const elements=Object.fromEntries(['lm3-search','lm3-dept','lm3-category','lm3-balance','lm3-settlement','lm5-all-years','lm3-count','lm3-table-body'].map(id=>[id,{value:'',checked:id==='lm5-all-years'}]));
 let grid;
 const context=vm.createContext({allEmployees:employees,document:{getElementById:id=>elements[id]},currentLang:'en',lm3T:(a,b)=>b,getEmployeeCode:e=>e.code,getEmployeeName:e=>e.name,getEmployeeDept:e=>e.dept,getField:()=>'',lm3Category:()=> 'regular',lm3Balance:()=>10,lm15Next:()=> '2029-01-01',lm3Escape:String,lm8LeaveProjection:()=>({ok:true,annual:21,accrued:21}),lm10Balance:()=>({display:'10'}),lm10BalanceHtml:()=> '10',lm19SettlementYear:()=>true,window:{XLSX:true},XLSX:{utils:{aoa_to_sheet:x=>(grid=x,{}),book_new:()=>({}),book_append_sheet:()=>{}},writeFile:()=>{}}});
 vm.runInContext('const lm3State={filtered:[]};'+cut('function lm22Lifecycle(','function lm23Now(')+cut('function lm23IsArchived(','function lm23AlertNeeded(')+cut('function lmLeaveActiveEmployee(','function lm3Escape(')+cut('function lm3Apply(','function lm5Step(')+cut('function lm3Export(','function lm3Open('),context);
 return {context,elements,grid:()=>grid};
}
test('active report excludes ended and inactive scope records but archive source retains former employees',()=>{
 const {context}=harness();
 assert.deepEqual(Array.from(context.lm3Rows(),r=>r.code),['1','4','6']);
 assert.deepEqual(Array.from(context.lm3Rows(true),r=>r.code),['1','2','3','4','5','6']);
 assert.equal(employees[1].hr_service_lifecycle.status,'ended');
 assert.match(app,/lm12ReportMode==='special'\?lm3Rows\(true\)/);
 assert.match(app,/ended\?r\.e\.hr_leave_end_service_snapshot/);
});
test('report count, search and Excel export use the same filtered active dataset; restored staff reappear',()=>{
 const {context,elements,grid}=harness();
 context.lm3Apply();assert.equal(elements['lm3-count'].textContent,'Results: 3');
 assert.doesNotMatch(elements['lm3-table-body'].innerHTML,/Resigned|Deceased|Scoped inactive/);
 context.lm3Export();assert.deepEqual(Array.from(grid().slice(1),r=>r[0]),['1','4','6']);
 elements['lm3-search'].value='2';context.lm3Apply();assert.equal(elements['lm3-count'].textContent,'Results: 0');
 elements['lm3-search'].value='';const previous=employees[1].hr_service_lifecycle;try{
  employees[1].hr_service_lifecycle={status:'active'};context.lm3Apply();assert.equal(elements['lm3-count'].textContent,'Results: 4');
 }finally{employees[1].hr_service_lifecycle=previous;}
 assert.match(ui,/report\.querySelector\('table'\)/);
 assert.match(app,/staff\.filter\(\(\[c,e\]\)=>lmLeaveActiveEmployee\(e\)&&match\(c,e\)\)/);
 assert.match(app,/allEmployees\.filter\(e=>lmLeaveActiveEmployee\(e\)&&roster/);
});
