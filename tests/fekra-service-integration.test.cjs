'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync(__dirname+'/../app.js','utf8');
const start=app.indexOf('function lmAuditIdentityIndex('),end=app.indexOf('function lmLeaveReqPanel(){',start),source=app.slice(start,end);
function harness(admin,{extra={},fail=[]}={}){
 const nodes=new Map(),read=[];const node=()=>({value:'',innerHTML:'',textContent:'',style:{},querySelector(selector){if(!nodes.has(selector))nodes.set(selector,node());return nodes.get(selector)},querySelectorAll(){return ["[data-code]","[data-actor]","[data-from]","[data-to]","[data-type]"].map(k=>this.querySelector(k))}});
 const root=node();root.isConnected=true;root.remove=()=>{root.isConnected=false};const data={notification_audit:{batch:{recipientCount:3,createdAt:1760000000000,senderUid:'manager'}},'fekra_services/audit':{push:{code:'128',action:'PUSH_SENT',sent:2,failed:0,skipped:1,at:1760000000000}},ess_account_audit:{reset:{code:'128',action:'AUTH_RESTORE',recoveryPhase:'COMPLETE',createdAt:1760000000000,actorUid:'admin'}},...extra};
 let role=admin,html='',filename='',sheets=[];const printWin={document:{open(){},write(s){html=s},close(){}}};const XLSX={utils:{aoa_to_sheet:rows=>({rows}),book_new:()=>({}),book_append_sheet:(wb,ws,name)=>sheets.push({ws,name})},writeFile:(wb,name)=>{filename=name}};const ctx={portalAuth:{currentUser:{uid:'admin'}},portalIsAdmin:()=>role,window:{open:()=>printWin,XLSX},XLSX,hrActivePage:'payroll',currentLang:'ar',hrText:(a,b)=>a,hrEscape:x=>String(x),PORTAL_EMPLOYEE_COLLECTION:'employees_v2',PORTAL_ADMIN_UID:'admin',allEmployees:[],document:{getElementById:()=>null,createElement:()=>root,body:{append(){}}},db:{ref:p=>({once:async()=>{read.push(p);if(fail.includes(p))throw Error('PERMISSION_DENIED');return {val:()=>data[p]||{}}}})}};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {open:()=>ctx.lmAuditOpen(),ctx,root,nodes,read,logout:()=>{role=false;ctx.portalAuth.currentUser=null},get html(){return html},get filename(){return filename},get sheets(){return sheets}};
}
test('existing admin audit includes manual notification, FCM result and recovery phase',async()=>{const h=harness(true);await h.open();const content=h.nodes.get('[data-table]').innerHTML;assert.match(content,/إرسال إشعار داخلي/);assert.match(content,/عدد المستلمين: 3/);assert.match(content,/قبول الإشعار للإرسال من FCM/);assert.match(content,/Fekra HR Services/);assert.match(content,/COMPLETE/);assert.match(h.root.innerHTML,/value="notification"/);h.nodes.get('[data-type]').value='notification';h.nodes.get('[data-type]').oninput();assert.doesNotMatch(h.nodes.get('[data-table]').innerHTML,/AUTH_RESTORE/);assert.match(h.nodes.get('[data-table]').innerHTML,/Fekra HR Services/)});
test('nonadministrator does not read service audit',async()=>{const h=harness(false);await h.open();assert.deepEqual(h.read,[])});

test('existing audit prints and exports all filtered results, retaining role guard',async()=>{const h=harness(true);await h.open();assert.match(h.root.innerHTML,/data-print/);assert.match(h.root.innerHTML,/data-excel/);h.nodes.get('[data-type]').value='notification';h.nodes.get('[data-type]').oninput();h.nodes.get('[data-print]').onclick();assert.match(h.html,/سجل الرقابة الإدارية/);assert.match(h.html,/Fekra HR Services/);assert.doesNotMatch(h.html,/AUTH_RESTORE/);h.nodes.get('[data-excel]').onclick();assert.equal(h.filename,'administrative_audit.xlsx');assert.equal(h.sheets.length,2);assert.match(JSON.stringify(h.sheets),/Fekra HR Services/);const count=h.sheets.length;h.logout();h.nodes.get('[data-excel]').onclick();assert.equal(h.sheets.length,count)});

