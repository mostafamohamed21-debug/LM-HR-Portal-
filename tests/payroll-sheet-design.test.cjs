const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app.js','utf8');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i,a);return src.slice(i,j);};
function fn(name){const i=src.indexOf('function '+name+'('),j=src.indexOf('\n}',i);assert(i>=0&&j>i,name);return src.slice(i,j+2);}
class El{
 constructor(tag,cls='',label=''){this.tagName=tag.toUpperCase();this.className=cls;this.textContent=label;this.children=[];this.id='';this.value='';this.style={};this.attributes={};this.innerHTML='';}
 get isConnected(){return this===root||!!this.parent?.isConnected;}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes);}
 setAttribute(k,v){this.attributes[k]=String(v);}
 addEventListener(){}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null;}
 showModal(){this.open=true;}
 focus(){doc.activeElement=this;}
}
const root=new El('section');root.id='hr-payroll-view';const elements={};
for(const id of ['lm-payroll-table','lm-pay-search','lm-pay-summary','lm-pay-pages']){const e=new El(id==='lm-pay-search'?'input':'div');e.id=id;root.append(e);elements[id]=e;}
function find(el,id){if(el.id===id)return el;for(const n of el.children){const x=find(n,id);if(x)return x;}return null;}
const doc={getElementById:id=>find(root,id),createElement:tag=>new El(tag),querySelectorAll:()=>[],activeElement:null};
let admin=true,settlementCode=null;
const emps=Array.from({length:63},(_,i)=>({code:String(i+1),name:i===0?'Employee & One':i===1?'Second':'Employee '+(i+1),gross:9500,insurance:7400,settlement:i===2}));
const state={month:'2026-12',overrides:{},results:[],page:1,pageSize:25,taxPhone:.2,taxTransport:0,taxGlasses:0,insuranceMin:2700,insuranceMax:16700};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const base=e=>({gross:e.gross,insurance:e.insurance,phone:0,transport:0,glasses:0,bonus:0,meal:0,overtime:0,other:0,penalty:0,loan:0,medical:0,absence:0,lateness:0,included:1,insured:true,secondary:false,disciplinaryItems:[]});
const c=vm.createContext({console,document:doc,portalIsAdmin:()=>admin,portalAuth:{currentUser:{uid:'admin'}},hrActivePage:'payroll',currentLang:'en',hrText:(a,b)=>b,escapeHtml:esc,lmPayrollState:state,lmPayNum:(x,d=0)=>Number.isFinite(Number(x))?Number(x):d,lmPayRound:n=>Math.round((Number(n)+Number.EPSILON)*100)/100,lmPayMoney:n=>Number.isFinite(n)?n.toFixed(2):'—',getEmployeeCode:e=>e.code,getEmployeeName:e=>e.name,lmPayCycleEmployees:()=>emps,lmPayEmployee:e=>({...base(e),...(state.overrides[e.code]||{})}),lmPayServiceWindow:e=>({settlement:e.settlement,start:'2026-11-21',last:'2026-12-20'}),LactoPayrollCycle:{schedule:()=>({start:'2026-11-21'})},lmSafeCycleSettings:()=>({}),lmPayAttendanceLink:{month:state.month,disciplinary:[]},lmOtRadarRender:()=>{},lmFinalSettlementOpen:code=>{settlementCode=code;}});
vm.runInContext([fn('lmPayTax'),fn('lmPayInsuredWage'),fn('lmPayCalc'),cut('function lmPayEdit(','function lmFinalGratuity('),cut('function lmPayRenderRows(','if(!window.__lmPayEscapeBound)'),'let lmPayWorkspace=null;',cut('function lmPayWorkspaceCurrent(','function lmPayWorkspaceMonthLabel('),cut('function lmPayWorkspaceEl(','function lmPayWorkspacePanel(')].join('\n'),c);
c.lmPayRenderRows();
assert.equal(state.results.length,63);assert.equal(state.results[0].calc.net,8132.50);
const totals=c.lmPaySheetTotals(state.results);assert.equal(totals.count,63);assert.equal(totals.earning,63*9500);assert.equal(totals.net,63*8132.5);assert.equal(totals.deductions,totals.earning-totals.net);
const html=elements['lm-payroll-table'].innerHTML;assert.equal((html.match(/<th scope="col">/g)||[]).length,7);assert.equal((html.match(/<tr data-pay-code=/g)||[]).length,25);assert(!html.includes('<input'));assert(html.includes('Employee &amp; One'));assert(html.includes('Final settlement'));assert(html.includes('8132.50'));
assert(elements['lm-pay-summary'].innerHTML.includes(String(totals.net.toFixed(2))));
c.lmPayChangePage(1);assert.equal(state.page,2);assert(elements['lm-payroll-table'].innerHTML.includes('data-pay-code="26"'));assert(!elements['lm-payroll-table'].innerHTML.includes('data-pay-code="1"'));assert.equal(c.lmPaySheetTotals(state.results).count,63);
c.lmPaySheetPageSize(50);assert.equal(state.page,1);assert.equal((elements['lm-payroll-table'].innerHTML.match(/<tr data-pay-code=/g)||[]).length,50);
c.lmPaySheetPageSize(10);elements['lm-pay-search'].value='Second';c.lmPaySearch();assert.equal(state.results.length,1);assert.equal(c.lmPaySheetTotals(state.results).net,8132.50);assert(elements['lm-pay-summary'].innerHTML.includes('Totals for all matching employees'));
elements['lm-pay-search'].value='no such employee';c.lmPaySearch();assert.equal(state.results.length,0);assert(elements['lm-payroll-table'].innerHTML.includes('No matching employees'));assert.equal(c.lmPaySheetTotals(state.results).net,0);
assert.equal(c.lmPaySheetTotals([{calc:{earning:1,deductions:1,net:NaN}}]).net,null);
console.log('PASS: actual existing calculation (9500 / 7400 → 8132.50), seven-column register, all filtered rows rather than page totals, page sizes and safe empty states');
elements['lm-pay-search'].value='';c.lmPaySearch();const groups=c.lmPaySheetDetailGroups(state.results[0]);assert.deepEqual(Array.from(groups,g=>g.key),['wage','earnings','deductions','tax','net']);
const fields=groups.flatMap(g=>g.fields);for(const key of ['gross','insurance','phone','transport','glasses','bonus','meal','other','penalty','loan','medical','absence','lateness','insured','secondary'])assert(fields.some(f=>f.key===key),key);
assert(fields.some(f=>f.label==='Overtime'&&f.editable!==true));assert.equal(groups[4].fields.at(-1).value,8132.5);
const locked={...state.results[0],input:{...state.results[0].input,disciplinaryItems:[{days:1,carriedOut:2,carriedIn:1}]}};
const deductions=c.lmPaySheetDetailGroups(locked)[2].fields;assert.equal(deductions.find(f=>f.key==='penalty').editable,false);assert.equal(deductions.find(f=>f.label==='Days carried out').value,2);
admin=false;c.lmPayDetails('1');assert(!find(root,'lm-pay-modal'));const size=state.pageSize;c.lmPaySheetPageSize(50);assert.equal(state.pageSize,size);admin=true;
c.lmPayDetails('1');let dialog=find(root,'lm-pay-modal');assert(dialog?.open);assert.equal(find(dialog,'lm-sheet-detail-tab-wage').attributes['aria-selected'],'true');
find(dialog,'lm-sheet-detail-tab-earnings').onclick();assert.equal(find(dialog,'lm-sheet-detail-tab-earnings').attributes['aria-selected'],'true');const other=find(dialog,'lm-sheet-detail-field-other');other.value='125';other.onchange();assert.equal(state.overrides['1'].other,125);assert.equal(state.results[0].calc.earning,9625);assert.equal(find(dialog,'lm-sheet-detail-tab-earnings').attributes['aria-selected'],'true');assert(!find(dialog,'lm-sheet-detail-field-overtime'));
c.portalAuth.currentUser.uid='other';const oldInput=find(dialog,'lm-sheet-detail-field-other');oldInput.value='999';oldInput.onchange();assert.equal(state.overrides['1'].other,125);c.portalAuth.currentUser.uid='admin';c.lmPayCloseDetails();assert(!find(root,'lm-pay-modal'));
vm.runInContext('lmPayWorkspace={shell:document.getElementById("hr-payroll-view"),uid:portalAuth.currentUser.uid,admin:true}',c);c.lmPayDetails('1');dialog=find(root,'lm-pay-modal');find(dialog,'lm-sheet-detail-tab-earnings').onclick();assert(!find(dialog,'lm-sheet-detail-field-other'));assert.equal(state.overrides['1'].other,125);c.lmPayCloseDetails();vm.runInContext('lmPayWorkspace=null',c);
c.lmPayDetails('3');dialog=find(root,'lm-pay-modal');const settlement=find(dialog,'lm-sheet-detail-body').children.at(-1);settlement.onclick();assert.equal(settlementCode,'3');assert(!find(root,'lm-pay-modal'));
console.log('PASS: grouped details, existing local edits only, scope guard, no editable linked overtime/penalties, settlement preview retained, stale account callback blocked');

c.hrText=(a,b)=>a;c.currentLang='ar';c.lmPayRenderRows();assert(elements['lm-payroll-table'].innerHTML.includes('صافي المرتب'));assert(!elements['lm-payroll-table'].innerHTML.includes('Net pay'));assert(elements['lm-pay-summary'].innerHTML.includes('إجمالي الاستحقاقات'));c.lmPayDetails('1');assert.equal(find(root,'lm-pay-modal').dir,'rtl');assert.equal(find(root,'lm-sheet-detail-tab-wage').textContent,'بيانات الأجر');c.lmPayCloseDetails();console.log('PASS: language-specific headers and RTL employee details');
