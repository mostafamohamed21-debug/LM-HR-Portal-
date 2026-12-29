'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const core=require('../payroll-reports.js');
const app=fs.readFileSync(__dirname+'/../app.js','utf8'),script=fs.readFileSync(__dirname+'/../payroll-reports.js','utf8');
const engine=vm.createContext({lmPayNum:(v,d=0)=>v==null||v===''||!Number.isFinite(Number(v))?d:Number(v)});
const extract=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
vm.runInContext(extract('function lmPayTax(','/* Live attendance')+
 extract('const LM_PC_INPUT=','const LM_PC_INPUT_RETURNS=')+
 extract('function lmPayCalcWithGrants(','function lmPayrollCycleRows(')+
 extract('function lmPayCycleCash(','function lmPayCycleVerifyCap('),engine);
const config={taxVersion:2,taxPhone:.2,taxTransport:0,taxGlasses:0,insuranceMin:2700,insuranceMax:16700,grantVersion:1};
const deps={calculate:engine.lmPayCalcWithGrants,cash:engine.lmPayCycleCash,localizedName:(c,row)=>row.name};
function fixture(month='2026-12',inputs={gross:9500,insurance:7400},opts={}){
 const row=engine.lmPayrollCycleRow(inputs,config);
 return {meta:{month,batch:'revision_'+month,testOnly:!!opts.testOnly,sourceVersion:1,draftVersion:2},source:{config:{...config}},draft:{deferOvertime:!!opts.defer},rows:{'128':{...row,name:opts.name||'موظف الاختبار'}}};
}
function verified(a){return {month:a.meta.month,revision:a.meta.batch,testOnly:a.meta.testOnly,rows:core.project(a,deps)};}
test('matches original 9500/7400 approved engine calculation',()=>{const [r]=verified(fixture()).rows;assert.equal(r.net,8132.58);assert.equal(r.earning,9500);assert.equal(r.insuranceEmployee,814);assert.equal(r.employerInsurance,1387.5);assert.equal(r.companyTax,0);assert.equal(r.cost,10887.5)});
test('grant tax borne by employer; grant and overtime deducted from cash exactly once',()=>{const a=fixture('2026-12',{gross:15000,insurance:10000,overtime:1500,grant:1000,phone:500,meal:300},{defer:true});const [r]=verified(a).rows;assert.equal(r.earning,17500);assert.ok(r.companyTax>0);assert.equal(Math.round((r.employeeTax+r.companyTax)*100)/100,r.tax);assert.equal(r.deferredOvertime,1500);assert.equal(r.deferredGrant,1000);assert.equal(r.net,Math.round((r.netEntitlement-2500)*100)/100);assert.equal(r.cost,Math.round((r.earning+r.employerInsurance+r.companyTax)*100)/100)});
test('included allowances not added twice; excluded allowances shown',()=>{let [r]=verified(fixture('2026-12',{gross:9500,insurance:7400,phone:500,meal:300})).rows;assert.equal(r.earning,9500);assert.equal(r.excluded,700);[r]=verified(fixture('2026-12',{gross:9500,insurance:7400,phone:500,meal:300,included:false})).rows;assert.equal(r.earning,10300)});
test('uninsured employee has zero contribution and report insured wage',()=>{const [r]=verified(fixture('2026-12',{gross:9500,insurance:7400,insured:false})).rows;assert.equal(r.insuredWage,0);assert.equal(r.insuranceTotal,0);assert.equal(r.insured,false)});
test('tampered frozen calculation fails closed',()=>{const a=fixture();a.rows[128].calc.tax+=1;assert.throws(()=>verified(a),/FROZEN_BREAKDOWN_MISMATCH/)});
test('annual report aggregates actual months, never test archives or missing months',()=>{const a=verified(fixture('2026-10')),b=verified(fixture('2026-12')),fake=verified(fixture('2026-11',undefined,{testOnly:true}));const r=core.annual('2026',[a,fake,b]);assert.deepEqual(r.covered,['2026-10','2026-12']);assert.equal(r.missing.length,10);assert.equal(r.rows[0].tax,a.rows[0].tax*2);assert.equal(r.rows[0].cycles,'2026-10 / 2026-12');assert.throws(()=>core.annual('2026',[a,a]),/DUPLICATE_CYCLE/)});
test('comparison only for adjacent actual months',()=>{const a=verified(fixture('2026-10')),b=verified(fixture('2026-12')),c=verified(fixture('2027-01',{gross:13000,insurance:7400}));const r=core.compare([c,b,a]);assert.equal(r[1].change,null);assert.ok(r[2].change>0);assert.equal(core.previous('2027-01'),'2026-12')});
test('CSV formula injection protected, quotes escaped, report header has no test watermark or internal revision',()=>{const a=verified(fixture('2026-12',undefined,{testOnly:true,name:'=HYPERLINK("x")'}));const csv=core.csv('tax',{...a,covered:[a.month],missing:[]},a.rows,'en');assert.match(csv,/"'=HYPERLINK\(""x""\)"/);assert.doesNotMatch(csv,/TEST ONLY/);assert.doesNotMatch(csv,/revision_2026-12|NOT PAYABLE/);assert.match(csv,/Total/);assert.equal(csv.charCodeAt(0),0xfeff)});
test('code/name filter and cent-wise totals',()=>{const a=verified(fixture());assert.equal(core.filter(a.rows,'128').length,1);assert.equal(core.filter(a.rows,'موظف').length,1);assert.equal(core.filter(a.rows,'999').length,0);assert.equal(core.sum([{x:.1},{x:.2}],'x'),.3)});
function node(tag='',cls='',txt=''){return {tag,cls,textContent:txt,children:[],value:'',isConnected:true,style:{},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(){},removeAttribute(){},querySelector(){return null}}}
const tick=()=>new Promise(r=>setImmediate(r));
function ui({admin=false,reports=true,payroll=true,exporter=true}={}){
 const card=node('article'),calls=[],a=fixture(),ctx={hrText:(x,y)=>x,lmPayWorkspaceEl:node,portalAuth:{currentUser:{uid:'u'}},portalIsAdmin:()=>admin,lmPortalHasPermission:(_,m)=>m==='reports'?reports:payroll,lmPayArchiveAllowed:()=>payroll,lmPortalNavigationAccess:{},hrActivePage:'reports',currentLang:'ar',lmPayrollReportContext:{uid:'u',month:'2026-12'},lmActiveCycleMonth:()=> '2027-01',lmPayCurrentMonth:()=> '2026-12',lmReportsCenter(){card.children=[]},lmPayWorkspaceOpenReports(){calls.push('old')},lmPayWorkspaceCurrent:()=>true,lmPayWorkspaceReportsAllowed:()=>reports,showHRPage:p=>calls.push(p),lmUnifiedTabsStyle(){},document:{querySelector:()=>card,createTextNode:x=>x},lmPayrollCycleAccess:()=>exporter,lmPayMoney:String,lmDirectorKPIs:(el,rows)=>el.replaceChildren(rows),lmDirectorTable:(el,columns,rows)=>el.replaceChildren({columns,rows}),lmPortalRequirePermission:async(m)=>{calls.push(m);if(!reports&&!admin)throw Error('ACCESS_DENIED');return {uid:'u'}},lmPayArchiveRequire:async(action)=>{calls.push(action);if(!payroll&&!admin)throw Error('ACCESS_DENIED');return 'u'},lmPayArchiveFinal:async()=>{calls.push('archive');return a},lmPayArchiveMetadata:async()=>a.meta,lmPayCalcWithGrants:deps.calculate,lmPayCycleCash:deps.cash,lmPayrollLocalizedName:deps.localizedName};
 vm.createContext(ctx);vm.runInContext(script,ctx);ctx.lmReportsCenter();return {ctx,card,calls,a,get panel(){return card.children[0]}};
}
test('report mounts only for dual report/payroll scope',()=>{assert.equal(ui({reports:false}).card.children.length,0);assert.equal(ui({payroll:false}).card.children.length,0);assert.equal(ui().panel.children[0].children.length,11)});
test('monthly selector initialized from payroll link; load is explicit and permission-gated',async()=>{const h=ui();assert.equal(h.panel.children[1].children[0].children[1].value,'2026-12');assert.deepEqual(h.calls,[]);h.panel.children[1].children[2].onclick();await tick();assert.ok(h.calls.includes('archive'));assert.equal(h.panel.children[5].children[0].rows.length,2);assert.equal(h.panel.children[7].hidden,false)});
test('admin may print/export review reports but view-only delegated role cannot',async()=>{for(const [h,hidden] of [[ui({admin:true}),false],[ui({exporter:false}),true]]){h.panel.children[1].children[2].onclick();await tick();assert.equal(h.panel.children[7].hidden,hidden);assert.equal(h.panel.children[5].children[0].rows.length,2)}});
test('archive report navigation carries selected archive month instead of active month',()=>{const h=ui();h.ctx.lmPayWorkspaceOpenReports({active:'archive',archiveMonth:'2026-11',month:'2027-01',uid:'u'});assert.equal(h.ctx.lmPayrollReportContext.month,'2026-11');assert.deepEqual(h.calls,['reports'])});
test('index loads report script after the existing app',()=>{const html=fs.readFileSync(__dirname+'/../index.html','utf8');assert.ok(html.indexOf('src="payroll-reports.js?v=')>html.indexOf('src="app.js?v='));});
test('deductions tab switches and loads; report tabs wrap without horizontal scrolling',async()=>{const h=ui({admin:true});const tabs=h.panel.children[0];assert.equal(tabs.style.flexWrap,'wrap');assert.equal(tabs.style.overflowX,'visible');const b=tabs.children.find(x=>x.textContent==='الاستقطاعات والسلف');assert.ok(b);b.onclick();h.panel.children[1].children[2].onclick();await tick();assert.equal(h.panel.children[5].children[0].rows.length,2);assert.equal(h.panel.children[7].hidden,false);});

