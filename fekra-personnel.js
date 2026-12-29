/* Personnel movements: one official decision and one canonical employee execution marker. */
(function (global) {
 'use strict';
 const normalize=k=>String(k).normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 const groups={
  jobAr:['الوظيفة'],jobEn:['job title'],
  deptAr:['الإدارة','department_ar'],deptEn:['department','department_en','dept'],
  sectionAr:['القسم','القسم عربي','اسم القسم'],sectionEn:['section','section_en'],
  managerAr:['المدير المباشر'],managerEn:['direct manager','directManager'],
  managerCode:['directManagerCode','managerCode']
 };
 function clean(value){if(typeof value!=='string'||!value.trim()||value.trim().length>160||/[\x00-\x1f]/.test(value))throw Error('INVALID_VALUE');return value.trim();}
 function validDate(value){return /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;}
 function target(type,raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('INVALID_TARGET');
  const out={};
  const pair=(a,b,required=false)=>{if(required||raw[a]!==undefined||raw[b]!==undefined){out[a]=clean(raw[a]);out[b]=clean(raw[b]);}};
  if(type==='promotion')pair('jobAr','jobEn',true);
  else if(type==='transfer'){pair('deptAr','deptEn');pair('sectionAr','sectionEn');if(raw.managerCode!==undefined){if(!/^\d+$/.test(String(raw.managerCode)))throw Error('INVALID_MANAGER');out.managerCode=String(raw.managerCode);}}
  else throw Error('INVALID_TYPE');
  if(!Object.keys(out).length||Object.keys(raw).some(k=>!Object.hasOwn(out,k)))throw Error('INVALID_TARGET');
  return out;
 }
 function plan(emp,type,raw,manager){
  if(!emp||typeof emp!=='object')throw Error('EMPLOYEE_MISSING');
  const v=target(type,raw),before={},after={},missingBefore=[];
  function set(group,value,ensure=false){
   const aliases=groups[group],keys=Object.keys(emp).filter(k=>aliases.some(a=>normalize(a)===normalize(k)));
   if(ensure&&!keys.includes(aliases[0]))keys.push(aliases[0]);
   if(!keys.length)keys.push(aliases[0]);
   for(const key of keys){if(emp[key]===value)continue;if(emp[key]==null)missingBefore.push(key);else before[key]=emp[key];after[key]=value;}
  }
  for(const [key,value] of Object.entries(v))if(key!=='managerCode')set(key,value);
  if(v.managerCode){
   if(!manager||manager.code!==v.managerCode||manager.archived||manager.code===manager.employeeCode)throw Error('INVALID_MANAGER');
   set('managerCode',v.managerCode,true);
   // Use names when unambiguous; use explicit code for duplicate/missing names.
   set('managerAr',manager.ar||v.managerCode);set('managerEn',manager.en||v.managerCode);
  }
  if(!Object.keys(after).length)throw Error('NO_CHANGE');
  return {before,after,missingBefore};
 }
 function matches(emp,p){return !!emp&&Object.keys(p.before||{}).every(k=>emp[k]===p.before[k])&&(p.missingBefore||[]).every(k=>emp[k]==null);}
 function restored(p){return {...p.before,...Object.fromEntries((p.missingBefore||[]).map(k=>[k,null]))};}
 function list(records,code,emp){
  return Object.entries(records||{}).flatMap(([key,d])=>d.status==='REGISTERED'&&d.documentType==='decision'?Object.values(d.reviewedEffects||{}).filter(e=>e.reviewStatus==='accepted'&&['promotion','transfer'].includes(e.type)&&e.scope===code).map(e=>({key,decision:d,effect:e,applied:emp?.hr_decision_executions?.[key+'_'+e.id]})):[]).sort((a,b)=>String(b.effect.effectiveDate).localeCompare(String(a.effect.effectiveDate))||b.key.localeCompare(a.key,undefined,{numeric:true}));
 }
 function notificationPath(code,key,effectId){if(!/^\d+$/.test(code)||!/^\d{4}-\d+$/.test(key)||!/^[a-zA-Z0-9_-]+$/.test(effectId))throw Error('INVALID_NOTIFICATION');return 'notifications/'+code+'/personnel-'+key+'-'+effectId;}
 function describe(type,v){return Object.entries(v).map(([k,val])=>({jobAr:'المسمى الوظيفي',jobEn:'Job title',deptAr:'الإدارة',deptEn:'Department',sectionAr:'القسم',sectionEn:'Section',managerCode:'كود المدير المباشر'})[k]+': '+val).join('\n');}
 async function structuredPlan(emp,e){
  let manager;
  if(e.personnelTarget?.managerCode){
   const people=(await db.ref(PORTAL_EMPLOYEE_COLLECTION).once('value')).val()||{},code=e.personnelTarget.managerCode,person=people[code];
   if(!person||String(getEmployeeCode(person))!==code||lm23IsArchived(person))throw Error('INVALID_MANAGER');
   const unique=name=>name&&Object.values(people).filter(p=>LM_REPORT_NAME_FIELDS.some(k=>lmReportKey(p[k])===lmReportKey(name))).length===1?name:'';
   manager={code,employeeCode:e.scope,ar:unique(getField(person,'اسم الموظف','اسم الموظف ','name_ar')),en:unique(getField(person,'emp_name _en','employee_name_en','name_en'))};
   const p=plan(emp,e.type,e.personnelTarget,manager);
   const report=lmPortalReportingIndex({...people,[e.scope]:{...emp,...p.after}});
   if(report.issues[e.scope])throw Error(report.issues[e.scope]);
   return p;
  }
  return plan(emp,e.type,e.personnelTarget);
 }
 async function notify(key,e,uid,correction=false){
  if(!portalIsAdmin()||portalAuth.currentUser?.uid!==uid)throw Error('UNAUTHORIZED');
  const path=notificationPath(e.scope,key,e.id),ref=db.ref(path);
  const title=hrText('تحديث الملف الوظيفي','Employee profile updated');
  const body=correction?hrText('تم تصحيح حركة وظيفية بالقرار ','Personnel movement corrected by decision ')+key:hrText(e.type==='promotion'?'تم تحديث المسمى الوظيفي وفق القرار ':'تم تحديث الملف الوظيفي وفق القرار ',e.type==='promotion'?'Job title updated under decision ':'Employment profile updated under decision ')+key+' | '+e.effectiveDate;
  const result=await ref.transaction(old=>old===null?{title,body,requiresAcknowledgement:true,createdAt:firebase.database.ServerValue.TIMESTAMP,senderUid:uid,portalSenderUid:uid,batchId:'personnel-'+key+'-'+e.id,decisionId:key}:undefined,undefined,false);
  if(!result.committed){const old=(await ref.once('value')).val();if(old?.decisionId!==key||old?.batchId!=='personnel-'+key+'-'+e.id)throw Error('NOTIFICATION_NOT_VERIFIED');}
  return path;
 }
 async function deliverRecord(key,d){
  const e=d.personnelCorrection?{scope:d.personnelCorrection.scope,id:d.personnelCorrection.effectId}:Object.values(d.reviewedEffects||{}).find(x=>x.personnelTarget);
  if(!e)throw Error('INVALID_TARGET');
  const original=d.personnelCorrection?.originalId||key,emp=(await db.ref(PORTAL_EMPLOYEE_COLLECTION+'/'+e.scope).once('value')).val(),marker=emp?.hr_decision_executions?.[original+'_'+e.id];
  if(!marker||(d.personnelCorrection?marker.correction?.decisionId!==key:!!marker.correction||marker.executionStatus==='CANCELLED_BEFORE_EXECUTION'))throw Error(hrText('الحركة لم تنفذ بعد','Movement has not been executed'));
  return notify(key,e,portalAuth.currentUser?.uid,!!d.personnelCorrection);
 }
 function recordFor(code,type,v,date,reason,authority,today){
  if(!/^\d+$/.test(code)||!validDate(date)||!validDate(today))throw Error('INVALID_DATE_OR_EMPLOYEE');
  const values=target(type,v),why=clean(reason),approvedBy=clean(authority),title=type==='promotion'?'ترقية وظيفية':'نقل وظيفي';
  const detail=describe(type,values);
  return {year:today.slice(0,4),issued:today,type:'general',title:title+' — '+code,original:'',from:'',to:'',recitals:'',body:title+' للموظف '+code+' اعتبارًا من '+date+'\n'+detail+'\n'+why,authority:approvedBy,documentType:'decision',executionEffect:'review',analysis:{effects:[]},reviewedEffects:[{id:'effect-1',type,source:'employee-profile',scope:code,effectiveDate:date,detail,amount:'',note:why,reviewStatus:'accepted',executionStatus:'REVIEW_ONLY',personnelTarget:values}],reviewVersion:2,recall:false,requiresAcknowledgement:true,testMode:false,personnelEntry:true};
 }
 function mount(emp,root,tabs,base){
  const key='personnel',code=String(getEmployeeCode(emp)),binding=fahdEditing,uid=portalAuth.currentUser?.uid;
  let btn=tabs.querySelector('[data-profile-tab="personnel"]'),pane=root.querySelector('#fahd-tab-personnel');
  if(!portalIsAdmin()||lm23IsArchived(emp)){btn?.remove();pane?.remove();return;}
  if(!btn){btn=document.createElement('button');btn.type='button';btn.dataset.profileTab=key;tabs.append(btn);}
  if(!pane){pane=document.createElement('section');pane.id='fahd-tab-personnel';pane.className='fahd-pane';base.parentElement.append(pane);}
  const t=hrText;btn.textContent=t('الحركة الوظيفية','Personnel movements');pane.hidden=true;pane.replaceChildren();
  const current=()=>portalIsAdmin()&&portalAuth.currentUser?.uid===uid&&fahdCurrentBinding(binding)&&pane.isConnected;
  const el=(tag,txt='',cls='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=txt;return n;};
  const button=(text,action,cls='portal-action-btn')=>{const b=el('button',text,cls);b.type='button';b.onclick=action;return b;};
  const messages={INVALID_VALUE:t('استكمل الحقول المطلوبة بالعربية والإنجليزية','Complete required Arabic and English fields'),NO_CHANGE:t('لا يوجد تغيير عن الملف الحالي','No change from current profile'),INVALID_MANAGER:t('اختر مديرًا مباشرًا نشطًا غير الموظف نفسه','Choose an active manager other than the employee'),INVALID_TARGET:t('حدد بيانات الحركة المطلوبة','Select movement fields'),REPORTING_CYCLE:t('لا يمكن إنشاء دائرة في الهيكل الإداري','Reporting cycle is not allowed'),AMBIGUOUS_OR_SELF:t('تعارض في المدير المباشر','Conflicting manager'),STALE_PROFILE:t('تم تغيير الملف أو الجلسة؛ أعد فتح الموظف','Profile or session changed; reopen employee')};
  async function load(){
   if(!current())return;
   pane.replaceChildren(el('p',t('جاري تحميل السجل...','Loading record...')));
   try{
    const [ds,es]=await Promise.all([db.ref('administrative_decisions').once('value'),db.ref(PORTAL_EMPLOYEE_COLLECTION+'/'+code).once('value')]);
    const employee=es.val();if(!current())return;if(!employee||String(getEmployeeCode(employee))!==code||lm23IsArchived(employee))throw Error('EMPLOYEE_MISSING');
    const heading=el('h3',t('الحركة الوظيفية','Personnel movements'),'font-bold text-sky-300 text-lg mb-3');
    const card=el('div','','fahd-movement-card'),status=el('p','','text-sm text-sky-300');status.setAttribute('role','status');
    const form=el('div','','fahd-movement-grid');
    function field(label,type='text',value=''){const wrap=el('label',label,'fahd-movement-field'),input=el('input','','hr-feature-input');input.type=type;input.value=value;input.maxLength=160;wrap.append(input);form.append(wrap);return input;}
    const type=el('select','','hr-feature-input');for(const [v,label] of [['promotion',t('ترقية وظيفية','Promotion')],['transfer',t('نقل وظيفي','Transfer')]]){const o=el('option',label);o.value=v;type.append(o);}const typeLabel=el('label',t('نوع الحركة','Movement type'),'fahd-movement-field');typeLabel.append(type);form.append(typeLabel);
    const date=field(t('تاريخ السريان','Effective date'),'date',essCairoDay(Date.now()));
    const authority=field(t('جهة الاعتماد','Approving authority')),reason=field(t('سبب / مرجع الاعتماد','Reason / approval reference'));
    const fields=el('div','','fahd-movement-grid');card.append(form,fields);
    let getTarget;
    function paintFields(){
     fields.replaceChildren();const inputs={};
     function pair(a,b,ar,en){for(const [k,label] of [[a,ar],[b,en]]){const wrap=el('label',label,'fahd-movement-field'),input=el('input','','hr-feature-input');input.maxLength=160;wrap.append(input);fields.append(wrap);inputs[k]=input;}}
     if(type.value==='promotion')pair('jobAr','jobEn',t('المسمى الجديد بالعربية','New Arabic job title'),t('المسمى الجديد بالإنجليزية','New English job title'));
     else{
      pair('deptAr','deptEn',t('الإدارة الجديدة (عربي)','New department (Arabic)'),t('الإدارة الجديدة (إنجليزي)','New department (English)'));
      pair('sectionAr','sectionEn',t('القسم الجديد (عربي)','New section (Arabic)'),t('القسم الجديد (إنجليزي)','New section (English)'));
      const wrap=el('label',t('المدير المباشر الجديد','New direct manager'),'fahd-movement-field'),select=el('select','','hr-feature-input'),opt=el('option',t('دون تغيير','No change'));opt.value='';select.append(opt);
      for(const person of allEmployees.filter(p=>String(getEmployeeCode(p))!==code&&!lm23IsArchived(p))){const o=el('option',String(getEmployeeCode(person))+' — '+getEmployeeName(person));o.value=String(getEmployeeCode(person));select.append(o);}wrap.append(select);fields.append(wrap);inputs.managerCode=select;
     }
     getTarget=()=>Object.fromEntries(Object.entries(inputs).filter(([,input])=>input.value.trim()).map(([k,input])=>[k,input.value.trim()]));
    }
    type.onchange=paintFields;paintFields();
    const submit=button(t('تسجيل واعتماد الحركة','Register approved movement'),async()=>{
     if(!current())return;submit.disabled=true;let saved;
     try{
      const raw=getTarget(),movementType=type.value,today=essCairoDay(Date.now()),d=recordFor(code,movementType,raw,date.value,reason.value,authority.value,today),e=d.reviewedEffects[0];
      const latest=(await db.ref(PORTAL_EMPLOYEE_COLLECTION+'/'+code).once('value')).val();
      if(!current()||!latest||lm23IsArchived(latest))throw Error('STALE_PROFILE');
      await structuredPlan(latest,e);
      if(!await lmDialog(t('تأكيد وجود اعتماد رسمي وتسجيل الحركة للموظف ','Confirm formal approval and register movement for employee ')+code+'\n'+d.body+'\n'+d.authority,true)||!current())return;
      saved=await lmDecisionRegisterRecord(d,uid,await db.ref('administrative_decisions').once('value'),current);
      try{await lmDecisionAudit('DECISION_REGISTER',saved.key,saved.data,saved.data.workstationIP,code);}catch(err){console.warn('Movement audit mirror',err);}
      if(current()){status.textContent=t('تم تسجيل القرار ','Decision registered ')+saved.key;await load();}
     }catch(err){if(current())status.textContent=(saved?t('تم التسجيل؛ أعد فتح السجل: ','Registered; reopen history: '):'')+(messages[err.message]||err.code||err.message);}
     finally{if(!saved)submit.disabled=false;}
    });
    card.append(el('p',t('اترك حقول النقل غير المطلوبة فارغة. لا تتغير الأجور؛ التنفيذ من سجل الحركة بعد تاريخ السريان.','Leave unchanged transfer fields blank. Wages are unchanged; execute from history when due.'),'text-sm'),submit,status);
    const history=el('div','','fahd-movement-card');history.append(el('h3',t('سجل القرارات والحركات','Decision and movement history'),'font-bold text-sky-300'));
    const rows=list(ds.val(),code,employee);
    if(!rows.length)history.append(el('p',t('لا توجد حركات مسجلة','No registered movements')));
    for(const row of rows){
     const {key:decisionId,effect:e,applied}=row,block=el('div','','fahd-movement-row');
     const state=applied?.correction?t('ملغى / مصحح','Cancelled / corrected'):applied?t('منفذ','Executed'):e.effectiveDate>essCairoDay(Date.now())?t('بانتظار السريان','Scheduled'):t('جاهز للتنفيذ','Ready to execute');
     block.append(el('strong',decisionId+' | '+(e.type==='promotion'?t('ترقية','Promotion'):t('نقل','Transfer'))+' | '+e.effectiveDate+' | '+state),el('p',e.personnelTarget?describe(e.type,e.personnelTarget):String(e.detail||''),'fahd-movement-detail'));
     if(applied){const old=Object.entries(applied.before||{}).map(([k,v])=>k+': '+v).concat((applied.missingBefore||[]).map(k=>k+': —')).join(' | '),next=Object.entries(applied.after||{}).map(([k,v])=>k+': '+v).join(' | ');if(old||next)block.append(el('p',t('قبل: ','Before: ')+old+'\n'+t('بعد: ','After: ')+next,'fahd-movement-detail'));}
     if(!applied){
      let ar,en;
      if(!e.personnelTarget){ar=el('input','','hr-feature-input');en=el('input','','hr-feature-input');ar.placeholder=t('القيمة العربية','Arabic value');en.placeholder=t('القيمة الإنجليزية','English value');ar.value=e.detail||'';block.append(ar,en);}
      const apply=button(t('معاينة وتنفيذ','Preview and apply'),async()=>{if(!current())return;apply.disabled=true;try{await lmDecisionApplyPersonnel(decisionId,e.id,ar?.value||'',en?.value||'',{code,current});if(current())await load();}finally{apply.disabled=false;}});
      apply.disabled=!validDate(e.effectiveDate)||e.effectiveDate>essCairoDay(Date.now());block.append(apply);
     }else if(!applied.correction){
      const retry=button(t('التحقق من الإشعار','Verify notification'),async()=>{if(!current())return;retry.disabled=true;try{const live=(await db.ref(PORTAL_EMPLOYEE_COLLECTION+'/'+code).once('value')).val(),marker=live?.hr_decision_executions?.[decisionId+'_'+e.id];if(!current()||!marker||marker.correction)throw Error('STALE_PROFILE');await notify(decisionId,e,uid);await lmDialog(t('الإشعار مسجل للموظف','Notification recorded for employee'));}catch(err){await lmDialog(err.code||err.message);}finally{retry.disabled=false;}},'portal-ghost-btn');block.append(retry);
     }
     history.append(block);
    }
    pane.replaceChildren(heading,card,history);
   }catch(err){if(current())pane.textContent=t('تعذر تحميل الحركة: ','Unable to load movements: ')+(err.code||err.message);}
  }
  btn.onclick=()=>{if(!current())return;if(fahdHasUnsavedChanges()&&!global.fahdNavigationApproved){fahdGuardNavigation(()=>btn.click());return;}fahdTab(key,btn);load();};
 }
 const api={target,plan,matches,restored,list,validDate,notificationPath,recordFor,structuredPlan,notify,deliverRecord,mount};
 if(typeof module==='object'&&module.exports)module.exports=api;
 global.FekraPersonnel=api;
})(globalThis);
