/* Company-wide, independently authorized HR review of deductions. No payroll
   calculation or personnel permission is granted by this module. */
(function(root){
'use strict';
const MODULE='hr-effects-review', STAGES=['staff','head','manager'], ACTIONS={staff:'submit',head:'approve',manager:'final_approve'};
const canonical=v=>v&&typeof v==='object'?JSON.stringify(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):JSON.stringify(v);
function nextStage(batch){return !batch||batch.returned?null:STAGES.find(s=>!batch[s])||null;}
function isFinal(batch){return !!batch&&!batch.returned&&STAGES.every(s=>typeof batch[s]?.uid==='string'&&batch[s].uid)&&new Set(STAGES.map(s=>batch[s].uid)).size===3;}
function eligible(batch,uid,stage,access,scope){
 return nextStage(batch)===stage&&!!uid&&access?.status==='Active'&&access.role==='staff'&&scope?.mode==='all'&&access.permissions?.disciplinary?.view===true&&access.permissions?.[MODULE]?.view===true&&access.permissions?.[MODULE]?.[ACTIONS[stage]]===true&&!STAGES.some(s=>batch[s]?.uid===uid||(batch[s]?.code!=null&&String(batch[s].code)===String(access.code)));
}
function snapshot(link,employees,inputFor,codeFor,nameFor){
 const records={};
 for(const e of employees){
  const code=String(codeFor(e)),input=inputFor(e);
  if(!/^\d+$/.test(code)||Object.hasOwn(records,code))throw Error('INVALID_EMPLOYEE_CODE');
  const parts=(link.disciplinary||[]).filter(x=>String(x.code)===code);
  const incidents=(link.attendanceIncidents||[]).filter(x=>String(x.code)===code);
  const pending=Object.values(link.disciplinarySource?.[code]||{}).some(x=>x?.status==='Pending'&&x.date>=link.period.start&&x.date<link.period.endExclusive);
  if(pending||parts.some(x=>!Number.isFinite(x.days)||x.days<0))throw Error('UNRESOLVED_SANCTION: '+code);
  const lateness=Number(input.lateness),penalty=Number(input.penalty),lateMinutes=Number(input.latenessMinutes||0),penaltyDays=parts.reduce((n,x)=>n+x.days,0);
  if(![lateness,penalty,lateMinutes,penaltyDays].every(n=>Number.isFinite(n)&&n>=0)||penaltyDays>5||input.latenessUnresolved>0)throw Error('UNRESOLVED_DEDUCTION: '+code);
  const detail=[
   ...incidents.map(x=>JSON.stringify([x.date,x.type,x.actual,x.authorized,x.minutes,x.state,(x.existing||[]).map(v=>[v.id,v.status,v.clause]).sort()])),
   ...parts.map(x=>JSON.stringify([x.date,x.id,x.sanction,x.days,x.carriedIn||0,x.carriedOut||0]))
  ].sort().join('\n');
  if(detail.length>20000)throw Error('REVIEW_DETAIL_TOO_LONG: '+code);
  records[code]={name:String(nameFor(e)||code).slice(0,200),lateMinutes,lateness,penaltyDays,penalty,lateVerified:input.latenessLinked===true,penaltyVerified:parts.length>0||penalty===0,details:detail||'—'};
 }
 if(!Object.keys(records).length)throw Error('EMPTY_REVIEW');
 return records;
}
function matches(batch,link,records,rows){
 if(!isFinal(batch)||batch.month!==link.period.id||batch.start!==link.period.start||batch.endExclusive!==link.period.endExclusive||canonical(batch.rows)!==canonical(records))return false;
 return Object.keys(rows).length===Object.keys(records).length&&Object.entries(records).every(([code,r])=>rows[code]?.input?.lateness===r.lateness&&rows[code]?.input?.penalty===r.penalty);
}
const core={nextStage,isFinal,eligible,snapshot,matches};if(typeof module==='object'&&module.exports){module.exports=core;return;}
const t=(ar,en)=>hrText(ar,en),err=()=>Error(t('يلزم كشف تأخيرات وجزاءات معتمد ومطابق للبيانات الحالية','A fully approved and matching HR deductions review is required'));
const makeRows=(link,employees)=>snapshot(link,employees,e=>lmPayEmployee(e,true),getEmployeeCode,getEmployeeName);
async function currentAccess(){
 const uid=portalAuth.currentUser?.uid;if(!uid)throw Error('ACCESS_DENIED');
 if(portalIsAdmin())return {uid,admin:true};
 const access=(await db.ref('portal_access/'+uid).once('value')).val();
 if(access?.role!=='staff'||!lmPortalHasPermission(access,MODULE,'view')||!lmPortalHasPermission(access,'disciplinary','view'))throw Error('ACCESS_DENIED');
 const scope=await lmPortalReadScope(access);
 if(portalAuth.currentUser?.uid!==uid||scope?.mode!=='all')throw Error('ACCESS_DENIED');
 return {uid,access,scope};
}
async function read(month){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('INVALID_MONTH');
 const id=(await db.ref('hr_effects_review_heads/'+month).once('value')).val();
 return {id,batch:id?(await db.ref('hr_effects_review_batches/'+month+'/'+id).once('value')).val():null};
}
async function requireFinal(month,link,employees,rows){
 const {id,batch}=await read(month);
 if(!id||!matches(batch,link,makeRows(link,employees),rows))throw err();
 return id;
}
async function prepare(month,s){
 const who=await currentAccess();if(!who.admin||!s||!lmPayWorkspaceCurrent(s)||lmPayrollState.month!==month||s.month!==month)throw Error('ACCESS_DENIED');
 const source=(await db.ref('payroll_cycle_sources/'+month).once('value')).val();
 const returns=source?(await db.ref('payroll_cycle_input_returns/'+month).once('value')).val():null;
 const correction=!!lmPayCyclePending(source,returns);
 if(source&&!correction)throw Error(t('مصدر الدورة مثبت بالفعل','Cycle source already frozen'));
 const link=await lmPayLinkAttendance({reopenSanctions:correction});
 if(!link||link.month!==month||!link.cycleComplete||link.issues.length||lmPayReadiness().issues.length||!portalIsAdmin()||portalAuth.currentUser?.uid!==who.uid||!lmPayWorkspaceCurrent(s)||s.month!==month||lmPayrollState.month!==month)throw err();
 const employees=lmPayCycleRoster(link.period).employees;
 lmPayPrepareSanctionSettlement(link,employees,who.uid);
 const rows=makeRows(link,employees),id=db.ref('hr_effects_review_batches/'+month).push().key;
 await db.ref().update({['hr_effects_review_batches/'+month+'/'+id]:{month,start:link.period.start,endExclusive:link.period.endExclusive,preparedBy:who.uid,preparedAt:firebase.database.ServerValue.TIMESTAMP,rows},['hr_effects_review_heads/'+month]:id});
}
async function sign(month,id,stage,note,returned){
 const who=await currentAccess(),record=await read(month);
 if(record.id!==id||who.admin||!eligible(record.batch,who.uid,stage,who.access,who.scope)||portalAuth.currentUser?.uid!==who.uid)throw err();
 const clean=String(note||'').trim();if(!clean||clean.length>1000)throw Error(t('اكتب ملاحظة المراجعة أو سبب الإرجاع','Enter a review note or return reason'));
 await db.ref('hr_effects_review_batches/'+month+'/'+id+'/'+(returned?'returned':stage)).set({uid:who.uid,code:String(who.access.code),at:firebase.database.ServerValue.TIMESTAMP,note:clean,...(returned?{stage}: {})});
}
const stageLabel=s=>({staff:t('موظفو الموارد البشرية','HR staff'),head:t('رئيس قسم الموارد البشرية','Head of HR section'),manager:t('مدير الموارد البشرية','HR manager')})[s];
function open(initial,s=null){
 lmPayWorkspaceCss();
 const existing=document.getElementById('lm-hr-effects-dialog');if(existing?.open)return;if(existing)existing.remove();
 const dialog=lmPayWorkspaceEl('dialog','lm-tools-dialog');dialog.id='lm-hr-effects-dialog';dialog.dataset.empty='true';dialog.dir=currentLang==='ar'?'rtl':'ltr';
 const el=lmPayWorkspaceEl,previous=document.activeElement;
 const button=(label,fn,primary=false)=>{const b=lmPayWorkspaceButton(label,fn,primary);b.className='lm-tool-btn'+(primary?' lm-tool-primary':'');return b;};
 const header=el('header','lm-tool-header'),title=el('h2','',t('كشف اعتماد التأخيرات والجزاءات','Attendance and sanctions approval')),close=el('button','lm-tool-close','×');
 title.id='lm-hr-effects-title';dialog.setAttribute('aria-labelledby',title.id);close.type='button';close.setAttribute('aria-label',t('إغلاق','Close'));close.onclick=()=>dialog.close();header.append(title,close);
 const month=document.createElement('input');month.type='month';month.className='lm-tool-input';month.value=initial||lmActiveCycleMonth()||lmPayCurrentMonth();if(s)month.disabled=true;
 const dateLabel=el('label','lm-tool-field'),caption=el('span','',t('دورة المرتبات','Payroll cycle'));
 dateLabel.append(caption,s?el('span','lm-review-month',lmPayWorkspaceMonthLabel(month.value)):month);
 const status=el('p','lm-tool-status'),body=el('div','lm-review-body'),bar=el('div','lm-review-controls'),main=el('div','lm-tool-main');
 status.setAttribute('role','status');
 let version=0,working=false;
 const setStatus=(value,state='')=>{status.textContent=value;status.dataset.state=state;};
 const displayError=e=>setStatus(t('تعذر الإجراء: ','Action failed: ')+(e.message||e.code),'error');
 async function run(fn){
  if(working)return;working=true;month.disabled=true;
  const controls=[...body.querySelectorAll('button')].map(b=>[b,b.disabled]);controls.forEach(([b])=>b.disabled=true);
  try{await fn();if(dialog.open)await load();}catch(e){if(dialog.open)displayError(e);}
  finally{working=false;month.disabled=!!s;controls.forEach(([b,wasDisabled])=>b.disabled=wasDisabled);}
 }
 async function load(){
  const token=++version,selected=month.value,uid=portalAuth.currentUser?.uid;body.replaceChildren();setStatus(t('جاري التحميل…','Loading…'),'loading');
  try{
   const who=await currentAccess(),{id,batch}=await read(selected);
   if(token!==version||!dialog.open||portalAuth.currentUser?.uid!==uid)return;
   dialog.dataset.empty=String(!batch);setStatus(batch?batch.returned?t('تم الإرجاع للمراجعة: ','Returned for review: ')+batch.returned.note:isFinal(batch)?t('معتمد — جاهز للتسليم لمسؤول الأجور','Approved — ready for payroll handoff'):t('في انتظار: ','Awaiting: ')+stageLabel(nextStage(batch)):t('لا يوجد كشف لهذه الدورة','No review for this cycle'),batch?.returned?'returned':isFinal(batch)?'approved':batch?'pending':'empty');
   const prepareButton=who.admin&&s?button(t('إعداد كشف جديد من المؤثرات','Prepare new deductions review'),()=>run(async()=>{if(await lmPayrollCycleConfirm(t('إعداد نسخة جديدة يلغي اعتماد النسخة السابقة للدورة. هل تريد المتابعة؟','A new review supersedes previous approvals for this cycle. Continue?')))await prepare(selected,s);}),true):null;
   if(!batch){
    if(prepareButton){const empty=el('div','lm-tool-card lm-review-empty');empty.append(el('p','lm-tool-muted',t('يمكن إعداد الكشف من مؤثرات الدورة المكتملة.','Prepare the review from the completed cycle inputs.')),prepareButton);body.append(empty);}
    return;
   }
   const periodBar=el('div','lm-tool-actions'),period=el('p','lm-tool-muted',t('فترة الحضور: ','Attendance period: ')),dates=el('bdi','',batch.start+' — '+batch.endExclusive);dates.dir='ltr';period.append(dates);periodBar.append(period);if(prepareButton)periodBar.append(prepareButton);body.append(periodBar);
   const stages=el('div','lm-review-stages'),next=nextStage(batch);
   for(const stage of STAGES){
    const v=batch[stage],card=el('section','lm-tool-card lm-review-stage');
    card.dataset.state=v?'done':stage===next?'current':'pending';
    card.append(el('h3','',stageLabel(stage)),el('span','lm-review-stage-state',v?t('معتمد','Approved'):stage===next?t('بانتظار الاعتماد','Awaiting approval'):t('لم يعتمد بعد','Not yet approved')));
    if(v){card.append(el('p','lm-tool-muted',t('كود المعتمد: ','Approver code: ')+v.code+' · '+new Date(v.at).toLocaleString(currentLang==='ar'?'ar-EG':'en-GB')),el('p','lm-tool-muted',v.note));}
    stages.append(card);
   }
   body.append(stages);
   const entries=Object.entries(batch.rows||{}),search=document.createElement('input');search.type='search';search.className='lm-tool-input';search.placeholder=t('بحث بالكود أو الاسم','Search code or name');search.setAttribute('aria-label',search.placeholder);
   const table=el('div','lm-review-table'),pager=el('div','lm-effects-pager'),pageState={page:1,size:25},totals=el('div','lm-review-totals');
   for(const [label,value] of [[t('إجمالي التأخيرات','Total lateness'),entries.reduce((n,[,r])=>n+r.lateness,0)],[t('إجمالي الجزاءات','Total sanctions'),entries.reduce((n,[,r])=>n+r.penalty,0)]]){
    const card=el('div','lm-tool-card lm-review-total');card.append(el('span','',label),el('strong','',lmPayMoney(value)+' '+t('ج.م','EGP')));totals.append(card);
   }
   function draw(){
    const filtered=entries.filter(([code,r])=>lmPayEffectsMatch(code,r.name,search.value)),page=lmPayEffectsPage(filtered,pageState);
    lmPayEffectsTable(table,[t('الكود','Code'),t('الموظف','Employee'),t('دقائق التأخير','Late minutes'),t('خصم الوقت','Late deduction'),t('أيام الجزاء','Sanction days'),t('خصم الجزاء','Sanction deduction'),t('الأدلة','Evidence')],page.rows,([code,r])=>{
     const details=el('details',''),summary=el('summary','',t('التفاصيل','Details')),content=el('pre','',r.details);details.append(summary,content);
     return [code,r.name,r.lateVerified?r.lateMinutes:'—',lmPayMoney(r.lateness)+(r.lateness&&!r.lateVerified?' *':''),r.penaltyDays,lmPayMoney(r.penalty)+(!r.penaltyVerified?' *':''),details];
    });lmPayEffectsPager(pager,page,pageState,draw);
   }
   search.oninput=()=>{pageState.page=1;draw();};body.append(totals,search,table,pager);
   if(entries.some(([,r])=>r.lateness&&!r.lateVerified||!r.penaltyVerified))body.append(el('p','lm-tool-note',t('* مدخل يدوي يحتاج مراجعة صريحة.','* Manual input requires explicit review.')));
   draw();
   const stage=nextStage(batch);
   if(!who.admin&&stage&&eligible(batch,who.uid,stage,who.access,who.scope)){
    const decision=el('section','lm-tool-card lm-review-decision'),note=document.createElement('textarea');note.className='lm-tool-input';note.maxLength=1000;note.placeholder=t('ملاحظة المراجعة أو سبب الإرجاع','Review note or return reason');note.setAttribute('aria-label',note.placeholder);
    const buttons=el('div','lm-tool-actions'),returnButton=button(t('إرجاع للمراجعة','Return for review'),()=>run(()=>sign(selected,id,stage,note.value,true)));
    returnButton.classList.add('lm-tool-return');buttons.append(button(t('اعتماد وإرسال','Approve and forward'),()=>run(()=>sign(selected,id,stage,note.value,false)),true),returnButton);
    decision.append(el('h3','',stageLabel(stage)),note,buttons);body.append(decision);
   }
  }catch(e){if(token===version&&dialog.open)displayError(e);}
 }
 const refresh=button(t('عرض الكشف','Load review'),()=>{if(!working)load();});if(!s)month.onchange=()=>{if(!working)load();};
 bar.append(dateLabel,refresh);main.append(bar,status,body);dialog.append(header,main);document.body.append(dialog);
 dialog.addEventListener('close',()=>{version++;dialog.remove();if(previous?.isConnected)previous.focus();},{once:true});dialog.showModal();load();
}
function mount(container){
 if(!container||portalIsAdmin()||!lmPortalHasPermission(lmPortalNavigationAccess,MODULE,'view'))return;
 if(container.querySelector('[data-hr-effects-review]'))return;
 const button=lmPayWorkspaceButton(t('كشف اعتماد التأخيرات والجزاءات','Attendance and sanctions approval'),()=>open());button.dataset.hrEffectsReview='1';container.prepend(button);
}
root.FekraHREffects={open,mount,requireFinal};
})(typeof globalThis!=='undefined'?globalThis:this);
