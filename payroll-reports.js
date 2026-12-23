/* Fekra payroll reports: read-only projections of verified, archived revisions.
 * No recalculation using today's settings, no Firebase writes, no bank/payment instruction.
 */
(function(root){
 'use strict';
 const monthOK=m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
 const codeOK=c=>typeof c==='string'&&/^\d{1,20}$/.test(c);
 const amount=n=>{if(typeof n!=='number'||!Number.isFinite(n)||n<0||n>1e9)throw Error('INVALID_FROZEN_AMOUNT');return n;};
 const cents=n=>Math.round(n*100),sum=(rows,key)=>rows.reduce((a,r)=>a+cents(r[key]),0)/100;
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const order=(a,b)=>a.code.localeCompare(b.code,undefined,{numeric:true});
 const money=n=>typeof n==='number'&&Number.isFinite(n)?n.toFixed(2):'—';
 const closing=typeof module!=='undefined'&&module.exports?require('./payroll-closing-reports.js'):root.FekraPayrollClosing;
 const fields={
  code:['الكود','Employee code'],name:['الموظف','Employee'],month:['الدورة','Cycle'],revision:['مرجع النسخة','Revision'],state:['حالة النسخة','Revision status'],
  gross:['الأجر الشامل','Gross'],earning:['إجمالي الاستحقاقات','Total earnings'],insuredWage:['أجر الاشتراك التأميني المستخدم','Insured wage used'],insured:['مؤمّن عليه','Insured'],
  insuranceEmployee:['تأمينات الموظف','Employee insurance'],employerInsurance:['تأمينات الشركة','Employer insurance'],insuranceTotal:['إجمالي الاشتراكات','Total contributions'],
  excluded:['الإعفاءات والمزايا المستبعدة بالمحرك','Engine benefit exclusions'],taxableMonth:['الوعاء الشهري بالمحرك','Engine monthly taxable base'],employeeTax:['ضريبة الموظف','Employee tax'],companyTax:['ضريبة تتحملها الشركة','Company-borne tax'],tax:['إجمالي ضريبة الدخل','Total income tax'],
  martyrs:['صندوق الشهداء','Martyrs fund'],deductions:['إجمالي خصم الموظف','Employee deductions'],netEntitlement:['صافي الاستحقاق','Net entitlement'],net:['الصافي المستحق للصرف','Net payable'],
  overtime:['الإضافي المستحق','Earned overtime'],deferredOvertime:['إضافي مؤجل','Deferred overtime'],deferredGrant:['منح مستقلة الصرف','Separately paid grants'],other:['استحقاقات أخرى','Other earnings'],phone:['بدل الهاتف','Phone'],transport:['بدل الانتقال','Transport'],glasses:['النظارات','Glasses'],bonus:['الحوافز','Incentives'],meal:['الوجبة','Meal'],included:['البدلات ضمن الشامل','Allowances included in gross'],
  penalty:['الجزاءات','Penalties'],loan:['السلف والأقساط','Loans and installments'],medical:['الخصم الطبي','Medical'],absence:['الغياب','Absence'],lateness:['التأخير','Lateness'],
  cost:['تكلفة الكشف على الشركة','Register employer cost'],cycles:['الدورات المتاحة للموظف','Employee covered cycles'],count:['عدد الموظفين','Employees'],change:['تغير التكلفة %','Cost change %'],coverage:['الدورات المتحقق منها','Verified cycles'],missing:['الدورات غير المتاحة','Unavailable cycles']
 };
 const specs={
  tax:{ar:'ضريبة كسب العمل',en:'Income tax',columns:['code','name','gross','earning','excluded','insuranceEmployee','taxableMonth','employeeTax','companyTax','tax'],totals:['earning','excluded','taxableMonth','employeeTax','companyTax','tax']},
  annual:{ar:'تجميع ضريبة العام',en:'Annual tax reconciliation support',columns:['code','name','cycles','earning','excluded','insuranceEmployee','taxableMonth','employeeTax','companyTax','tax'],totals:['earning','employeeTax','companyTax','tax']},
  insurance:{ar:'التأمينات الاجتماعية',en:'Social insurance',columns:['code','name','gross','insured','insuredWage','insuranceEmployee','employerInsurance','insuranceTotal'],totals:['insuredWage','insuranceEmployee','employerInsurance','insuranceTotal']},
  slips:{ar:'قسائم المرتبات',en:'Pay slips',columns:['code','name','gross','earning','deductions','netEntitlement','deferredOvertime','deferredGrant','net'],totals:['earning','deductions','netEntitlement','net']},
  cash:{ar:'كشف صافي الصرف',en:'Net payable statement',columns:['code','name','gross','netEntitlement','deferredOvertime','deferredGrant','net'],totals:['netEntitlement','deferredOvertime','deferredGrant','net']},
  costs:{ar:'تكلفة الأجور',en:'Payroll cost',columns:['code','name','gross','earning','employerInsurance','companyTax','cost'],totals:['gross','earning','employerInsurance','companyTax','cost']},
  deductions:{ar:'الاستقطاعات والسلف',en:'Deductions and loans',columns:['code','name','insuranceEmployee','employeeTax','martyrs','penalty','loan','medical','absence','lateness','deductions'],totals:['penalty','loan','medical','absence','lateness','deductions']},
  additions:{ar:'الإضافي والحوافز والبدلات',en:'Overtime, incentives and allowances',columns:['code','name','gross','included','overtime','phone','transport','glasses','bonus','meal','other','deferredGrant','earning'],totals:['overtime','phone','transport','glasses','bonus','meal','other','deferredGrant','earning']},
  deferred:{ar:'المستحقات المؤجلة والمستقلة',en:'Deferred and independent entitlements',columns:['code','name','netEntitlement','deferredOvertime','deferredGrant','net'],totals:['deferredOvertime','deferredGrant','net']},
  compare:{ar:'مقارنة تكاليف الدورات',en:'Cycle cost comparison',columns:['month','count','gross','earning','employerInsurance','companyTax','cost','net','change'],totals:[]}
 };
 if(closing){Object.assign(fields,closing.fields);Object.assign(specs,closing.specs);}
 const labels=(key,lang='ar')=>fields[key]?.[lang==='ar'?0:1]||key;
 function project(archive,{calculate,cash,localizedName}){
  if(!archive?.meta||!monthOK(archive.meta.month)||typeof archive.meta.batch!=='string'||!archive.meta.batch||!archive.source?.config||!archive.rows||!archive.draft)throw Error('ARCHIVE_NOT_VERIFIED');
  const result=[];
  for(const [code,row] of Object.entries(archive.rows)){
   if(!codeOK(code)||!row?.input||!row.calc)throw Error('INVALID_FROZEN_ROW');
   const i=row.input,c=row.calc,detail=calculate(i,archive.source.config),payment=cash(row,archive.draft.deferOvertime===true);
   // Reproduce ONLY derived tax/insured-wage breakdown from frozen config.
   // Report monetary values from the approved calculation, not today's engine settings.
   for(const k of ['earning','tax','insuranceEmployee','employerInsurance','deductions','net','martyrs'])if(amount(c[k])!==amount(detail[k]))throw Error('FROZEN_BREAKDOWN_MISMATCH: '+code);
   const employeeTax=amount(c.employeeTax??c.tax),companyTax=amount(c.companyTax??0);
   if(round(employeeTax+companyTax)!==c.tax||employeeTax!==(detail.employeeTax??detail.tax)||companyTax!==(detail.companyTax??0))throw Error('FROZEN_TAX_MISMATCH');
   const r={code,name:localizedName(code,row,archive.identities||{}),month:archive.meta.month,revision:archive.meta.batch,testOnly:archive.meta.testOnly===true,
    gross:amount(i.gross),earning:amount(c.earning),insured:i.insured!==false,insuredWage:i.insured===false?0:amount(detail.insuredWage),
    insuranceEmployee:amount(c.insuranceEmployee),employerInsurance:amount(c.employerInsurance),insuranceTotal:round(c.insuranceEmployee+c.employerInsurance),
    excluded:amount(detail.excluded),taxableMonth:amount(detail.taxableMonth),employeeTax,companyTax,tax:amount(c.tax),martyrs:amount(c.martyrs),
    deductions:amount(c.deductions),netEntitlement:amount(payment.netEntitlement),net:amount(payment.net),deferredOvertime:amount(payment.deferredOvertime),deferredGrant:amount(payment.deferredGrant??0),
    included:i.included!==false&&i.included!==0,cost:round(c.earning+c.employerInsurance+companyTax)};
   for(const k of ['overtime','other','phone','transport','glasses','bonus','meal','penalty','loan','medical','absence','lateness'])r[k]=amount(i[k]);
   if(round(r.net+r.deferredOvertime+r.deferredGrant)!==r.netEntitlement||round(r.earning-r.deductions)!==r.netEntitlement)throw Error('FROZEN_CASH_MISMATCH: '+code);
   result.push(r);
  }
  if(!result.length)throw Error('EMPTY_FINAL_REGISTER');
  return result.sort(order);
 }
 function annual(year,archives){
  if(!/^\d{4}$/.test(String(year)))throw Error('INVALID_YEAR');
  const expected=Array.from({length:12},(_,idx)=>year+'-'+String(idx+1).padStart(2,'0')),covered=new Set(),byCode=new Map();
  const keys=['earning','excluded','insuranceEmployee','taxableMonth','employeeTax','companyTax','tax'];
  for(const a of archives){
   if(a?.testOnly||!expected.includes(a?.month)||!Array.isArray(a.rows)||!a.rows.length)continue;
   if(covered.has(a.month))throw Error('DUPLICATE_CYCLE');covered.add(a.month);
   for(const r of a.rows){if(r.month!==a.month||r.testOnly)throw Error('UNVERIFIED_ANNUAL_ROW');let x=byCode.get(r.code);if(!x){x={code:r.code,name:r.name,months:[]};for(const k of keys)x[k]=0;byCode.set(r.code,x);}
    if(x.months.includes(a.month))throw Error('DUPLICATE_EMPLOYEE_CYCLE');x.months.push(a.month);x.name=r.name;
    for(const k of keys)x[k]+=cents(amount(r[k]));
   }
  }
  const rows=[...byCode.values()].map(x=>({...x,...Object.fromEntries(keys.map(k=>[k,x[k]/100])),cycles:x.months.sort().join(' / ')})).sort(order);
  return {rows,covered:expected.filter(m=>covered.has(m)),missing:expected.filter(m=>!covered.has(m))};
 }
 function compare(archives){
  const real=archives.filter(a=>a&&!a.testOnly&&a.rows?.length).sort((a,b)=>a.month.localeCompare(b.month));
  if(new Set(real.map(a=>a.month)).size!==real.length)throw Error('DUPLICATE_CYCLE');
  let last=null;
  return real.map(a=>{const r={month:a.month,revision:a.revision,count:a.rows.length};for(const k of ['gross','earning','employerInsurance','companyTax','cost','net'])r[k]=sum(a.rows,k);
   const prev=last&&previous(a.month)===last.month?last:null;r.change=prev&&prev.cost>0?round((r.cost-prev.cost)*100/prev.cost):null;last=r;return r;});
 }
 function previous(m){if(!monthOK(m))throw Error('INVALID_MONTH');const [y,n]=m.split('-').map(Number);return n===1?String(y-1)+'-12':y+'-'+String(n-1).padStart(2,'0');}
 function filter(rows,q){q=String(q||'').trim().toLocaleLowerCase();return rows.filter(r=>!q||String(r.code??r.month??'').includes(q)||String(r.name??r.department??'').toLocaleLowerCase().includes(q));}
 function display(r,k,lang='ar'){
  const v=r[k];if(typeof v==='boolean')return v?(lang==='ar'?'نعم':'Yes'):(lang==='ar'?'لا':'No');
  return typeof v==='number'?(k==='count'?String(v):money(v)):v??'—';
 }
 function csv(kind,report,rows,lang='ar'){
  const spec=specs[kind],ar=lang==='ar',t=(a,b)=>ar?a:b;
  const header=[...spec.columns.map(k=>labels(k,lang)),labels('revision',lang),labels('state',lang),labels('coverage',lang),labels('missing',lang)];
  const quote=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const lines=[header,...rows.map(r=>[...spec.columns.map(k=>display(r,k,lang)),r.revision||report.revision||'—',report.testOnly?t('اختبار فقط — غير صالح للصرف','TEST ONLY — NOT PAYABLE'):(kind==='annual'||report.reviewOnly)?t('للمراجعة فقط — ليس إقرارًا أو أمر صرف','REVIEW ONLY — NOT A RETURN OR PAYMENT ORDER'):t('كشف مؤرشف — ليس إثبات صرف','Archived register — not proof of payment'),report.covered.join(' / '),report.missing.join(' / ')])];
  return '\uFEFF'+lines.map(r=>r.map(quote).join(',')).join('\r\n');
 }
 const core={specs,labels,project,annual,compare,previous,filter,display,csv,sum,money,monthOK};
 if(typeof module!=='undefined'&&module.exports){module.exports=core;return;}
 root.FekraPayrollReports=core;
 const t=(a,b)=>hrText(a,b),E=(tag,cls='',text='')=>lmPayWorkspaceEl(tag,cls,text);
 const allowed=()=>portalIsAdmin()||lmPortalHasPermission(lmPortalNavigationAccess,'reports','view')&&lmPayArchiveAllowed(lmPortalNavigationAccess);
 async function requireReport(action='view'){
  const a=await lmPortalRequirePermission('reports','view'),uid=await lmPayArchiveRequire(action==='export'&&portalIsAdmin()?'view':action);
  if(a.uid!==uid||portalAuth.currentUser?.uid!==uid)throw Error('ACCESS_DENIED');
  return uid;
 }
 async function readArchive(month){
  const a=await lmPayArchiveFinal(month);
  return {month,revision:a.meta.batch,sourceVersion:a.meta.sourceVersion,draftVersion:a.meta.draftVersion,testOnly:a.meta.testOnly===true,rows:project(a,{calculate:lmPayCalcWithGrants,cash:lmPayCycleCash,localizedName:lmPayrollLocalizedName})};
 }
 const notes={
  tax:['عرض الضريبة المثبتة في الكشف؛ لا يمثل نموذج الاحتساب الشهري الرسمي ولا إثبات السداد.','Frozen tax figures only; not the official monthly form or proof of payment.'],
  annual:['تجميع الضريبة من الدورات الفعلية المؤرشفة؛ ليس تسوية ضريبية نهائية. الدورات غير المتاحة لا تعتبر صفرًا.','Aggregate verified actual archived cycles; not a final tax settlement. Unavailable cycles are never treated as zero.'],
  cash:['بيان الصافي المعتمد بعد استبعاد الإضافي المؤجل والمنح المستقلة، وليس ملف تحويل بنكي أو إثبات صرف.','Approved net after deferred overtime and independent grants; not a bank transfer file or proof of payment.'],
  costs:['تكلفة الكشف تشمل الاستحقاقات وتأمينات الشركة والضريبة التي تتحملها؛ لا تشمل مصروفات أو حوافز خارج هذا الكشف. الإدارة التاريخية غير مثبتة في الكشف الحالي.','Register cost includes earnings, employer insurance and employer-borne tax; excludes off-register expenses. Historical department is not frozen in the current register.'],
  additions:['البدلات المدرجة ضمن الشامل معلومات تفصيلية وليست إضافة ثانية على الأجر.','Included allowances are informational and are not added to gross a second time.'],
  deferred:['مبالغ مثبتة في الكشف وليست تأكيد صرف؛ راجع المستحقات والصرف لمعرفة حالة التنفيذ. حافز اللبن خارج هذا الكشف.','Frozen entitlements, not confirmation of disbursement; see Independent payments for execution. Milk incentive is outside this register.'],
  deductions:['تفصيل الاستقطاعات المثبتة في الكشف المعتمد، بما فيها السلف والأقساط؛ لا يُنشئ التقرير أي خصم أو حركة مالية.','Approved register deduction breakdown including loans/installments; no deductions or financial movements are posted.'],
  compare:['المقارنة بين الدورات المؤرشفة المتتالية الفعلية. لا تُعتبر الدورة المفقودة صفرًا.','Actual consecutive archived cycles only. A missing cycle is not zero.'],
  insurance:['اشتراكات من الكشف المعتمد، وليس إقرارًا للتأمينات أو إثبات توريد.','Contributions from approved register, not an insurance filing or remittance receipt.'],
  slips:['قسائم من النسخة المقفلة؛ اختر الموظفين المطلوبين ثم معاينة وطباعة المحدد. صافي الاستحقاق ليس بالضرورة صافي الصرف.','Select employees, then preview and print selected slips. Net entitlement may differ from net payable.']
 };
 if(closing)Object.assign(notes,closing.notes);
 function printMarkup(kind,report,rows,embedded=false){
  const esc=escapeHtml,lang=currentLang==='ar'?'ar':'en',label=k=>labels(k,lang),spec=specs[kind],name=t(spec.ar,spec.en),notice=t(...notes[kind]);
  const state=report.testOnly?t('اختبار فقط — غير صالح للصرف','TEST ONLY — NOT PAYABLE'):report.reviewOnly?t('للمراجعة فقط — ليس إقرارًا أو أمر صرف','REVIEW ONLY — NOT A RETURN OR PAYMENT ORDER'):t('نسخة مؤرشفة — للعرض والتوثيق','Archived register — documentation only');
  const coverage=t('الدورات المتحقق منها: ','Verified cycles: ')+report.covered.join(' / ')+(report.missing.length?' · '+t('غير متاحة: ','Unavailable: ')+report.missing.join(' / '):'');
  const header=()=>'<header><img src="'+esc(new URL('logo.png',location.href).href)+'" alt=""><div><h1>'+esc(name)+'</h1><p>'+esc(state)+' · '+esc(report.period)+'</p></div></header>';
  const tab=(ks,rs)=>'<table><thead><tr>'+ks.map(k=>'<th>'+esc(label(k))+'</th>').join('')+'</tr></thead><tbody>'+rs.map(r=>'<tr>'+ks.map(k=>'<td>'+esc(String(display(r,k,lang)))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  const foot=()=>'<footer>'+esc(notice)+'<p>'+esc(coverage)+'</p><p>'+esc(t('وقت إعداد التقرير: ','Generated: ')+new Date().toLocaleString(lang==='ar'?'ar-EG':'en-GB',{timeZone:'Africa/Cairo'}))+'</p></footer>';
  const slips=kind==='slips'?rows.map(r=>'<section class="slip">'+header()+'<h2>'+esc(r.code+' — '+r.name)+'</h2><p>'+esc(t('مرجع النسخة: ','Revision: ')+r.revision)+'</p><div class="pairs">'+['gross','included','phone','transport','glasses','bonus','meal','overtime','other','deferredGrant','earning','insuranceEmployee','employeeTax','martyrs','penalty','loan','medical','absence','lateness','deductions','netEntitlement','deferredOvertime','net'].map(k=>'<div><span>'+esc(label(k))+'</span><strong>'+esc(String(display(r,k,lang)))+'</strong></div>').join('')+'</div>'+foot()+'</section>').join(''):'';
  return '<!doctype html><html lang="'+lang+'" dir="'+(lang==='ar'?'rtl':'ltr')+'"><head><meta charset="utf-8"><title>'+esc(name)+'</title><style>@page{size:A4 '+(kind==='slips'?'portrait':'landscape')+';margin:12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#111;margin:0;font-size:10pt}header{display:flex;align-items:center;gap:14px;border-bottom:1px solid #888;margin-bottom:12px}header img{max-width:85px;max-height:55px;object-fit:contain}h1{font-size:17pt;margin:4px 0}h2{font-size:13pt}p{margin:5px 0}table{border-collapse:collapse;width:100%;font-size:9pt}thead{display:table-header-group}th,td{padding:5px 4px;border:1px solid #aaa;text-align:start;overflow-wrap:anywhere}th{background:#e9eef4}tr{break-inside:avoid}footer{margin-top:12px;font-size:9pt}.pairs{display:grid;grid-template-columns:1fr 1fr;gap:6px 14px}.pairs>div{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #ccc;padding:6px;break-inside:avoid}.slip{break-after:page}.slip:last-child{break-after:auto}.test{color:#990000;text-align:center;font-weight:bold}@media print{button{display:none}}</style></head><body>'+(embedded?'':'<button onclick="window.print()">'+esc(t('طباعة','Print'))+'</button>')+'<div class="test">'+(report.testOnly?esc(state):'')+'</div>'+(kind==='slips'?slips:header()+tab([...spec.columns,'revision'],rows.map(r=>({...r,revision:r.revision||report.revision||'—'})))+foot())+'</body></html>';
 }
 function printDocument(win,kind,report,rows){win.document.open();win.document.write(printMarkup(kind,report,rows));win.document.close();}
 function previewSlips(report,rows,stillValid,notice){
  const dialog=document.createElement('dialog'),top=E('div','flex flex-wrap items-center justify-between gap-2'),title=E('h2','text-lg font-bold',t('معاينة قسائم المرتبات — ','Pay slip preview — ')+rows.length+' '+t('موظف','employee(s)')),controls=E('div','flex flex-wrap gap-2'),frame=document.createElement('iframe'),print=E('button','portal-action-btn',t('طباعة المحدد','Print selected')),close=E('button','portal-ghost-btn',t('إغلاق المعاينة','Close preview'));
  const previous=document.activeElement;
  dialog.dir=currentLang==='ar'?'rtl':'ltr';dialog.setAttribute('aria-label',title.textContent);
  dialog.style.cssText='position:fixed;inset:0;margin:auto;width:min(960px,96vw);max-height:94vh;max-width:96vw;background:#101d35;color:#e2e8f0;border:1px solid #285476;border-radius:14px;padding:14px;box-sizing:border-box;overflow:auto';
  frame.title=t('معاينة القسائم المحددة فقط','Preview selected pay slips only');frame.style.cssText='width:100%;height:72vh;max-height:calc(94vh - 110px);background:white;border:0;border-radius:8px;margin-top:12px';
  print.type=close.type='button';print.disabled=true;
  const dismiss=()=>{if(dialog.open)dialog.close();else dialog.remove();};
  close.onclick=dismiss;dialog.addEventListener('close',()=>{dialog.remove();if(previous?.isConnected)previous.focus();},{once:true});
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  frame.onload=()=>{if(stillValid())print.disabled=false;else dismiss();};
  print.onclick=()=>{if(print.disabled)return;if(!stillValid()){dismiss();notice.textContent=t('تغيّر الكشف أو الصلاحية، أعد اختيار القسائم','Report or permission changed; select slips again');return;}try{frame.contentWindow.focus();frame.contentWindow.print();}catch(e){notice.textContent=t('تعذرت الطباعة، حاول مرة أخرى','Print unavailable; retry');dismiss();}};
  controls.append(print,close);top.append(title,controls);dialog.append(top,frame);frame.srcdoc=printMarkup('slips',report,rows,true);document.body.append(dialog);dialog.showModal();
 }
 const payKinds={payOT:'overtime',payMilk:'milk',payGrant:'grant'};
 async function requireClosing(kind,action='view'){
  if(payKinds[kind])await lmIPRequire(payKinds[kind],action);
  if(kind==='termination'){
   const uid=portalAuth.currentUser?.uid,a=await lmPortalRequirePermission('employees','view');
   if(!portalIsAdmin()){const live=(await db.ref('portal_access/'+uid).once('value')).val(),scope=await lmPortalReadScope(live);if(a.uid!==uid||scope?.mode!=='all'||scope.legacy||!lmPortalHasPermission(live,'employees','view'))throw Error('ACCESS_DENIED');}
   if(portalAuth.currentUser?.uid!==uid)throw Error('ACCESS_DENIED');
  }
 }
 function closingAllowed(kind){
  if(payKinds[kind])return lmIPAllowed(lmPortalNavigationAccess,payKinds[kind],'view',portalIsAdmin());
  if(kind==='termination')return portalIsAdmin()||lmPortalHasPermission(lmPortalNavigationAccess,'employees','view')&&lmPortalScopeSnapshot?.mode==='all'&&!lmPortalScopeSnapshot?.legacy;
  return true;
 }
 async function evidenceFile(file,kind){
  if(!file)return [];
  if(!root.XLSX)throw Error('EXCEL_LIBRARY_UNAVAILABLE');
  if(file.size>4*1024*1024||!/\.(xlsx|csv)$/i.test(file.name))throw Error('INVALID_EVIDENCE_FILE');
  const wb=root.XLSX.read(await file.arrayBuffer(),{type:'array',raw:true,cellFormula:true}),sheet=wb.Sheets[wb.SheetNames[0]];
  if(!sheet||!sheet['!ref'])throw Error('EMPTY_EVIDENCE');
  const range=root.XLSX.utils.decode_range(sheet['!ref']);if(range.e.r>15000||range.e.c>30)throw Error('EVIDENCE_TOO_LARGE');
  if(Object.keys(sheet).some(k=>sheet[k]?.f))throw Error('FORMULA_NOT_ALLOWED_IN_EVIDENCE');
  const data=root.XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',blankrows:false,raw:true});
  const headers=closing.headers[kind];if(!data.length||data[0].length!==headers.length||headers.some((k,i)=>String(data[0][i]).trim()!==k))throw Error('USE_EVIDENCE_TEMPLATE');
  return data.slice(1).map(r=>Object.fromEntries(headers.map((k,i)=>[k,r[i]??''])));
 }
 function downloadTemplate(kind,rows=[]){
  if(!root.XLSX)throw Error('EXCEL_LIBRARY_UNAVAILABLE');
  const ws=root.XLSX.utils.aoa_to_sheet([closing.headers[kind],...rows]),wb=root.XLSX.utils.book_new();
  ws['!cols']=closing.headers[kind].map(k=>({wch:Math.max(18,Math.min(52,k.length+3))}));
  root.XLSX.utils.book_append_sheet(wb,ws,'Evidence');root.XLSX.writeFile(wb,'Fekra_'+kind+'_evidence_template.xlsx');
 }
 async function getClosing(kind,selection,file,valid){
  await requireClosing(kind);
  const review={period:selection,covered:[],missing:[],testOnly:false,reviewOnly:true,versions:{},revision:''};
  if(kind==='settlement'){
   const evidence=await evidenceFile(file,kind);
   const rows=closing.settlement(selection,evidence,lmPayTax,currentLang);
   // The operational year includes a separate comparison against verifiable archived
   // accruals. Never turn a missing actual-payment document into a zero tax figure.
   if(selection==='2026')return {...review,testOnly:true,rows,revision:'TEST — EXTERNAL_EVIDENCE — LAW 7/2024'};
   const archives=[];for(let i=1;i<=12;i++){if(!valid())throw Error('REPORT_CHANGED');const m=selection+'-'+String(i).padStart(2,'0'),meta=await lmPayArchiveMetadata(m);if(!meta||meta.testOnly)continue;const a=await readArchive(m);if(a.testOnly)throw Error('ARCHIVE_CHANGED');archives.push(a);}
   const archived=annual(selection,archives);
   return {...review,rows:closing.compareSettlement(rows,archived.rows,currentLang),covered:archived.covered,missing:archived.missing,versions:Object.fromEntries(archives.map(a=>[a.month,[a.revision,a.sourceVersion,a.draftVersion]])),revision:'EXTERNAL_EVIDENCE — LAW 7/2024 (REVIEW)'};
  }
  if(!monthOK(selection))throw Error('INVALID_PERIOD');
  if(kind==='dept'||kind==='bank'){
   const a=await readArchive(selection),evidence=kind==='dept'?await evidenceFile(file,kind):[];
   const rows=kind==='dept'?closing.department(a,evidence,t('غير موثق','Unmapped')):closing.bank(a);
   return {...review,...a,rows,covered:[a.month],versions:{[a.month]:[a.revision,a.sourceVersion,a.draftVersion]},templateRows:kind==='dept'?a.rows.map(r=>[a.month,a.revision,r.code,'','']):[]};
  }
  if(payKinds[kind]){
   const get=async()=>payKinds[kind]==='grant'?await lmGrantReadMonth(selection):[await lmIPRead(payKinds[kind],selection)];
   const records=await get(),project=()=>closing.payment(records,{stage:lmIPStage}),result=project(),snapshot=JSON.stringify(records);
   return {...review,...result,revision:'INDEPENDENT_LEDGER',revalidate:async()=>{await requireClosing(kind,'export');if(JSON.stringify(await get())!==snapshot)throw Error('PAYMENT_LEDGER_CHANGED');}};
  }
  if(kind==='termination'){
   const get=async()=>{await requireClosing(kind);const snap=await db.ref('employees_v2').once('value');await requireClosing(kind);return closing.departures(snap.val(),selection,{name:(e,c)=>String(getEmployeeName(e)||c),reason:r=>LM23_REASONS[r]?.[currentLang==='ar'?0:1]||r,review:t('تحتاج مراجعة — لا إثبات صرف','Review required — no payment proof'),test:t('تقديري فقط','Estimate only'),legacy:t('لا يوجد مرجع حركة','No event reference')});};
   const base=await get(),snapshot=JSON.stringify(base),evidence=await evidenceFile(file,kind),rows=closing.terminationEvidence(base,selection,evidence,currentLang);
   return {...review,rows,testOnly:selection.startsWith('2026-')||base.some(r=>r.reviewState.startsWith('TEST ONLY')),revision:'SERVICE_HISTORY',templateRows:base.filter(r=>r.revision!=='legacy').map(r=>[selection,r.code,r.endDate,r.reference,'','','','']),revalidate:async()=>{await requireClosing(kind,'export');if(JSON.stringify(await get())!==snapshot)throw Error('SERVICE_HISTORY_CHANGED');}};
  }
  throw Error('UNKNOWN_REPORT');
 }
 function mount(card,preferred){
  if(!card||!allowed())return;
  card.querySelector('p.opacity-70')?.remove();
  lmUnifiedTabsStyle();
  const container=E('section','space-y-3'),bar=E('div','lm-ut-existing'),filters=E('div','lm-dir-filters'),period=E('input','hr-feature-input'),search=E('input','hr-feature-input'),status=E('p','text-sm text-slate-300'),meta=E('p','text-sm text-sky-300'),summary=E('div','lm-dir-kpis'),table=E('div','overflow-x-auto'),pager=E('div','flex flex-wrap items-center gap-2'),actions=E('div','flex flex-wrap gap-2');
  const uid=portalAuth.currentUser?.uid;let kind='tax',seq=0,report=null,page=0,working=false,slipBusy=false;const slipCodes=new Set();
  const current=()=>card.isConnected&&hrActivePage==='reports'&&portalAuth.currentUser?.uid===uid&&allowed();
  const button=(text,fn,primary=false)=>{const b=E('button',primary?'portal-action-btn':'portal-ghost-btn',text);b.type='button';b.onclick=fn;return b;};
  const pLabel=E('label',''),qLabel=E('label','',t('بحث بالكود أو الاسم','Search employee code or name'));qLabel.append(search);search.type='search';
  period.type='month';period.value=monthOK(preferred)?preferred:(lmActiveCycleMonth()||lmPayCurrentMonth());
  const loadButton=button(t('عرض التقرير','View report'),()=>void load(),true);
  const printing=button(t('طباعة النتائج','Print results'),()=>void output(true)),exporting=button('CSV',()=>void output(false));
  const canExport=()=>portalIsAdmin()||lmPayrollCycleAccess(lmPortalNavigationAccess,'export')&&(!payKinds[kind]||lmIPAllowed(lmPortalNavigationAccess,payKinds[kind],'export'));
  const fileLabel=E('label','',t('ملف المستندات (Excel/CSV)','Evidence file (Excel/CSV)')),file=E('input','hr-feature-input');file.type='file';file.accept='.xlsx,.csv';fileLabel.append(file);fileLabel.hidden=true;
  const blankTemplate=button(t('نموذج المستندات Excel','Excel evidence template'),()=>{try{if(closing?.headers[kind])downloadTemplate(kind);}catch(e){status.textContent=e.message;}});blankTemplate.hidden=true;
  const excel=button(t('تصدير Excel','Export Excel'),()=>void output(false,false,true));
  const deptTemplate=button(t('نموذج إدارات الكشف Excel','Department mapping template Excel'),()=>void output(false,true));deptTemplate.hidden=true;
  const slipTools=E('div','flex flex-wrap items-center gap-2'),slipCount=E('span','text-sm text-sky-200'),pageSelect=button(t('تحديد هذه الصفحة','Select this page'),()=>togglePage()),clearSlips=button(t('إلغاء التحديد','Clear selection'),()=>{slipCodes.clear();draw();}),slipPrint=button(t('معاينة وطباعة المحدد','Preview and print selected'),()=>void output(true),true);
  slipTools.append(slipCount,pageSelect,clearSlips,slipPrint);slipTools.hidden=true;slipPrint.disabled=true;slipCount.setAttribute('aria-live','polite');
  const noData=()=>{report=null;slipCodes.clear();slipTools.hidden=true;slipPrint.disabled=true;summary.replaceChildren();table.replaceChildren();pager.replaceChildren();actions.hidden=true;meta.textContent='';};
  const invalidate=()=>{seq++;working=false;noData();status.textContent=t(...(notes[kind]||['','']));loadButton.disabled=false;};
  const labelPeriod=()=>{const old=period.value;period.type=['annual','settlement'].includes(kind)?'number':'month';if(['annual','settlement'].includes(kind)){period.min='1900';period.max='2199';period.step='1';period.value=monthOK(old)?old.slice(0,4):String(old||lmPayCurrentMonth()).slice(0,4);}else{period.removeAttribute('min');period.removeAttribute('max');period.removeAttribute('step');period.value=monthOK(old)?old:/^\d{4}$/.test(old)?old+'-12':lmPayCurrentMonth();}pLabel.replaceChildren(document.createTextNode(['annual','settlement'].includes(kind)?t('السنة','Year'):t('دورة المرتبات','Payroll cycle')),period);};
  const selectedRows=()=>report?filter(report.rows,search.value):[];
  const chosenSlips=()=>report?.rows.filter(r=>slipCodes.has(String(r.code)))||[];
  const visibleRows=()=>selectedRows().slice(page*25,(page+1)*25);
  const selectionKey=()=>JSON.stringify([...slipCodes].sort());
  function togglePage(){if(!report||kind!=='slips'||!canExport()||!current())return;const rows=visibleRows();if(!rows.length)return;const all=rows.every(r=>slipCodes.has(String(r.code)));for(const r of rows){const c=String(r.code);if(all)slipCodes.delete(c);else slipCodes.add(c);}draw();}
  function slipCheckbox(r){const box=E('input','accent-sky-400');box.type='checkbox';const c=String(r.code);box.checked=slipCodes.has(c);box.setAttribute('aria-label',t('تحديد قسيمة الموظف ','Select pay slip for ')+c+' — '+r.name);box.onchange=()=>{if(!current()||kind!=='slips'||!report||!canExport())return;if(box.checked)slipCodes.add(c);else slipCodes.delete(c);updateSlipTools();};return box;}
  function updateSlipTools(){
   const enabled=kind==='slips'&&!!report&&canExport()&&!report.errors?.length;
   slipTools.hidden=!enabled;printing.hidden=kind==='slips';
   if(!enabled){slipPrint.disabled=true;return;}
   const count=chosenSlips().length,rows=visibleRows(),within=selectedRows().filter(r=>slipCodes.has(String(r.code))).length;
   slipCount.textContent=t('الموظفون المحددون: ','Selected employees: ')+count+(count>within?' · '+t('خارج نتائج البحث الحالية: ','Outside current search: ')+(count-within):'');
   slipPrint.textContent=t('معاينة وطباعة المحدد','Preview and print selected')+' ('+count+')';slipPrint.disabled=!count||slipBusy;
   pageSelect.disabled=!rows.length||slipBusy;pageSelect.textContent=rows.length&&rows.every(r=>slipCodes.has(String(r.code)))?t('إلغاء تحديد هذه الصفحة','Deselect this page'):t('تحديد هذه الصفحة','Select this page');
   clearSlips.disabled=!count||slipBusy;
  }
  function draw(){
   if(!current()){noData();return;}if(!report)return;const rows=selectedRows(),spec=specs[kind],pages=Math.max(1,Math.ceil(rows.length/25));page=Math.min(Math.max(0,page),pages-1);
   const lang=currentLang==='ar'?'ar':'en';
   lmDirectorKPIs(summary,spec.totals.map(k=>[labels(k,lang),lmPayMoney(sum(rows.filter(r=>Number.isFinite(r[k])),k))]));
   const selectable=kind==='slips'&&canExport()&&!report.errors?.length;
   lmDirectorTable(table,[...(selectable?[t('تحديد','Select')]:[]),...spec.columns.map(k=>labels(k,lang))],visibleRows().map(r=>[...(selectable?[slipCheckbox(r)]:[]),...spec.columns.map(k=>display(r,k,lang))]));
   pager.replaceChildren(button(t('السابق','Previous'),()=>{page--;draw();}),E('span','text-sm',String(page+1)+' / '+pages+' · '+rows.length),button(t('التالي','Next'),()=>{page++;draw();}));
   actions.hidden=!canExport()||!rows.length||!!report.errors?.length;for(const b of [printing,exporting,excel,deptTemplate]){b.disabled=!canExport()||!!report.errors?.length;b.title=!canExport()?t('لا تملك صلاحية تصدير التقارير','Report export permission required'):report.errors?.length?t('راجع السجلات غير المتاحة قبل التصدير','Resolve unavailable records before exporting'):'';}deptTemplate.hidden=!['dept','termination'].includes(kind)||!report.templateRows?.length;deptTemplate.textContent=kind==='termination'?t('نموذج مطابقة التسويات Excel','Settlement evidence template Excel'):t('نموذج إدارات الكشف Excel','Department mapping template Excel');printing.textContent=t('طباعة النتائج','Print results');exporting.textContent=kind==='slips'?t('CSV — نتائج البحث','CSV — search results'):'CSV';excel.textContent=kind==='slips'?t('Excel — نتائج البحث','Excel — search results'):t('تصدير Excel','Export Excel');updateSlipTools();
  }
  async function load(){
   const n=++seq,choice=kind,selection=period.value;working=true;noData();loadButton.disabled=true;status.textContent=t('جاري التحقق من النسخ المؤرشفة...','Verifying archived revisions...');
   const valid=()=>current()&&seq===n&&kind===choice&&period.value===selection;
   try{
    await requireReport();
    let out;
    if(closing?.specs[choice]){if(!closingAllowed(choice))throw Error('ACCESS_DENIED');out=await getClosing(choice,selection,file.files?.[0],valid);}
    else if(choice==='annual'||choice==='compare'){
     if(choice==='annual'&&!/^\d{4}$/.test(selection)||choice==='compare'&&!monthOK(selection))throw Error('INVALID_PERIOD');
     const months=choice==='annual'?Array.from({length:12},(_,i)=>selection+'-'+String(i+1).padStart(2,'0')):[previous(selection),selection],archives=[],missing=[];
     // Missing/test-only months are explicit. Integrity or permission failures
     // are not converted into zero amounts or silently ignored.
     for(const month of months){
      if(!valid())return;
      const m=await lmPayArchiveMetadata(month);
      if(!m||m.testOnly){missing.push(month);continue;}
      const a=await readArchive(month);if(a.testOnly)throw Error('ARCHIVE_CHANGED');archives.push(a);
     }
     out=choice==='annual'?{...annual(selection,archives),period:selection,revision:archives.map(a=>a.month+':'+a.revision).join(' / '),testOnly:false}:{rows:compare(archives),covered:archives.map(a=>a.month),missing,period:selection,testOnly:false};
     out.versions=Object.fromEntries(archives.map(a=>[a.month,[a.revision,a.sourceVersion,a.draftVersion]]));
    }else{
     if(!monthOK(selection))throw Error('INVALID_PERIOD');
     const a=await readArchive(selection);
     out={...a,rows:choice==='deferred'?a.rows.filter(r=>r.deferredOvertime>0||r.deferredGrant>0):a.rows,covered:[a.month],missing:[],period:a.month,versions:{[a.month]:[a.revision,a.sourceVersion,a.draftVersion]}};
    }
    if(closing?.specs[choice])await requireClosing(choice);
    if(await requireReport()!==uid||!valid())return;report=out;page=0;
    meta.textContent=(report.testOnly?t('اختبار فقط — غير صالح للصرف','TEST ONLY — NOT PAYABLE')+' · ':'')+t('الدورات المتحقق منها: ','Verified cycles: ')+(out.covered.join(' / ')||'—')+(out.missing.length?' · '+t('دورات غير متاحة أو اختبار: ','Unavailable or test cycles: ')+out.missing.join(' / '):'');
    if(out.revision)meta.textContent+=' · '+t('النسخة: ','Revision: ')+out.revision;
    status.textContent=t(...(notes[choice]||['','']))+(out.errors?.length?' · '+t('سجلات غير متاحة أو تحتاج مراجعة: ','Unavailable/review records: ')+out.errors.join(' | '):'');draw();
   }catch(e){if(valid()){noData();status.textContent=t('تعذر إعداد التقرير: ','Unable to prepare report: ')+(e.code||e.message);}}
   finally{if(valid()){working=false;loadButton.disabled=false;}}
  }
  async function output(print,template=false,xlsx=false){
   if(working||!report||report.errors?.length||!canExport()||!current())return;const n=seq,choice=kind,selected=report,query=search.value,slipOutput=print&&choice==='slips',key=selectionKey(),rows=slipOutput?chosenSlips():selectedRows();
   const exportReport=portalIsAdmin()?{...selected,reviewOnly:true}:selected;
   if(!rows.length||slipOutput&&slipBusy)return;
   const valid=()=>current()&&canExport()&&seq===n&&kind===choice&&report===selected&&(slipOutput?key===selectionKey():search.value===query);
   const win=print&&!slipOutput?window.open('','_blank'):null;if(print&&!slipOutput&&!win){status.textContent=t('اسمح بفتح نافذة الطباعة','Allow the print popup');return;}
   if(slipOutput){slipBusy=true;updateSlipTools();}
   try{
    if(await requireReport('export')!==uid||!valid())throw Error('ACCESS_DENIED_OR_REPORT_CHANGED');
    if(closing?.specs[choice])await requireClosing(choice,'export');
    // Recheck archive metadata before releasing a printable/downloadable copy.
    for(const m of selected.covered){const live=await lmPayArchiveMetadata(m);if(!live||live.testOnly!==selected.testOnly||JSON.stringify(selected.versions[m])!==JSON.stringify([live.batch,live.sourceVersion,live.draftVersion]))throw Error('ARCHIVE_CHANGED');}
    if(selected.revalidate)await selected.revalidate();
    if(await requireReport('export')!==uid||!valid())throw Error('ACCESS_DENIED_OR_REPORT_CHANGED');
    if(template){if(!['dept','termination'].includes(choice))throw Error('INVALID_TEMPLATE');downloadTemplate(choice,selected.templateRows);}
    else if(slipOutput)previewSlips(exportReport,rows,valid,status);
    else if(print)printDocument(win,choice,exportReport,rows);
    else if(xlsx){
     if(!root.XLSX)throw Error('EXCEL_LIBRARY_UNAVAILABLE');
     const lang=currentLang==='ar'?'ar':'en',ks=specs[choice].columns,mark=exportReport.testOnly?'TEST ONLY — NOT PAYABLE':exportReport.reviewOnly?'REVIEW ONLY — NOT A RETURN OR PAYMENT ORDER':'ARCHIVED — NOT PROOF OF PAYMENT';
     const ws=root.XLSX.utils.aoa_to_sheet([[...ks.map(k=>labels(k,lang)),labels('revision',lang),labels('state',lang),labels('coverage',lang),labels('missing',lang)],...rows.map(r=>[...ks.map(k=>typeof r[k]==='number'?r[k]:typeof r[k]==='boolean'?display(r,k,lang):String(r[k]??'')),String(r.revision||selected.revision||''),mark,selected.covered.join(' / '),selected.missing.join(' / ')])]);
     ws['!cols']=[...ks.map(k=>({wch:k==='name'?32:24})),{wch:35},{wch:40},{wch:35},{wch:35}];
     const wb=root.XLSX.utils.book_new();root.XLSX.utils.book_append_sheet(wb,ws,'Review');root.XLSX.utils.book_append_sheet(wb,root.XLSX.utils.aoa_to_sheet([[mark],[t(...(notes[choice]||['','']))]]),'Instructions');
     root.XLSX.writeFile(wb,(selected.testOnly?'TEST_':'')+'payroll_'+choice+'_'+selected.period+'.xlsx');
    }
    else{const blob=new Blob([csv(choice,exportReport,rows,currentLang)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(selected.testOnly?'TEST_':'')+'payroll_'+choice+'_'+selected.period+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
   }catch(e){if(win)win.close();if(current())status.textContent=t('تعذر التصدير: ','Export failed: ')+(e.code||e.message);}
   finally{if(slipOutput){slipBusy=false;if(current())updateSlipTools();}}
  }
  bar.setAttribute('role','tablist');bar.style.flexWrap='wrap';bar.style.overflowX='visible';bar.style.gap='8px';
  function tabs(){bar.replaceChildren();for(const [key,v] of Object.entries(specs)){if(!closingAllowed(key))continue;const b=button(t(v.ar,v.en),()=>{if(kind===key)return;kind=key;file.value='';fileLabel.hidden=!closing?.headers[key];blankTemplate.hidden=fileLabel.hidden;labelPeriod();invalidate();tabs();});b.className='lm-ut-button';b.style.whiteSpace='normal';b.style.flex='1 1 145px';b.style.minWidth='0';b.style.textAlign='center';b.style.padding='10px 12px';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(key===kind));bar.append(b);}}
  labelPeriod();tabs();filters.append(pLabel,qLabel,loadButton,fileLabel,blankTemplate,slipTools);actions.append(printing,exporting,excel,deptTemplate);actions.hidden=true;
  container.append(bar,filters,status,meta,summary,table,pager,actions);
  period.onchange=()=>{file.value='';invalidate();};file.onchange=invalidate;search.oninput=()=>{page=0;draw();};status.textContent=t(...notes[kind]);card.append(container);
 }
 const openReports=lmPayWorkspaceOpenReports;
 lmPayWorkspaceOpenReports=function(s){if(lmPayWorkspaceCurrent(s)&&lmPayWorkspaceReportsAllowed(lmPortalNavigationAccess,s.admin)&&s.active==='archive'&&monthOK(s.archiveMonth)){lmPayrollReportContext={uid:s.uid,month:s.archiveMonth};showHRPage('reports');return;}return openReports(s);};
 function reportCenterNavigation(){
  const host=document.getElementById?.('hr-reports-view');if(!host)return;
  if(!document.getElementById('lm-report-navigation-style')){
   const sheet=document.createElement('style');sheet.id='lm-report-navigation-style';sheet.textContent='#hr-reports-view > .lm-ut-shell > .lm-ut-bar{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));overflow-x:visible;gap:8px}#hr-reports-view > .lm-ut-shell > .lm-ut-bar > .lm-ut-button{white-space:normal;min-width:0;text-align:center;padding:10px 12px}@media(max-width:700px){#hr-reports-view > .lm-ut-shell > .lm-ut-bar{grid-template-columns:repeat(2,minmax(0,1fr))}}';document.head.append(sheet);
  }
  // The existing audit register remains its own report category and uses the same admin-only handler.
  const audit=host.querySelector('[data-lm-report-group="4"]');
  if(audit&&portalIsAdmin()){const title=audit.querySelector('h2,h3'),open=audit.querySelector('button[onclick*="lmAuditOpen"]');if(title)title.textContent=t('سجل الرقابة الإدارية','Administrative audit register');if(open)open.textContent=t('فتح سجل الرقابة الإدارية','Open administrative audit register');}
 }
 const prior=lmReportsCenter;
 lmReportsCenter=function(){const ctx=lmPayrollReportContext,uid=portalAuth.currentUser?.uid;prior();reportCenterNavigation();const card=document.querySelector('#hr-reports-view [data-lm-report-group="2"]');if(card){if(allowed())mount(card,ctx?.uid===uid?ctx.month:null);else {const p=card.querySelector('p.opacity-70');if(p)p.textContent=t('يلزم صلاحية تقارير ومرتبات ونطاق مرتبات الشركة لعرض هذه التقارير.','Reports and company-wide payroll access are required.');}}};
})(typeof globalThis!=='undefined'?globalThis:this);
