/* Fekra: read-only closing reports from system records.
 * No payment, posting, employee mutation, tax submission or historical backfill. */
(function(root){
'use strict';
const R=n=>Math.round((n+Number.EPSILON)*100)/100;
const money=(v,k)=>{if(v===''||v==null||typeof v==='boolean'||!/^\d+(?:\.\d{1,2})?$/.test(String(v).trim()))throw Error('INVALID_AMOUNT: '+k);const n=Number(v);if(!Number.isFinite(n)||n<0||n>1e9)throw Error('INVALID_AMOUNT: '+k);return R(n);};
const str=(v,k,max=200)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f]/.test(v))throw Error('MISSING_OR_INVALID: '+k);return v.trim();};
const code=v=>{const s=String(v??'').trim();if(!/^\d{1,20}$/.test(s)||typeof v==='number'&&!Number.isSafeInteger(v))throw Error('INVALID_EMPLOYEE_CODE');return s;};
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const dict=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(m.has(k))throw Error('DUPLICATE_EVIDENCE: '+k);m.set(k,r);}return m;};
const total=(rows,k)=>rows.reduce((n,r)=>n+Math.round(r[k]*100),0)/100;
const headers={
 dept:['month','revision','code','department','reference'],
 termination:['month','code','end_date','event_reference','approved_net','paid_amount','approval_reference','payment_reference'],
 settlement:['year','code','name','actual_earnings_excluding_company_tax_benefit','company_tax_benefit','employee_insurance','other_legal_exemptions_before_personal','employee_tax_withheld','company_tax_withheld','case_type','reference'],
};
const fields={
 archivedEarnings:['استحقاقات الدورات المؤرشفة (للمطابقة)','Archived earnings (comparison)'],archivedTax:['ضريبة الدورات المؤرشفة (للمطابقة)','Archived tax (comparison)'],archivedCycles:['دورات مؤرشفة للموظف','Employee archived cycles'],
 documentedNet:['صافي التسوية وفق المستند الخارجي','Externally documented settlement net'],documentedPaid:['المنصرف وفق المستند الخارجي','Externally documented payment'],documentedRemaining:['الباقي وفق المستند الخارجي','Externally documented balance'],approvalReference:['مرجع الاعتماد الخارجي','External approval reference'],externalPaymentReference:['مرجع الصرف الخارجي','External payment reference'],
 department:['الإدارة التاريخية','Historical department'],reference:['مصدر البيانات / المرجع','Data source / reference'],bank:['اسم البنك (يستكمل)','Bank (to complete)'],account:['رقم الحساب (يستكمل)','Account (to complete)'],
 amount:['مبلغ المستحق','Entitlement amount'],paidAmount:['مبلغ مسجل كمنصرف','Recorded disbursement'],stage:['حالة سجل الصرف','Payment ledger status'],paymentDate:['تاريخ تسجيل الصرف','Recorded payment date'],paymentReference:['مرجع الصرف','Payment reference'],title:['بيان المستحق','Entitlement description'],dueDate:['موعد الصرف المخطط','Scheduled payment date'],
 endDate:['تاريخ انتهاء الخدمة','Service end date'],reason:['سبب الانتهاء','Reason'],leaveDays:['رصيد الإجازات في اللقطة','Snapshot leave days'],estimatedLeave:['مقابل الإجازات التقديري','Estimated leave payout'],reviewState:['حالة المراجعة','Review status'],
 paidEarnings:['الإيراد الفعلي دون ميزة تحمل الضريبة','Actual earnings excluding tax benefit'],taxBenefit:['ميزة تحمل المنشأة للضريبة','Employer tax benefit'],actualInsurance:['حصة التأمينات الفعلية','Actual employee insurance'],otherExempt:['الاستقطاعات والإعفاءات القانونية الأخرى','Other lawful deductions/exemptions'],baseBeforePersonal:['الصافي قبل الإعفاء الشخصي','Net before personal allowance'],personal:['الإعفاء الشخصي','Personal allowance'],annualBase:['الوعاء السنوي بعد الإعفاء','Annual base after allowance'],actualWithheld:['الضريبة الفعلية المسجلة (عامل + شركة)','Actual recorded tax (employee + company)'],annualDue:['الضريبة السنوية التقديرية','Estimated annual tax'],difference:['فرق استرشادي عن ضريبة الكشوف','Indicative difference from archived tax'],caseType:['نوع الحالة الضريبية','Tax case'],
};
const specs={
 dept:{ar:'تكلفة الأجور حسب الإدارات',en:'Payroll cost by department',columns:['department','count','gross','earning','employerInsurance','companyTax','cost','reference'],totals:['gross','earning','employerInsurance','companyTax','cost']},
 bank:{ar:'تجهيز كشف التحويل البنكي',en:'Bank transfer preparation',columns:['code','name','net','bank','account'],totals:['net']},
 payOT:{ar:'صرف الإضافي المؤجل',en:'Deferred overtime disbursement',columns:['code','name','amount','paidAmount','stage','paymentDate','paymentReference'],totals:['amount']},
 payMilk:{ar:'صرف حافز اللبن',en:'Milk incentive disbursement',columns:['code','name','amount','paidAmount','stage','paymentDate','paymentReference'],totals:['amount']},
 payGrant:{ar:'صرف المنح المستقلة',en:'Independent grant disbursement',columns:['code','name','title','dueDate','amount','paidAmount','stage','paymentDate','paymentReference'],totals:['amount']},
 termination:{ar:'تسويات المنهى خدمتهم',en:'End-of-service settlement register',columns:['code','name','endDate','reason','leaveDays','estimatedLeave','reviewState','reference'],totals:[]},
 settlement:{ar:'التسوية الضريبية السنوية',en:'Annual tax settlement review',columns:['code','name','archivedCycles','archivedEarnings','excluded','insuranceEmployee','taxableMonth','employeeTax','companyTax','archivedTax','personal','annualBase','annualDue','difference','reviewState','reference'],totals:['archivedEarnings','archivedTax']},
};
const notes={
 dept:['تجميع آلي من الكشف المؤرشف والإدارة المثبتة وقت اعتماد المؤثرات. الإدارة غير المثبتة تظهر مستقلة؛ لا تستخدم الإدارة الحالية بدل التاريخية.','Automatic grouping by frozen cycle department. Unmapped historical records are separate; current departments are never substituted.'],
 bank:['كشف تجهيز عام فقط. استكمل الحسابات في ملف البنك المعتمد؛ لم يُعتمد تنسيق أي بنك ولم يتم إجراء تحويل.','General preparation only. Complete accounts in the bank-approved format; no bank format or transfer is authorized.'],
 payOT:['حالة من سجل الصرف المستقل. الاعتماد ليس صرفًا؛ مرجع الصرف والتاريخ من الحركة المسجلة، وليس تأكيد البنك.','Independent ledger status. Approval is not payment; reference and date reflect the recorded event, not bank confirmation.'],
 payMilk:['حافز اللبن مستقل عن كشف المرتبات. حالة الصرف من سجل الحافز فقط.','Milk incentive is outside payroll; disbursement status is from its own ledger.'],
 payGrant:['منح مستقلة الصرف مثبتة بمصدرها. تأكد من تاريخ ومرجع الصرف؛ لا تجمعها ثانية مع كشف المرتبات.','Separately paid grants tied to their source. Verify date/reference; do not add again to payroll.'],
 termination:['من سجل إنهاء الخدمة واللقطة المحفوظة وقت الخروج؛ المبالغ تقديرية وليست تسوية مالية نهائية أو دليل صرف. لا يوجد صرف نهائي مثبت في هذا السجل. الشهر هنا تاريخ انتهاء الخدمة الميلادي.','From recorded service-end events and snapshots; estimates are neither final financial settlements nor payment evidence. Final payment is not recorded in this register. Month is calendar departure month.'],
 settlement:['تجميع آلي من الكشوف المؤرشفة وليس الإيراد الفعلي المنصرف. الفرق استرشادي وفق محرك الضريبة المثبت للحالات العادية المتاحة في 12 دورة؛ لا يشمل إيرادات خارج الكشف أو فروق توقيت الصرف. 2026 اختبار و2027 مراجعة التشريع والنموذج الساري قبل أي اعتماد. لا إقرار أو ترحيل تلقائي.','Automatic archived-register review, not actual paid income. Indicative difference using the frozen tax engine for ordinary cases with all 12 cycles; excludes off-register income and payment timing differences. 2026 testing; verify 2027 law and official form before approval. No filing/posting.'],
};
function department(a,evidence=[],unknown='غير موثق / Unmapped'){
 const m=dict(evidence,r=>code(r.code)),by=new Map(),known=new Set(a.rows.map(r=>r.code));
 for(const [c,r] of m){if(!known.has(c)||String(r.month)!==a.month||String(r.revision)!==a.revision)throw Error('DEPARTMENT_EVIDENCE_WRONG_REVISION: '+c);str(r.department,'department');str(r.reference,'reference');}
 for(const row of a.rows){const v=m.get(row.code),dep=v?str(v.department,'department'):unknown,key=v?'known:'+dep:'missing';let g=by.get(key);if(!g){g={department:dep,count:0,references:new Set(),revision:a.revision,gross:0,earning:0,employerInsurance:0,companyTax:0,cost:0};by.set(key,g);}g.count++;if(v)g.references.add(v.reference);for(const k of ['gross','earning','employerInsurance','companyTax','cost'])g[k]+=Math.round(row[k]*100);}
 return [...by.values()].map(g=>{const {references,...x}=g;for(const k of ['gross','earning','employerInsurance','companyTax','cost'])x[k]/=100;x.reference=[...references].join(' / ')||'—';return x;});
}
// Only the frozen payroll source is evidence of historical department membership.
function autoDepartment(a,lang='ar'){
 const ar=lang==='ar',evidence=a.rows.filter(r=>typeof r.departmentAtFreeze==='string'&&r.departmentAtFreeze.trim()).map(r=>({month:a.month,revision:a.revision,code:r.code,department:r.departmentAtFreeze,reference:ar?'مصدر الدورة المثبت':'Frozen cycle source'}));
 return department(a,evidence,ar?'الإدارة التاريخية غير مثبتة':'Historical department not frozen');
}
// Annual archive review, not a cash-basis return. Never mix test and non-test sources.
function autoSettlement(year,archives,taxFn,lang='ar'){
 if(!['2026','2027'].includes(String(year)))throw Error('SUPPORTED_YEARS_2026_2027');
 const ar=lang==='ar',expected=Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0')),covered=new Set(),employees=new Map();
 const keys=['earning','excluded','insuranceEmployee','taxableMonth','employeeTax','companyTax','tax'];
 for(const a of archives){
  if(!expected.includes(a.month)||a.testOnly&&year!=='2026'||!Array.isArray(a.rows)||!a.rows.length||covered.has(a.month))throw Error('INVALID_ANNUAL_ARCHIVE');
  covered.add(a.month);
  for(const r of a.rows){
   if(r.month!==a.month||!!r.testOnly!==!!a.testOnly)throw Error('UNVERIFIED_ANNUAL_ROW');
   const key=code(r.code)+'|'+(a.testOnly?'test':'archive');let x=employees.get(key);
   if(!x){x={code:r.code,name:r.name,months:[],testOnly:!!a.testOnly,ordinary:true};for(const k of keys)x[k]=0;employees.set(key,x);}
   if(x.months.includes(a.month))throw Error('DUPLICATE_EMPLOYEE_CYCLE');
   x.months.push(a.month);x.name=r.name;
   x.ordinary&&=r.secondary===false&&r.taxVersion===2&&r.deferredOvertime===0&&r.deferredGrant===0&&r.companyTax===0;
   for(const k of keys){if(!Number.isFinite(r[k])||r[k]<0)throw Error('INVALID_ANNUAL_AMOUNT');x[k]+=Math.round(r[k]*100);}
  }
 }
 const rows=[...employees.values()].map(x=>{
  const v=Object.fromEntries(keys.map(k=>[k,x[k]/100])),complete=x.months.length===12&&x.ordinary,personal=complete?20000:null,annualBase=complete?Math.floor(Math.max(0,v.taxableMonth-personal)/10)*10:null,annualDue=complete?R(taxFn(annualBase,2)):null;
  if(complete&&(!Number.isFinite(annualDue)||annualDue<0))throw Error('INVALID_ANNUAL_TAX');
  const reviewState=complete?(ar?'فرق استرشادي من الكشف، لا إثبات صرف':'Archive estimate only, no payment proof'):x.months.length!==12?(ar?'دورات غير مكتملة — لا فرق نهائي':'Incomplete cycles — no final difference'):(ar?'حالة خاصة — تحتاج مراجعة':'Special case — review required');
  return {code:x.code,name:x.name,archivedCycles:x.months.sort().join(' / '),archivedEarnings:v.earning,archivedTax:v.tax,insuranceEmployee:v.insuranceEmployee,excluded:v.excluded,taxableMonth:v.taxableMonth,employeeTax:v.employeeTax,companyTax:v.companyTax,personal,annualBase,annualDue,difference:complete?R(annualDue-v.tax):null,reviewState,reference:x.testOnly?(ar?'مصدر اختبار':'Test source'):(ar?'مصدر مؤرشف':'Archived source'),revision:x.months.join(' / ')};
 });
 return {rows:rows.sort((a,b)=>a.code.localeCompare(b.code,undefined,{numeric:true})),covered:expected.filter(m=>covered.has(m)),missing:expected.filter(m=>!covered.has(m))};
}
function bank(a){return a.rows.filter(r=>r.net>0).map(r=>({code:r.code,name:r.name,net:r.net,bank:'',account:'',revision:a.revision}));}
function payment(records,opts={}){
 const rows=[],errors=[],stages=new Set(['READY','SUBMITTED','FINANCE_APPROVED','FINAL_APPROVED','PAID','RETURNED']);
 let testOnly=false;
 for(const r of records){
  testOnly ||= r.testOnly===true;
  if(r.error){errors.push((r.title||r.month)+': '+r.error);continue;}
  if(!stages.has(r.stage)||!r.batch||!Array.isArray(r.rows)){errors.push('INVALID_PAYMENT_RECORD');continue;}
  const h=r.head;
  if(r.stage!=='READY'&&(!h||h.stage!==r.stage||h.batch!==r.batch||h.sourceAt!==r.sourceAt||!Number.isInteger(h.seq)||['seq','stage','batch','sourceAt','at','note','actorUid','group','submitter'].some(k=>h[k]!==r.events?.[h.seq]?.[k]))){errors.push((r.title||r.month)+': PAYMENT_HISTORY_MISMATCH');continue;}
  const paid=r.stage==='PAID';
  if(paid&&(!Number.isFinite(h.at)||!String(h.note||'').trim())){errors.push((r.title||r.month)+': MISSING_PAYMENT_EVIDENCE');continue;}
  const seen=new Set();
  for(const x of r.rows){const c=code(x.code);if(seen.has(c))throw Error('DUPLICATE_PAYMENT_EMPLOYEE');seen.add(c);const a=money(x.amount,'amount');
   rows.push({code:c,name:String(x.name||c),title:r.title||'',dueDate:r.dueDate||'',amount:a,paidAmount:paid?a:0,stage:(r.testOnly?'TEST ONLY — ':'')+(opts.stage?opts.stage(r.stage):r.stage),paymentDate:paid?new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(h.at):'',paymentReference:paid?String(h.note):'',revision:r.batch});
  }
 }
 return {rows,errors,testOnly};
}
function departures(records,month,opts={}){
 const rows=[];
 for(const [c,e] of Object.entries(records||{})){
  if(!/^\d+$/.test(c)||!e)continue;
  const history=Object.entries(e.hr_service_history||{}).filter(([,h])=>h?.action==='END_SERVICE_ARCHIVE'&&h.next?.status==='ended'&&date(h.next.endDate)&&h.next.endDate.slice(0,7)===month);
  // Legacy current lifecycle without a dated audit event is visible, not called verified.
  if(!history.length&&e.hr_service_lifecycle?.status==='ended'&&date(e.hr_service_lifecycle.endDate)&&e.hr_service_lifecycle.endDate.slice(0,7)===month)history.push(['legacy',{next:e.hr_service_lifecycle,leaveSettlementSnapshot:e.hr_leave_end_service_snapshot}]);
  for(const [id,h] of history){const d=h.next.endDate,s=h.leaveSettlementSnapshot,match=s?.endDate===d;
   const val=k=>match&&s[k]!=null&&Number.isFinite(Number(s[k]))&&Number(s[k])>=0?Number(s[k]):null;
   const label=s?.simulationOnly?'TEST ONLY — '+(opts.test||'Estimated only'):opts.review||'Review required';
   rows.push({code:c,name:opts.name?opts.name(e,c):c,endDate:d,reason:opts.reason?opts.reason(h.next.reason):h.next.reason||'—',leaveDays:val('remainingDays'),estimatedLeave:val('estimatedAmount'),reviewState:label,reference:id==='legacy'?opts.legacy||'No audit reference':id,revision:id});
  }
 }
 return rows.sort((a,b)=>a.endDate.localeCompare(b.endDate)||a.code.localeCompare(b.code,undefined,{numeric:true}));
}
function terminationEvidence(rows,month,evidence,lang='ar'){
 const ar=lang==='ar',key=r=>[code(r.code),str(r.end_date??r.endDate,'end date'),str(r.event_reference??r.reference,'event reference')].join('|'),known=dict(rows,key),items=dict(evidence,key);
 for(const [k,v] of items){if(String(v.month)!==month||!known.has(k)||known.get(k).revision==='legacy')throw Error('TERMINATION_EVIDENCE_MISMATCH: '+k);}
 return rows.map(row=>{
  const v=items.get(key(row));if(!v)return row;
  const net=money(v.approved_net,'approved net'),paid=money(v.paid_amount,'paid amount'),approvalReference=str(v.approval_reference,'approval reference');
  if(paid>net)throw Error('PAYMENT_EXCEEDS_SETTLEMENT: '+row.code);
  const externalPaymentReference=paid>0?str(v.payment_reference,'payment reference'):String(v.payment_reference||'');
  return {...row,documentedNet:net,documentedPaid:paid,documentedRemaining:R(net-paid),approvalReference,externalPaymentReference,reviewState:ar?'مستند خارجي للمراجعة — ليس اعتماد النظام':'External evidence for review — not system approval'};
 });
}
function settlement(year,evidence,taxFn,lang='ar'){
 if(!['2026','2027'].includes(String(year)))throw Error('SUPPORTED_YEARS_2026_2027');
 if(!evidence.length)throw Error('ACTUAL_PAYMENT_EVIDENCE_REQUIRED');
 const rows=[],seen=dict(evidence,r=>code(r.code)),ar=lang==='ar';
 for(const [c,r] of seen){
  if(String(r.year)!==String(year))throw Error('EVIDENCE_YEAR_MISMATCH: '+c);
  const paidEarnings=money(r.actual_earnings_excluding_company_tax_benefit,'actual earnings'),taxBenefit=money(r.company_tax_benefit,'tax benefit'),actualInsurance=money(r.employee_insurance,'employee insurance'),otherExempt=money(r.other_legal_exemptions_before_personal,'other exemptions'),employeeTax=money(r.employee_tax_withheld,'employee tax withheld'),companyTax=money(r.company_tax_withheld,'company tax withheld');
  const caseType=str(r.case_type,'case type',60);if(!['FULL_YEAR_PRIMARY','REVIEW_ONLY'].includes(caseType))throw Error('INVALID_CASE_TYPE: '+c);
  const reference=str(r.reference,'reference'),name=str(r.name,'name');const income=R(paidEarnings+taxBenefit),deduct=R(actualInsurance+otherExempt);
  if(deduct>income)throw Error('DEDUCTIONS_EXCEED_INCOME: '+c);
  const baseBeforePersonal=R(income-deduct),actualWithheld=R(employeeTax+companyTax),normal=caseType==='FULL_YEAR_PRIMARY';
  const personal=normal?20000:null,annualBase=normal?Math.floor(Math.max(0,baseBeforePersonal-personal)/10)*10:null,annualDue=normal?R(taxFn(annualBase,2)):null;
  if(normal&&(!Number.isFinite(annualDue)||annualDue<0))throw Error('INVALID_ANNUAL_TAX');
  rows.push({code:c,name,paidEarnings,taxBenefit,actualInsurance,otherExempt,baseBeforePersonal,personal,annualBase,employeeTax,companyTax,actualWithheld,annualDue,difference:normal?R(annualDue-actualWithheld):null,caseType,reviewState:normal?(ar?'تقديري — يلزم تحقق ضريبي':'Estimate — tax verification required'):(ar?'حالة خاصة — مراجعة يدوية':'Special case — manual review'),reference,revision:'EXTERNAL_EVIDENCE'});
 }
 return rows;
}
function compareSettlement(rows,archived,lang='ar'){
 const map=new Map(archived.map(r=>[r.code,r])),current=new Set(rows.map(r=>r.code)),extra=[];
 const result=rows.map(r=>{const a=map.get(r.code);return {...r,archivedCycles:a?.cycles??null,archivedEarnings:a?.earning??null,archivedTax:a?.tax??null};});
 for(const a of archived)if(!current.has(a.code))extra.push({code:a.code,name:a.name,archivedCycles:a.cycles,archivedEarnings:a.earning,archivedTax:a.tax,reviewState:lang==='ar'?'لا يوجد مستند صرف فعلي للسنة':'Missing actual annual evidence',reference:'—',revision:'ARCHIVE_COMPARISON_ONLY'});
 return [...result,...extra];
}
const api={headers,fields,specs,notes,department,autoDepartment,autoSettlement,bank,payment,departures,terminationEvidence,settlement,compareSettlement};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FekraPayrollClosing=api;
})(typeof globalThis!=='undefined'?globalThis:this);
