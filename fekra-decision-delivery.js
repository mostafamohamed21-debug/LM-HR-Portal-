/* Decision audience and immutable ESS delivery. No attendance or salary writes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.FekraDecisionDelivery=api;})(globalThis,function(){
 'use strict';
 const MODES=['ALL','DEPARTMENTS','SECTIONS','EMPLOYEES'];
 const codeOK=x=>typeof x==='string'&&/^\d+$/.test(x);
 const sorted=xs=>[...new Set(xs)].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
 const same=(a,b)=>JSON.stringify(sorted(a))===JSON.stringify(sorted(b));
 const sectionKey=(department,section)=>JSON.stringify([department,section]);
 function resolve(rows,mode,keys=[]){
  if(!MODES.includes(mode)||!Array.isArray(keys)||keys.some(k=>typeof k!=='string'||!k)||mode==='ALL'&&keys.length)throw Error('DECISION_SCOPE_REQUIRED');
  const valid=rows.filter(r=>r.active!==false&&codeOK(r.code));
  if(new Set(valid.map(r=>r.code)).size!==valid.length)throw Error('DECISION_DIRECTORY_CONFLICT');
  const property={DEPARTMENTS:'department',SECTIONS:'sectionKey',EMPLOYEES:'code'}[mode],unique=sorted(keys);
  if(mode!=='ALL'&&(!unique.length||unique.some(k=>!valid.some(r=>r[property]===k))))throw Error('DECISION_SCOPE_CHANGED');
  const codes=sorted(valid.filter(r=>mode==='ALL'||unique.includes(r[property])).map(r=>r.code));
  if(!codes.length)throw Error('DECISION_EMPTY_AUDIENCE');
  return {version:1,mode,keys:unique,codes,count:codes.length};
 }
 function validAudience(a){
  return !!a&&a.version===1&&MODES.includes(a.mode)&&Array.isArray(a.codes)&&a.codes.length>0&&a.codes.every(codeOK)&&a.codes.length===new Set(a.codes).size&&a.count===a.codes.length&&(a.mode==='ALL'?!a.keys||Array.isArray(a.keys)&&!a.keys.length:Array.isArray(a.keys)&&a.keys.length>0&&a.keys.every(k=>typeof k==='string'&&k)&&new Set(a.keys).size===a.keys.length)&&(a.mode!=='EMPLOYEES'||same(a.keys,a.codes));
 }
 function audienceOf(d){
  if(d?.audience!==undefined){
   const a=d.audience,h=d.history?.[1]?.audience;
   if(!validAudience(a)||!validAudience(h)||a.mode!==h.mode||a.count!==h.count||!same(a.codes,h.codes)||!same(a.keys||[],h.keys||[]))throw Error('DECISION_AUDIENCE_INVALID');
   return {...a,keys:a.keys||[]};
  }
  // Historical pilot only; never expand a legacy record into a company-wide broadcast.
  if(d?.year==='2026'&&!d.personnelEntry&&!d.personnelCorrection)return {version:0,mode:'LEGACY_PILOT',keys:[],codes:['2'],count:1};
  throw Error('DECISION_AUDIENCE_MISSING');
 }
 function validateEffect(d,a){
  if(!validAudience(a))throw Error('DECISION_AUDIENCE_INVALID');
  if((d.type==='holiday'||d.annualRaise||d.holidayCorrection)&&a.mode!=='ALL')throw Error('DECISION_COMPANY_SCOPE');
  if(d.temporaryHours){const h=d.temporaryHours;if(h.scope!==a.mode||!same(h.codes||[],a.codes)||h.scope==='DEPARTMENTS'&&!same(h.departments||[],a.keys))throw Error('DECISION_HOURS_SCOPE');}
  const personal=sorted(Object.values(d.reviewedEffects||{}).filter(e=>e.reviewStatus==='accepted'&&['promotion','transfer'].includes(e.type)).map(e=>String(e.scope||'')));
  if(personal.length&&(personal.length!==1||!codeOK(personal[0])||a.mode!=='EMPLOYEES'||!same(a.codes,personal)))throw Error('DECISION_PERSONAL_SCOPE');
  return a;
 }
 function payload(key,d,uid,ip,stamp){
  if(!/^\d{4}-[1-9]\d*$/.test(key)||d.status!=='REGISTERED'||d.requiresAcknowledgement!==true||!uid)throw Error('DECISION_INVALID');
  return {title:(d.documentType==='instruction'?'تعليمات إدارية ':'قرار إداري ')+d.number+'/'+d.year+' — '+d.title,body:[d.recitals,d.body,d.type==='holiday'?d.from+' — '+d.to:''].filter(Boolean).join('\n'),requiresAcknowledgement:true,createdAt:stamp,senderUid:uid,portalSenderUid:uid,batchId:'decision-'+key,decisionId:key,testMode:d.testMode===true,workstationIP:ip||''};
 }
 function verified(v,key,expected){
  return !!v&&v.decisionId===key&&v.batchId==='decision-'+key&&v.requiresAcknowledgement===true&&v.title===expected.title&&v.body===expected.body;
 }
 function state(v,key,expected){
  if(v==null)return {state:'MISSING'};
  if(!verified(v,key,expected))return {state:'CONFLICT'};
  const a=v.acknowledgement;
  return {state:a?.status==='ACKNOWLEDGED'?'ACKNOWLEDGED':a?.status==='ISSUE'?'ISSUE':'PENDING',at:a?.at||null,reason:a?.reason||''};
 }
 async function process({db,key,record,uid,ip='',stamp,guard,send=false,progress}){
  const a=audienceOf(record);if(a.version===1)validateEffect(record,a);
  const expected=payload(key,record,uid,ip,stamp),rows=new Array(a.codes.length);
  let next=0,completed=0;
  async function worker(){
   while(next<a.codes.length){
    const i=next++,code=a.codes[i],ref=db.ref('notifications/'+code+'/decision-'+key);
    try{
     if(!guard())throw Error('STALE_SESSION');
     let v=(await ref.once('value')).val();
     if(send&&v==null){
      if(!guard())throw Error('STALE_SESSION');
      await ref.transaction(old=>old===null&&guard()?expected:undefined,undefined,false);
      if(!guard())throw Error('STALE_SESSION');
      v=(await ref.once('value')).val();
     }
     if(!guard())throw Error('STALE_SESSION');
     rows[i]={code,...state(v,key,expected)};
    }catch(err){rows[i]={code,state:guard()?'ERROR':'STALE',error:String(err.code||err.message||err)};}
    completed++;if(progress&&guard())progress(completed,a.count);
   }
  }
  await Promise.all(Array.from({length:Math.min(10,a.count)},worker));
  const counts=Object.fromEntries(['ACKNOWLEDGED','ISSUE','PENDING','MISSING','CONFLICT','ERROR','STALE'].map(k=>[k,rows.filter(r=>r.state===k).length]));
  return {audience:a,rows,counts,total:a.count,delivered:counts.ACKNOWLEDGED+counts.ISSUE+counts.PENDING};
 }
 function mountPicker(host,rows,t){
  const doc=host.ownerDocument,E=(tag,txt='',cls='')=>{const el=doc.createElement(tag);el.textContent=txt;el.className=cls;return el;};
  const label=E('label',t('نطاق تنفيذ القرار وإبلاغ ESS','Decision and ESS audience'),'block font-bold');
  const mode=E('select','','hr-feature-input block w-full mt-1'),search=E('input','','hr-feature-input block w-full mt-2'),list=E('div','','mt-2'),summary=E('p','','text-sm mt-2');
  mode.setAttribute('aria-label',t('نطاق القرار','Decision audience'));search.type='search';search.placeholder=t('بحث في النطاق','Search audience');search.setAttribute('aria-label',search.placeholder);
  for(const [value,ar,en] of [['','اختر النطاق','Select audience'],['ALL','الشركة بالكامل','Entire company'],['DEPARTMENTS','إدارات محددة','Selected departments'],['SECTIONS','أقسام محددة داخل الإدارات','Selected sections within departments'],['EMPLOYEES','موظفون محددون','Selected employees']]){const o=E('option',t(ar,en));o.value=value;mode.append(o);}
  list.style.cssText='max-height:220px;overflow:auto;border:1px solid #64748b55;border-radius:8px;padding:8px';
  label.append(mode);host.replaceChildren(label,search,list,summary);
  let selected=new Set();
  function update(){let result;try{result=resolve(rows,mode.value,[...selected]);}catch{}summary.textContent=result?t('الموظفون المستهدفون: ','Target employees: ')+result.count:t('اختر نطاقًا وموظفين صالحين قبل التسجيل','Choose a valid audience before registration');}
  function draw(){
   search.hidden=list.hidden=!mode.value||mode.value==='ALL';list.replaceChildren();
   const map=new Map();
   for(const r of rows){if(r.active===false)continue;let k,v;if(mode.value==='EMPLOYEES'){k=r.code;v=r.code+' — '+r.name+' | '+r.departmentName;}else if(mode.value==='DEPARTMENTS'){k=r.department;v=r.departmentName;}else if(mode.value==='SECTIONS'){k=r.sectionKey;v=r.departmentName+' / '+r.sectionName;}if(k&&!map.has(k))map.set(k,v);}
   const q=search.value.trim().toLocaleLowerCase();
   for(const [key,name] of [...map].sort((a,b)=>a[1].localeCompare(b[1],'ar',{numeric:true}))){if(q&&!name.toLocaleLowerCase().includes(q))continue;const l=E('label','','flex items-center gap-2 py-1'),cb=E('input');cb.type='checkbox';cb.checked=selected.has(key);cb.onchange=()=>{cb.checked?selected.add(key):selected.delete(key);update();};l.append(cb,doc.createTextNode(name));list.append(l);}
   update();
  }
  mode.onchange=()=>{selected.clear();search.value='';draw();};search.oninput=draw;draw();
  return {selection:()=>resolve(rows,mode.value,[...selected]),mode:()=>mode.value,choice:()=>({mode:mode.value,keys:[...selected]})};
 }
 return {resolve,validAudience,audienceOf,validateEffect,payload,state,process,mountPicker,sectionKey};
});