test('report center keeps the existing admin audit category and wraps main sections',()=>{const h=ui({admin:true}),heading=node('h2','','الرقابة الإدارية'),open=node('button','','فتح سجل الرقابة'),audit={querySelector:s=>s==='h2,h3'?heading:open},host={querySelector:()=>audit},styles=[];Object.assign(h.ctx.document,{getElementById:id=>id==='hr-reports-view'?host:styles.find(x=>x.id===id)||null,createElement:tag=>node(tag),head:{append:s=>styles.push(s)}});h.ctx.lmReportsCenter();assert.equal(heading.textContent,'سجل الرقابة الإدارية');assert.equal(open.textContent,'فتح سجل الرقابة الإدارية');assert.match(styles[0].textContent,/repeat\(4,minmax\(0,1fr\)\)/);assert.equal(styles.length,1)});

async function slipsUI({admin=true,exporter=true,count=30,testOnly=false}={}){
 const h=ui({admin,exporter}),dialogs=[],printed=[];let browserMessages=0;
 const base=h.a.rows['128'];h.a.meta.testOnly=testOnly;h.a.rows=Object.fromEntries(Array.from({length:count},(_,i)=>[String(1001+i),{...base,name:'موظف رقم '+(1001+i)}]));
 const active={isConnected:true,focus(){}};
 const createElement=tag=>{
  const n=node(tag);n.listeners={};n.addEventListener=(type,fn)=>{n.listeners[type]=fn};n.remove=()=>{n.isConnected=false};
  if(tag==='dialog'){n.showModal=()=>{n.open=true};n.close=()=>{n.open=false;n.listeners.close?.()}}
  if(tag==='iframe')n.contentWindow={focus(){},print(){printed.push(n.srcdoc)}};
  return n;
 };
 Object.assign(h.ctx.document,{createElement,activeElement:active,body:{append:d=>dialogs.push(d)}});
 Object.assign(h.ctx,{URL,location:{href:'https://example.test/index.html'},escapeHtml:x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),window:{confirm:()=>{browserMessages++;throw Error('Unexpected confirm')},open:()=>{browserMessages++;throw Error('Unexpected popup')}}});
 h.panel.children[0].children.find(x=>x.textContent==='قسائم المرتبات').onclick();h.panel.children[1].children[2].onclick();await tick();
 const tools=h.panel.children[1].children[3],rows=()=>h.panel.children[5].children[0].rows,search=q=>{const input=h.panel.children[1].children[1].children[0];input.value=q;input.oninput()};
 const check=(i,value=true)=>{const box=rows()[i][0];box.checked=value;box.onchange()};
 const preview=async()=>{tools.children[3].onclick();await tick();return dialogs.at(-1)};
 return {...h,tools,rows,search,check,preview,dialogs,printed,get browserMessages(){return browserMessages}};
}
const slipIDs=html=>[...html.matchAll(/<h2>(\d+) — /g)].map(m=>m[1]);
test('pay slips initially select nobody and cannot print all by default',async()=>{const h=await slipsUI();assert.equal(h.tools.hidden,false);assert.equal(h.tools.children[3].disabled,true);assert.equal(h.rows().length,25);assert.ok(h.rows().every(r=>!r[0].checked));await h.preview();assert.equal(h.dialogs.length,0);assert.equal(h.browserMessages,0)});
test('single employee preview contains exactly one pay slip and print is in-page',async()=>{const h=await slipsUI();h.check(1);const d=await h.preview();assert.ok(d.open);const iframe=d.children[1],controls=d.children[0].children[1];assert.deepEqual(slipIDs(iframe.srcdoc),['1002']);assert.equal(h.browserMessages,0);assert.equal(controls.children[0].disabled,true);iframe.onload();assert.equal(controls.children[0].disabled,false);controls.children[0].onclick();assert.equal(h.printed.length,1);assert.deepEqual(slipIDs(h.printed[0]),['1002']);controls.children[1].onclick();assert.equal(d.isConnected,false)});
test('multi-selection survives search and pagination without adding unselected results',async()=>{const h=await slipsUI();h.check(0);h.panel.children[6].children[2].onclick();h.check(0);h.search('1030');h.check(0);assert.match(h.tools.children[0].textContent,/3.*2/);const d=await h.preview();assert.deepEqual(slipIDs(d.children[1].srcdoc),['1001','1026','1030']);assert.equal(h.browserMessages,0)});
test('select-page deliberately selects 25, can deselect and clear; no large-batch browser warning',async()=>{const h=await slipsUI();h.tools.children[1].onclick();assert.ok(h.rows().every(r=>r[0].checked));const d=await h.preview();assert.equal(slipIDs(d.children[1].srcdoc).length,25);assert.equal(h.browserMessages,0);d.children[0].children[1].children[1].onclick();h.tools.children[1].onclick();assert.equal(h.tools.children[3].disabled,true);h.check(0);h.tools.children[2].onclick();assert.equal(h.tools.children[3].disabled,true)});
test('selection clears on changing archive month or reloading report',async()=>{const h=await slipsUI();h.check(0);h.panel.children[1].children[2].onclick();await tick();assert.equal(h.tools.children[3].disabled,true);h.check(0);const period=h.panel.children[1].children[0].children[1];period.value='2026-11';period.onchange();assert.equal(h.tools.hidden,true);assert.equal(h.tools.children[3].disabled,true)});
test('view-only delegated account cannot select or print pay slips',async()=>{const h=await slipsUI({admin:false,exporter:false});assert.equal(h.tools.hidden,true);assert.equal(h.rows()[0][0],'1001');await h.preview();assert.equal(h.dialogs.length,0)});
test('archive change during selection validation prevents opening preview',async()=>{const h=await slipsUI();h.check(0);h.a.meta.draftVersion=3;await h.preview();assert.equal(h.dialogs.length,0);assert.match(h.panel.children[2].textContent,/ARCHIVE_CHANGED/)});
test('test classification stays internal and preview excludes unselected names',async()=>{const h=await slipsUI({testOnly:true});h.check(4);const d=await h.preview();assert.doesNotMatch(d.children[1].srcdoc,/اختبار فقط/);assert.deepEqual(slipIDs(d.children[1].srcdoc),['1005']);assert.doesNotMatch(d.children[1].srcdoc,/موظف رقم 1006/)});

