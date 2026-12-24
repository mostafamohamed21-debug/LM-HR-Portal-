// Focused presentation and entitlement regressions. No live Firebase or writes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app.js','utf8');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i,a);return src.slice(i,j);};
class El {
 constructor(tag='div',id=''){this.tagName=tag.toUpperCase();this.nodeType=1;this.id=id;this.children=[];this.attributes={};this.style={setProperty:(k,v)=>this.style[k]=v};this.hidden=false;this.className='';this.textContent='';this.value='';this.handlers={};}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}
 get parentElement(){return this.parent||null;}
 get isConnected(){return this.id==='test-document'||!!this.parent?.isConnected;}
 append(...nodes){for(const n of nodes){assert(n instanceof El);if(n.parent)n.parent.children=n.parent.children.filter(x=>x!==n);n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){for(const child of this.children)child.parent=null;this.children=[];this.append(...nodes);}
 setAttribute(k,v){this.attributes[k]=String(v);}
 getAttribute(k){return this.attributes[k]??null;}
 querySelectorAll(sel){const result=[];const matches=n=>sel[0]==='#'?n.id===sel.slice(1):sel==='button'?n.tagName==='BUTTON':sel==='input[type=file]'?n.tagName==='INPUT'&&n.type==='file':sel==='[data-month]'?n.attributes['data-month']!=null:false;function walk(n){for(const x of n.children){if(matches(x))result.push(x);walk(x);}}walk(this);return result;}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
 addEventListener(k,fn){this.handlers[k]=fn;}
 focus(){this.focused=true;}
 showModal(){this.open=true;}
 close(){this.open=false;this.handlers.close?.();}
}
const docRoot=new El('div','test-document'),head=new El('head'),root=new El('section','hr-payroll-view');docRoot.append(head,root);
const doc={head,createElement:t=>new El(t),getElementById:id=>docRoot.querySelector('#'+id)};
const account=(perms,role='staff')=>({status:'Active',role,code:'122',permissions:perms});
const view={view:true},none=account({}),staff=account({payroll:view}),workflow=account({payroll:view,'payroll-company':view,'payroll-cycle':view,'milk-finance':view,reports:view}),director=account({payroll:view,'payroll-company':view,'payroll-cycle':{view:true,final_approve:true}},'commercial_technical_director');
let reads=[],opens=[],navigate=[],confirm=true,scope={mode:'all'},roleAdmin=true,settleRead;
const records={
 payroll_published:{'101':{'2026-11':{gross:100,net:90},'2026-12':{gross:120,net:100}},'102':{'2026-11':{gross:100,net:95},'2026-12':{gross:100,net:90}}},
 director_payroll_summaries:{'2026-12':{gross:224,overtime:22.4,employeeCount:2},'2026-11':{gross:200,overtime:20,employeeCount:2}},
 'payroll_published/101':{'2026-12':{gross:120,net:100}},'payroll_published/102':{'2026-12':{gross:100,net:90}},
 'payroll_cycle_sources/2026-12/publishedAt':123,'payroll_cycle_submissions/2026-12':{'abcdefgh':{}},'payroll_cycle_finance_reviews/2026-12':{'abcdefgh':{decision:'APPROVED'}},'payroll_cycle_director_returns/2026-12':{},'payroll_cycle_final/2026-12':null
};
let context;
function E(t,id=''){return new El(t,id);}
function legacy(){
 const l=E('div','lm-pay-layout'),f=E('div','lm-pay-filter-bar'),search=E('label'),searchInput=E('input','lm-pay-search'),importer=E('label'),file=E('input');
 file.type='file';importer.append(file);search.append(searchInput);f.append(search,importer);
 for(const fn of ['lmPayExport','lmPayShowReadiness','lmPayApproveDisciplinaryPilot','lmPayRaisePage']){const b=E('button');b.setAttribute('onclick',fn+'()');f.append(b);}
 const publish=E('button');publish.textContent='نشر ملخص الدورة للمدير التجاري والفني';publish.onclick=()=>{};f.append(publish);
 l.append(f);for(const id of ['lm-pay-import-status','lm-pay-summary','lm-payroll-table','lm-pay-pages','lm-pay-readiness'])l.append(E('div',id));
 for(const ids of [['lm-pay-att-link-status','lm-pay-att-preview'],['lm-ot-radar'],['lm-pay-pilot-tools']]){const detail=E('details');for(const id of ids)detail.append(E('div',id));l.append(detail);}
 root.replaceChildren(l);
}
function workflowMount(kind,host){opens.push([kind,context.lmPayrollState.month]);const label=E('label'),input=E('input');input.setAttribute('data-month','');label.append(input);host.append(label);}
const c=context=vm.createContext({console,document:doc,portalAuth:{currentUser:{uid:'u'}},portalIsAdmin:()=>roleAdmin,hrActivePage:'payroll',currentLang:'ar',hrText:(a,b)=>a,lmPortalNavigationAccess:workflow,lmPortalScopeSnapshot:null,LM_DIRECTOR_ROLE:'commercial_technical_director',
 lmPortalWorkspaceRole:a=>a?.role==='staff'||a?.role==='commercial_technical_director',
 lmPortalRequirePermission:async()=>({uid:'u',code:'122',role:c.lmPortalNavigationAccess?.role||'admin'}),lmPortalReadScope:async()=>scope,lmPortalScopedRecords:async()=>({'101':{},'102':{}}),
 db:{ref:path=>({once:async()=>{reads.push(path);if(settleRead)await settleRead;const value=path==='portal_access/u'?c.lmPortalNavigationAccess:records[path];return {val:()=>value??null};}})},
 lmPayrollState:{month:'2026-12'},lmPayCurrentMonth:()=> '2026-12',lmDirectorPreviousMonth:m=>{const[y,n]=m.split('-').map(Number);return n===1?(y-1)+'-12':y+'-'+String(n-1).padStart(2,'0');},lmPayMoney:n=>Number.isFinite(n)?n.toFixed(2):'—',lmPayRound:n=>Math.round(n*100)/100,
 lmMilkStage:(id,sub,fin,ret,final)=>final?.batch===id?'FINAL':ret?.[id]||fin?.[id]?.decision==='RETURNED'?'RETURNED':fin?.[id]?.decision==='APPROVED'?'DIRECTOR':sub?.[id]?'FINANCE':'DRAFT',
 LactoPayrollCycle:{schedule:()=>({start:'2026-11-21',lastAttendanceDate:'2026-12-20',deadlineDate:'2026-12-30'})},lmSafeCycleSettings:()=>({}),lmPayAttendanceLink:{month:'2026-12',period:{},cycleComplete:true,issues:[]},
 lmPayReadiness:()=>({count:2,issues:[]}),lmPayCycleEmployees:()=>[{gross:100,overtime:10},{gross:200,overtime:20}],lmPayEmployee:e=>e,lmPayCalc:e=>({net:e.gross+e.overtime-10}),
 lmFinalSettlementOpen:code=>opens.push(['settlement',code]),lmPayRenderAttendancePreview:()=>{},lmOtRadarRender:()=>{},lmPayUpdateSummary:()=>{},lmDirectorEmployeeName:n=>'Employee '+n,lmDirectorTable:(host,h,r)=>{host.rows=r;},lmAnnualRaisePreview:legacy,lmPayRaisePage:()=>opens.push(['raise',c.lmPayrollState.month]),lmPayrollCycleWorkspace:h=>workflowMount('approval',h),lmMilkWorkspace:h=>workflowMount('milk',h),
 lmPayChangeMonth:v=>{c.lmPayrollState.month=v;},lmPayMonthPickerOpen:()=>{},lmDialog:async()=>confirm,showHRPage:p=>navigate.push(p),lmPayrollCycleRows:()=>({})});