const at=1760000000000,month='2026-12',draftUid='fixture-payroll-uid',financeUid='fixture-finance-uid',directorUid='fixture-director-uid';
const payrollFixtures={
 portal_access:{[draftUid]:{code:'122',status:'Active'},[financeUid]:{code:'110',status:'Stopped'},[directorUid]:{code:'2',status:'Active'},manager:{code:'356',status:'Active'}},
 employees_v2:{'122':{'اسم الموظف ':'مسؤول أجور تجريبي'},'110':{'اسم الموظف ':'مسؤول حسابات تجريبي'},'2':{'اسم الموظف ':'مدير تجريبي'},'356':{'اسم الموظف ':'مسؤول تجريبي'},'778':{'اسم الموظف ':'مسؤول النظام التجريبي'}},
 payroll_cycle_drafts:{[month]:{batch1:{updatedAt:at,actorUid:draftUid,sourceVersion:at-1000,rows:{'356':{}}}}},
 payroll_cycle_sources:{[month]:{publishedAt:at-2000,actorUid:'admin'}},
 payroll_cycle_submissions:{[month]:{batch1:{at:at+1000,actorUid:draftUid}}},
 payroll_cycle_finance_reviews:{[month]:{batch1:{at:at+2000,actorUid:financeUid,decision:'APPROVED'}}},
 payroll_cycle_final:{[month]:{batch:'batch1',at:at+3000,actorUid:directorUid}}
};
test('all payroll audit stages resolve stored UID via immutable Portal mapping including stopped account',async()=>{
 const h=harness(true,{extra:payrollFixtures});await h.open();assert.ok(h.read.includes('portal_access'));
 const table=h.nodes.get('[data-table]').innerHTML;for(const [action,actor] of [['آخر حفظ لمسودة مرتبات','مسؤول أجور تجريبي — 122'],['إرسال كشف المرتبات للحسابات','مسؤول أجور تجريبي — 122'],['اعتماد الحسابات لكشف المرتبات','مسؤول حسابات تجريبي — 110'],['اعتماد دورة المرتبات النهائي','مدير تجريبي — 2'],['اعتماد المؤثرات','مسؤول النظام التجريبي — 778']]){assert.ok(table.split('<tr>').some(row=>row.includes(action)&&row.includes(actor)),action);}
 assert.doesNotMatch(table,/هوية غير مرتبطة/);
 h.nodes.get('[data-type]').value='payroll_cycle';h.nodes.get('[data-actor]').value='122';h.nodes.get('[data-actor]').oninput();
 const filtered=h.nodes.get('[data-table]').innerHTML;assert.match(filtered,/مسؤول أجور تجريبي — 122/);assert.doesNotMatch(filtered,/مسؤول حسابات تجريبي|مدير تجريبي/);
 h.nodes.get('[data-excel]').onclick();const ws=h.sheets[0].ws.rows;assert.ok(ws[0].includes('مرجع هوية المنفذ المسجل'));assert.ok(ws.slice(1).every(row=>row.includes(draftUid)&&row.includes('122')));
 h.nodes.get('[data-print]').onclick();assert.match(h.html,/مسؤول أجور تجريبي — 122/);assert.match(h.html,/fixture-payroll-uid/);
});
test('unknown UID even if numeric never becomes employee code; absent profile and failed directory explicitly flagged',async()=>{
 const extra={...payrollFixtures,portal_access:{...payrollFixtures.portal_access,[draftUid]:{code:'999',status:'Active'}},payroll_cycle_final:{[month]:{batch:'batch1',at:at+3000,actorUid:'122'}}};
 const h=harness(true,{extra});await h.open();let table=h.nodes.get('[data-table]').innerHTML;assert.match(table,/الاسم غير متاح للكود — 999/);assert.ok(table.split('<tr>').some(row=>row.includes('اعتماد دورة المرتبات النهائي')&&row.includes('هوية غير مرتبطة بحساب بورتال — 122')&&!row.includes('مسؤول أجور تجريبي')));assert.match(h.nodes.get('[data-info]').textContent,/حركات تحتاج مراجعة هوية المنفذ/);
 const denied=harness(true,{extra:payrollFixtures,fail:['portal_access']});await denied.open();table=denied.nodes.get('[data-table]').innerHTML;assert.match(table,/تعذر قراءة دليل حسابات البورتال/);assert.match(denied.nodes.get('[data-info]').textContent,/portal_access/);assert.doesNotMatch(table,/مسؤول أجور تجريبي — 122/);
});
test('account code vs recorded code conflict flagged without assigning actor; service sentinel restricted to service events',()=>{
 const h=harness(true),idx=h.ctx.lmAuditIdentityIndex(payrollFixtures.portal_access,payrollFixtures.employees_v2,{adminUid:'admin',lang:'ar'});
 const conflict=idx.resolve({actor:'110',actorKind:'code',actorUid:draftUid});assert.equal(conflict.state,'conflict');assert.equal(conflict.code,'');
 assert.equal(idx.resolve({actor:'FEKRA_HR_SERVICES',actorKind:'uid',type:'notification'}).state,'unmapped');
 assert.equal(idx.resolve({actor:'FEKRA_HR_SERVICES',actorKind:'service',type:'notification'}).state,'service');
 const historical=idx.resolve({actor:financeUid,actorKind:'uid'});assert.equal(historical.code,'110');assert.match(historical.source,/اسم ملف الموظف الحالي/);
});