test('government report uses explicit frozen basic wage and never changes payroll net',()=>{
 const a=fixture('2026-12',{gross:15000,insurance:10000,grant:1000});a.source.rows={'128':{basicWageAtFreeze:5234.56}};
 const [r]=core.government(verified(a).rows);assert.equal(r.basicWage,5234.56);assert.equal(r.emergencyFund,52.35);assert.equal(r.insuranceTotal,2975);assert.ok(r.companyTax>0);
 assert.equal(r.governmentTotal,Math.round((r.insuranceTotal+r.employeeTax+r.companyTax+52.35)*100)/100);assert.equal(r.net,a.rows['128'].calc.net-1000);
});
test('government missing wages remain unknown; known contributions and tax are totaled',()=>{
 const a=fixture(),r=core.government(verified(a).rows)[0];assert.equal(r.basicWage,null);assert.equal(r.emergencyFund,null);assert.equal(r.governmentTotal,r.insuranceTotal+r.tax);assert.match(r.basicWageStatus,/ناقص/);
 const [zero]=core.government([{...r,basicWage:0}]);assert.equal(zero.emergencyFund,0);assert.equal(zero.governmentTotal,zero.insuranceTotal+zero.tax);
 assert.equal(core.reportTotal('government',[r,zero],'emergencyFund'),0);assert.equal(core.reportTotal('government',[r],'emergencyFund'),null);assert.equal(core.reportTotal('government',[r,zero],'governmentTotal'),2*r.governmentTotal);assert.match(core.governmentTotalRow([r,zero]).basicWageStatus,/1/);assert.equal(core.reportTotal('government',[r,zero],'insuranceTotal'),2*r.insuranceTotal);
 assert.match(core.csv('government',{covered:['2026-12'],missing:[],reviewOnly:true},[r,zero],'ar'),/الإجمالي/);
});
test('basic wage is explicit, validated, and independent of insurance and gross',()=>{
 vm.runInContext(extract('function lmPayrollBasicWage(','function fahdRenderCompleteFields('),engine);
 for(const v of [null,undefined,''])assert.equal(engine.lmPayrollBasicWage(v),null);
 for(const v of [-1,'bad','12.345',true,Infinity,1000000001])assert.throws(()=>engine.lmPayrollBasicWage(v),/INVALID_BASIC_WAGE/);
 assert.equal(engine.lmPayrollBasicWage('1000.25'),1000.25);
 assert.equal(JSON.stringify(engine.lmPayrollFrozenBasicWage({grossSalary:9500,insuranceWage:7400})),'{}');
 assert.equal(JSON.stringify(engine.lmPayrollFrozenBasicWage({basicWage:0})),'{"basicWageAtFreeze":0}');
});
test('government report loads via same permission-gated tab, preserves view-only permissions',async()=>{
 const h=ui({exporter:false});h.a.source.rows={'128':{basicWageAtFreeze:4000}};
 h.panel.children[0].children.find(x=>x.textContent==='المدفوعات الحكومية').onclick();
 h.panel.children[1].children[2].onclick();await tick();
 assert.equal(h.panel.children[5].children[0].rows.length,2);assert.equal(h.panel.children[7].hidden,true);
 assert.ok(h.panel.children[5].children[0].rows[0].includes('40.00'));
});