vm.runInContext(cut('function lmPortalHasPermission(','function lmPortalDirectorAllows(')+cut('function lmPortalPayrollCompany(','async function lmPortalReadPayrollScope(')+cut('function lmWorkflowPermission(','function lmMilkAllowedAction(')+src.slice(src.indexOf('/* Payroll workspace presentation layer.')),c);
// Isolate workspace from external active-cycle resolver, archive lookup and directory services.
Object.assign(c,{lmMilkWorkspace:h=>workflowMount('milk',h),lmActiveCycleMonth:()=> '2026-12',lmActiveCycleEnsure:async()=> '2026-12',lmActiveCycleSyncPayroll:()=>false,lmPayArchiveRequire:async()=> 'u',lmPayArchiveMetadata:async()=>null,lmPayCycleReturnRecords:async()=>({requests:{}}),lmPayExportReceiptRead:async()=>({receipt:null,supported:true}),lmPayExportReceiptMatches:()=>false,lmPayrollReadIdentityDirectory:async()=>({}),lmPortalReadPayrollScope:async()=>scope,lmPayCycleIsClosed:()=>true});
const run=x=>vm.runInContext(x,c),state=()=>run('lmPayWorkspace'),tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 assert.deepEqual(Array.from(c.lmPayWorkspaceTabs(none)),[]);assert.deepEqual(Array.from(c.lmPayWorkspaceTabs(staff)),['overview','sheet']);assert.deepEqual(Array.from(c.lmPayWorkspaceTabs(workflow)),['overview','sheet','approval','milk','archive']);assert.deepEqual(Array.from(c.lmPayWorkspaceTabs(director)),['overview','sheet','approval','archive']);assert.equal(c.lmPayWorkspaceTabs(none,true).length,8);
 assert.deepEqual(Array.from(c.lmPayWorkspaceTabs(account({payroll:view,'payroll-cycle':view,'milk-finance':view}))),['overview','sheet']);assert(!c.lmPayWorkspaceReportsAllowed(staff));assert(c.lmPayWorkspaceReportsAllowed(workflow));assert(!c.lmPayWorkspaceReportsAllowed({...workflow,status:'Stopped'}));
 console.log('PASS: exact eight admin tabs, explicit module grants and no account-code shortcuts');
 const summary=c.lmPayWorkspaceSnapshot('2026-12',{pay:records.payroll_published,summaries:records.director_payroll_summaries},null);assert.equal(summary.count,2);assert.equal(summary.gross,220);assert.equal(summary.net,190);assert.equal(summary.change,10);assert.equal(summary.otPercent,10);assert.equal(summary.otSource,'summary');
 const official=c.lmPayWorkspaceSnapshot('2026-12',{pay:records.payroll_published,finalOvertime:33},null);assert.equal(official.otPercent,15);assert.equal(official.otSource,'final');
 const preview=c.lmPayWorkspaceSnapshot('2026-12',{}, {month:'2026-12',count:2,gross:300,net:310,ot:30,otPercent:10,issues:0});assert.equal(preview.source,'preview');assert.equal(preview.net,310);assert.equal(c.lmPayWorkspaceSnapshot('2026-12',{},null).net,null);
 assert.equal(c.lmPayWorkspaceStage({source:123,submissions:{}}).index,1);assert.equal(c.lmPayWorkspaceStage({submissions:{abc:{}},finance:{abc:{decision:'APPROVED'}}}).index,3);assert.equal(c.lmPayWorkspaceStage({final:{batch:'abc'}}).index,4);
 console.log('PASS: actual-source KPIs, missing amounts, same-source comparisons, final matching OT and progress');
 c.lmPayWorkspaceRender();await tick();const s=state();assert.equal(s.active,'overview');assert.equal(Object.keys(s.panes).length,8);
 for(const [id,key] of [['lm-payroll-table','sheet'],['lm-pay-search','sheet'],['lm-pay-att-link-status','inputs'],['lm-pay-att-preview','inputs'],['lm-ot-radar','inputs']])assert(s.panes[key].querySelector('#'+id),id);assert(s.settings.querySelector('#lm-pay-pilot-tools'));assert.equal(s.panes.inputs.querySelectorAll('button').length,7);assert.equal(s.effects.approve.parentElement.parentElement.className,'lm-effects-top');assert(s.effects.panes.disciplinary.querySelector('#lm-pay-disciplinary-preview'));assert(s.effects.panes.settlements.querySelector('#lm-pay-roster-reconciliation'));assert(s.effects.panes.settlements.hidden);assert(s.effects.result.className.includes('sr-only'));assert(s.effects.approve.disabled);assert.equal(s.effects.approve.textContent,'تم اعتماد المؤثرات');c.lmPayEffectsSelect(s,'settlements');assert(!s.effects.panes.settlements.hidden&&s.effects.panes.attendance.hidden);c.lmPayEffectsSelect(s,'attendance');assert(!s.effects.panes.attendance.hidden&&s.effects.panes.overtime.hidden);
 // A real settlement in this cycle gets the existing preview action; historical exits do not.
 const realRoster=c.lmPayCycleRoster;
 c.lmPayCycleRoster=()=>({activeCount:343,employees:Array(344).fill({}),extra:[{code:'197',name:'Employee 197',end:'2026-12-10',window:{settlement:true}},{code:'198',name:'Historical',end:'2027-01-01',window:{settlement:false}}],excluded:[]});
 c.lmPayRenderRoster();const settle=s.effects.panes.settlements.querySelectorAll('button');assert.equal(settle.length,1);assert.equal(settle[0].textContent,'معاينة التسوية');settle[0].onclick();assert.deepEqual(opens.pop(),['settlement','197']);c.lmPayCycleRoster=realRoster;c.lmPayEffectsSelect(s,'overtime');assert(s.effects.panes.attendance.hidden&&!s.effects.panes.overtime.hidden);
 assert(s.panes.sheet.hidden);c.lmPayWorkspaceSelectTab(s,'sheet');assert(!s.panes.sheet.hidden&&s.panes.overview.hidden);assert.equal(s.buttons.sheet.getAttribute('aria-selected'),'true');c.lmPayWorkspaceSelectTab(s,'inputs');assert(!s.panes.inputs.hidden);
 c.lmPayWorkspaceSelectTab(s,'approval');c.lmPayWorkspaceSelectTab(s,'milk');c.lmPayWorkspaceSelectTab(s,'approval');assert.deepEqual(opens,[['approval','2026-12'],['milk','2026-12']]);assert.equal(s.cycleSurface.parentElement,s.panes.approval);assert.equal(s.cycleMode,'approval');
 confirm=false;await c.lmPayWorkspaceSelectMonth(s,'2026-11');assert.equal(s.month,'2026-12');confirm=true;await c.lmPayWorkspaceSelectMonth(s,'2026-11');await tick();assert.equal(s.month,'2026-11');assert.deepEqual(opens.at(-1),['approval','2026-11']);assert(!s.mounted.has('milk'));c.lmPayWorkspaceOpenReports(s);assert.equal(navigate.at(-1),'reports');assert.equal(run('lmPayrollReportContext.month'),'2026-11');
 console.log('PASS: actual toolbar and legacy workbench slots preserved, one panel visible, lazy mount once, guarded cycle switch and report navigation');
 roleAdmin=false;c.lmPortalNavigationAccess=staff;scope={mode:'employees',targetMap:{'101':true,'102':false}};reads=[];opens=[];c.lmPayWorkspaceRender();await tick();const st=state();assert.equal(Object.keys(st.panes).length,2);assert(!doc.getElementById('lm-payroll-table'));assert(!st.settings);assert(!c.lmPayWorkspaceSelectTab(st,'approval'));assert(!reads.includes('payroll_published'));assert(reads.includes('payroll_published/101'));assert(!reads.includes('payroll_published/102'));assert(!reads.includes('director_payroll_summaries'));assert.deepEqual(Object.keys(st.read.pay),['101']);c.lmPayWorkspaceOpenReports(st);assert.equal(navigate.length,1);
 console.log('PASS: nonadmin receives scoped published records only — no hidden admin tools, no company summary or report access');
 // A delayed response from an earlier view must not populate the new user's view.
 let release;settleRead=new Promise(r=>release=r);const oldRead=c.lmPayWorkspaceRead(st);await tick();c.portalAuth.currentUser.uid='other';root.replaceChildren();release();await oldRead;assert(!c.lmPayWorkspaceCurrent(st));settleRead=null;
 console.log('PASS: stale async read cannot restore data after account/view change');
 console.log('PAYROLL WORKSPACE TESTS PASSED');
})().catch(e=>{console.error(e);process.exitCode=1;});
