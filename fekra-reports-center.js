/* Reports center: reuse operational reports. No changes to engines, writes or permissions. */
(function(){
 'use strict';
 const t=(ar,en)=>hrText(ar,en);
 const visible=module=>portalIsAdmin()||lmPortalHasPermission(lmPortalNavigationAccess,module,'view');
 const exported=()=>portalIsAdmin()||lmPortalHasPermission(lmPortalNavigationAccess,'reports','export');
 const current=(card,uid,lang)=>card.isConnected&&hrActivePage==='reports'&&portalAuth.currentUser?.uid===uid&&currentLang===lang;
 const element=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n;};
 const button=(label,fn,tone='secondary')=>{const b=element('button','fekra-ui-'+tone,label);b.type='button';b.onclick=fn;return b;};
 const status=(card)=>{const p=element('p','text-sm mt-3');p.setAttribute('role','status');card.append(p);return p;};
 const note=(card,ar,en)=>card.append(element('p','text-sm text-slate-400 mb-3',t(ar,en)));
 const select=(page,key)=>document.querySelector('#hr-'+page+'-view > .lm-ut-shell')?._lmUnifiedTabs?.select(key);
 // Return navigation is session-bound and exists only for visits started by the report center.
 let returnContext=null,returnObserver=null;
 function clearReturn(){
  returnContext=null;returnObserver?.disconnect();returnObserver=null;
  document.querySelectorAll('[data-fekra-report-return]').forEach(n=>n.remove());
 }
 function mountReturn(){
  const c=returnContext;if(!c)return;
  if(hrActivePage!==c.page||portalAuth.currentUser?.uid!==c.uid){clearReturn();return;}
  const hosts=c.page==='employees'?['employees-list-view','employee-profile-view'].map(id=>document.getElementById(id)):[document.getElementById('hr-'+c.page+'-view')];
  if(c.page==='leave-balances')hosts.push(document.querySelector('#lm12-settlement-report .lm12-actions'));
  for(const host of hosts){
   if(!host||host.querySelector(':scope > [data-fekra-report-return]'))continue;
   const back=button(t('العودة إلى مركز التقارير','Back to reports center'),async()=>{
    if(returnContext!==c||hrActivePage!==c.page||portalAuth.currentUser?.uid!==c.uid)return;
    back.disabled=true;
    try{
     if((await lmPortalRequirePermission('reports','view')).uid!==c.uid||returnContext!==c||hrActivePage!==c.page||portalAuth.currentUser?.uid!==c.uid)throw Error('ACCESS_DENIED');
     // Preserve the existing navigation and unsaved-changes guard.
     showHRPage('reports');
     if(hrActivePage==='reports'&&portalAuth.currentUser?.uid===c.uid){
      if(c.page==='leave-balances'&&document.getElementById('lm12-settlement-report'))lm12Close();
      clearReturn();select('reports',c.key);
     }
    }catch(_){if(returnContext===c&&portalAuth.currentUser?.uid===c.uid)void lmDialog(t('لم يعد مركز التقارير متاحًا ضمن صلاحيات الحساب.','Reports center is no longer available to this account.'));}
    finally{if(back.isConnected)back.disabled=false;}
   });
   const bar=element('div','flex flex-wrap gap-2'+(host.matches('.lm12-actions')?'':' mb-3'));bar.dataset.fekraReportReturn='';bar.append(back);host.prepend(bar);
  }
 }
 function rememberReturn(page,uid,key){
  clearReturn();returnContext={page,uid,key};mountReturn();
  // Some operational reports render asynchronously or replace their own popup.
  // Watch only while the originating report visit is active.
  if(returnContext){returnObserver=new MutationObserver(mountReturn);returnObserver.observe(document.body,{childList:true,subtree:true});}
 }
 if(typeof renderHRWorkspace==='function'){
  const render=renderHRWorkspace;
  renderHRWorkspace=function(){const result=render();mountReturn();return result;};
 }
 async function permission(module,uid,action='view'){
  if((await lmPortalRequirePermission('reports',action)).uid!==uid||(await lmPortalRequirePermission(module,'view')).uid!==uid)throw Error('ACCESS_DENIED');
 }
 function link(card,box,msg,{page,module=page,ar,en,admin=false,onOpen}){
  if(!visible(module)||admin&&!portalIsAdmin())return false;
  const uid=portalAuth.currentUser?.uid,lang=currentLang;
  const b=button(t(ar,en),async()=>{
   if(!current(card,uid,lang))return;b.disabled=true;msg.textContent='';
   try{
    await permission(module,uid);
    if(!current(card,uid,lang)||admin&&!portalIsAdmin())return;
    showHRPage(page);
    if(hrActivePage!==page||portalAuth.currentUser?.uid!==uid)return;
    rememberReturn(page,uid,'report-'+card.dataset.lmReportGroup);
    onOpen?.();mountReturn();
   }catch(_){if(current(card,uid,lang))msg.textContent=t('تعذر فتح التقرير أو تغيرت الصلاحيات.','Unable to open report or permissions changed.');}
   finally{if(b.isConnected)b.disabled=false;}
  });box.append(b);return true;
 }
 function group(root,index,links,description){
  const card=root.querySelector('[data-lm-report-group="'+index+'"]');if(!card)return;
  card.querySelector('p.opacity-70')?.remove();
  if(description)note(card,...description);
  const actions=element('div','flex flex-wrap gap-3');card.append(actions);const msg=status(card);
  if(!links.map(v=>link(card,actions,msg,v)).some(Boolean))msg.textContent=t('لا تتوفر تقارير ضمن الصلاحيات الحالية.','No reports available with the current permissions.');
 }
 function workforce(root){
  const card=root.querySelector('[data-lm-report-group="3"]');if(!card)return;
  card.querySelector('p.opacity-70')?.remove();
  if(!visible('employees')){note(card,'لا تتوفر تقارير الموظفين ضمن الصلاحيات الحالية.','Employee reports are not available with the current permissions.');return;}
  const uid=portalAuth.currentUser?.uid,lang=currentLang;
  const controls=element('div','flex flex-wrap gap-3 items-center mb-3'),results=element('div','overflow-x-auto mt-3'),msg=status(card);
  const filter=element('select','hr-feature-input');filter.setAttribute('aria-label',t('الإدارة','Department'));filter.disabled=true;
  const title=()=>t('ملخص القوى العاملة النشطة','Active workforce summary');
  let rows=[],ready=false;
  const headers=()=>[t('الإدارة','Department'),t('عدد الموظفين','Employees')];
  const selected=()=>rows.filter(r=>!filter.value||r[0]===filter.value);
  function clear(){ready=false;rows=[];filter.disabled=true;filter.replaceChildren();results.replaceChildren();preview.disabled=true;excel.disabled=true;}
  function draw(){
   results.replaceChildren();if(!ready)return;
   const table=element('table','w-full text-sm'),thead=element('thead'),tr=element('tr'),body=element('tbody');
   headers().forEach(v=>tr.append(element('th','p-3 text-start',v)));thead.append(tr);
   const list=selected(),total=list.reduce((n,v)=>n+v[1],0);
   for(const row of [...list,[t('الإجمالي','Total'),total]]){const r=element('tr','border-t border-sky-500/20');row.forEach(v=>r.append(element('td','p-3',v)));body.append(r);}
   table.append(thead,body);results.append(table);preview.disabled=excel.disabled=!list.length||!exported();
  }
  async function read(action='view'){
   await permission('employees',uid,action);if(!current(card,uid,lang))throw Error('STALE');
   const before=await lmPrintAccess(),records=await readEmployeeSources(),after=await lmPrintAccess();
   await permission('employees',uid,action);
   if(!current(card,uid,lang)||!lmPrintSameAccess(before,after))throw Error('STALE');
   const counts=new Map();for(const emp of records){if(lm23IsArchived(emp))continue;const dept=String(getEmployeeDept(emp)||'—');counts.set(dept,(counts.get(dept)||0)+1);}
   return {rows:[...counts].sort((a,b)=>a[0].localeCompare(b[0],lang)),access:after};
  }
  async function load(){
   if(!current(card,uid,lang))return;loadBtn.disabled=true;clear();msg.textContent=t('جاري تحميل التقرير...','Loading report...');
   try{
    const data=await read();rows=data.rows;ready=true;
    filter.append(new Option(t('جميع الإدارات','All departments'),''));
    for(const [name] of rows)filter.append(new Option(name,name));filter.disabled=false;draw();msg.textContent=rows.length?'':t('لا توجد سجلات نشطة في النطاق الحالي.','No active records in the current scope.');
   }catch(_){if(current(card,uid,lang)){clear();msg.textContent=t('تعذر إعداد التقرير أو تغيرت الصلاحيات.','Unable to prepare report or permissions changed.');}}
   finally{if(current(card,uid,lang))loadBtn.disabled=false;}
  }
  async function output(print){
   if(!current(card,uid,lang)||!ready||!exported())return;
   const chosen=filter.value,expected=JSON.stringify(rows),w=print?lmPrintOpen():null;if(print&&!w)return;
   preview.disabled=excel.disabled=loadBtn.disabled=filter.disabled=true;
   try{
    const fresh=await read('export');
    if(!current(card,uid,lang)||JSON.stringify(fresh.rows)!==expected||filter.value!==chosen)throw Error('REPORT_CHANGED');
    const data=selected();if(!data.length)throw Error('NO_DATA');
    const table=[...data,[t('الإجمالي','Total'),data.reduce((n,v)=>n+v[1],0)]];
    if(print)lmPrintShow(w,title(),[{headers:headers(),rows:table}],fresh.access);
    else{
     if(!window.XLSX)throw Error('EXCEL_UNAVAILABLE');
     const sheet=XLSX.utils.aoa_to_sheet([headers(),...table]);sheet['!cols']=[{wch:40},{wch:20}];
     const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Workforce');XLSX.writeFile(book,'workforce-summary.xlsx');
    }
   }catch(_){if(w&&!w.closed)w.close();if(current(card,uid,lang)){clear();msg.textContent=t('تعذر التصدير. أعد تحميل التقرير والتحقق من الصلاحيات.','Export unavailable. Reload the report and check permissions.');}}
   finally{if(current(card,uid,lang)){loadBtn.disabled=false;filter.disabled=!ready;draw();}}
  }
  const loadBtn=button(t('عرض التقرير','Show report'),load,'primary'),preview=button(t('معاينة وطباعة','Preview and print'),()=>output(true)),excel=button(t('تصدير Excel','Export Excel'),()=>output(false));
  preview.disabled=excel.disabled=true;filter.onchange=draw;controls.append(filter,loadBtn,preview,excel);card.append(controls,results);
  const more=element('div','flex flex-wrap gap-3 mt-3');card.append(more);
  link(card,more,msg,{page:'employees',ar:'فتح قائمة الموظفين والتقارير التفصيلية',en:'Open employee list and detailed reports',onOpen:()=>{if(activeEmployeeCode!==null)backToEmployeesList();}});
 }
 const prior=lmReportsCenter;
 lmReportsCenter=function(){
  prior();const root=document.getElementById('hr-reports-view');if(!root||!portalAuth.currentUser||!visible('reports'))return;
  const subtitle=root.querySelector(':scope > p');if(subtitle)subtitle.textContent=t('التقارير والسجلات المعتمدة حسب صلاحيات الحساب','Reports and registers available to your account');
  group(root,0,[
   {page:'attendance',ar:'فتح تقرير الحضور والانصراف',en:'Open attendance report',onOpen:()=>{if(portalIsAdmin()){select('attendance','records');lmAttMode('report');}}},
   {page:'attendance',ar:'فتح تقارير حركات بوابة الأمن',en:'Open security gate movement reports',admin:true,onOpen:()=>select('attendance','gate')}
  ]);
  group(root,1,[
   {page:'leave-balances',module:'leave',ar:'فتح تقرير أرصدة الإجازات',en:'Open leave balance report',onOpen:()=>{if(portalIsAdmin())lmLeaveOpenFullReport();}},
   {page:'leave-balances',module:'leave',ar:'فتح التسويات العادية',en:'Open ordinary settlements',admin:true,onOpen:()=>{lmLeaveOpenFullReport();lm12OpenOrdinaryReport();}},
   {page:'leave-balances',module:'leave',ar:'فتح تسويات المعاش ونهاية الخدمة',en:'Open retirement and end-of-service settlements',admin:true,onOpen:()=>{lmLeaveOpenFullReport();lm12OpenSpecialReport();}}
  ]);
  workforce(root);
  group(root,5,[{page:'administrative-decisions',module:'decisions',ar:'فتح سجل القرارات والطباعة',en:'Open decision register and print',onOpen:()=>select('administrative-decisions','register')}]);
  const clinic=root.querySelector('[data-lm-report-group="6"]');if(clinic){clinic.querySelector('p.opacity-70')?.remove();note(clinic,'تقارير العيادة غير متاحة حتى تفعيل سجلها وصلاحياتها.','Clinic reports are unavailable until its records and permissions are enabled.');}
  group(root,7,[
   {page:'dashboard',ar:'فتح لوحة المؤشرات',en:'Open dashboard'},
   {page:'bradford',ar:'فتح مؤشر تكرار الغياب (Bradford)',en:'Open Bradford absence indicator'},
   {page:'appraisal',ar:'فتح مؤشرات تقييم الأداء',en:'Open performance indicators'}
  ]);
 };
})();