test('emergency fund applies only to insured employees; uninsured missing wages do not block totals',()=>{
 const a=fixture('2026-12',{gross:9500,insurance:7400,insured:false});
 const before=JSON.stringify(a.rows['128']);
 const [uninsured]=core.government(verified(a).rows);
 assert.equal(uninsured.insured,false);assert.equal(uninsured.basicWage,null);assert.equal(uninsured.emergencyFund,0);assert.equal(uninsured.governmentTotal,uninsured.tax);
 const [uninsuredWithWage]=core.government([{...uninsured,basicWage:5000}]);assert.equal(uninsuredWithWage.emergencyFund,0);
 const [insured]=core.government(verified(fixture()).rows.map(r=>({...r,basicWage:5000})));assert.equal(insured.emergencyFund,50);
 assert.equal(core.reportTotal('government',[insured,uninsured],'emergencyFund'),50);
 assert.equal(core.reportTotal('government',[insured,uninsured],'governmentTotal'),Math.round((insured.governmentTotal+uninsured.governmentTotal)*100)/100);
 assert.equal(JSON.stringify(a.rows['128']),before);assert.throws(()=>core.government([{...insured,insured:undefined}]),/MISSING_FROZEN_INSURANCE_STATUS/);
});

test('totals cover every additive visible column, ignore employee codes, counts across months and rates',()=>{
 const rows=verified(fixture()).rows;
 for(const k of ['tax','insurance','deductions','additions','cash','slips','costs','deferred']){
  const totals=core.totalRow(k,rows,'en');
  for(const key of core.specs[k].columns)if(typeof rows[0][key]==='number')assert.equal(totals[key],rows[0][key],k+':'+key);
  assert.equal(totals.code,undefined);assert.equal(totals.name,'Total');
 }
 const c=core.totalRow('compare',[{month:'2027-01',count:2,cost:20,change:3},{month:'2027-02',count:3,cost:40,change:2}]);
 assert.equal(c.cost,60);assert.equal(c.count,undefined);assert.equal(c.change,undefined);
});
test('government totals preserve known emergency relief and indicate missing data in every export',()=>{
 const [r]=core.government(verified(fixture()).rows),[known]=core.government([{...r,basicWage:5000}]);
 const data=core.exportRows('government',{period:'2026-12',reviewOnly:true},[r,known],'en',true),last=data.at(-1),ks=core.specs.government.columns;
 assert.equal(last[ks.indexOf('emergencyFund')],50);assert.equal(last[ks.indexOf('governmentTotal')],Math.round((r.governmentTotal+known.governmentTotal)*100)/100);
 assert.match(last[ks.indexOf('basicWageStatus')],/1/);assert.doesNotMatch(JSON.stringify(data),/revision_2026-12|NOT PAYABLE/);
});
