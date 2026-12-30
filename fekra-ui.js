/* FEKRA UI: visual semantics only; never changes authorizations, handlers or stored values. */
(function(global){
 'use strict';
 const doc=global.document;
 const closed='#hr-dashboard-view,#employees-list-view,#employee-profile-view,#hr-payroll-view,#hr-notifications-view,#hr-attendance-view,#hr-administrative-decisions-view,#hr-disciplinary-view,#hr-reports-view,#hr-leave-balances-view,#lm12-settlement-report,#lm-final-settlement,.lm15-legacy-overlay,#gate,#add-employee-modal,#confirm-modal,#fahd-dialog,.fahd-create-workspace,.lm-tools-dialog,.lm-disc-dialog,.fekra-sr,.lm25-modal,[role="dialog"],dialog';
 const standard='.portal-action-btn,.portal-ghost-btn,.portal-danger-btn,.lm-disc-btn,.lm-pw-btn,.lm-tool-btn,.fekra-sr-primary';
 const clean=s=>String(s||'').normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/^[\s✓✔✕×+−•]+/,'').trim().toLowerCase();
 // Intentionally use action verbs, not colors or status badges; never infer from "pending approval".
 function semantic(label){
  const v=clean(label);
  if(/^(?:إلغاء|الغاء|رفض|حذف|إبطال|ابطال|إيقاف|ايقاف|استبعاد|مسح)(?:\s|$)|^(?:cancel|reject|delete|remove|revoke|void|discard|clear)(?:\s|$)/i.test(v))return 'danger';
  if(/^(?:اعتماد|إعتماد|تأكيد|تاكيد|موافقة|قبول|حفظ|إرسال|ارسال|تسجيل|تنفيذ|إقفال|اقفال|إضافة|اضافة|نشر|رفع|استعادة|تجديد|احتساب|احسب)(?:\s|$)|^(?:approve|confirm|accept|save|submit|send|record|execute|publish|add|restore|renew|calculate|close shift)(?:\s|$)/i.test(v))return 'primary';
  if(/^(?:إغلاق|اغلاق|رجوع|عودة|معاينة|طباعة|بحث|تحديث|مراجعة|فتح|عرض|تصدير|تنزيل|اختيار|تحديد|استيراد)(?:\s|$)|^(?:close|back|preview|print|search|refresh|review|open|show|export|download|select|import)(?:\s|$)/i.test(v))return 'secondary';
  return '';
 }
 function classify(b){
  if(!b.matches('button,input[type=button],input[type=submit]'))return;
  if(b.closest('.lm-date-pop,#lm-pay-month-dialog,.lm-date-trigger,.menu,.fekra-sr-tabs,.fahd-tabs,.lm-ut-existing,.lm-effects-pager,.lm-sheet-pagination,.lc-shell,[role=tablist]')||b.matches('[role=tab],[aria-selected],[aria-pressed],.action,.lm-ut-button,.lm-wage-fab,.lm-tool-close,.fekra-ui-primary,.fekra-ui-danger,.fekra-ui-secondary,[data-fekra-ui-fixed]'))return;
  if(!b.closest(closed)&&!b.matches(standard))return;
  const label=b.getAttribute('aria-label')||b.value&&b.tagName==='INPUT'&&b.value||b.textContent;
  const key=semantic(label);
  // Explicit danger class wins; otherwise recognized action labels take precedence over legacy color classes.
  const tone=b.matches('.portal-danger-btn,.lm-disc-btn--danger,#fahd-dialog-no')||key==='danger'?'danger':b.matches('.portal-action-btn,.lm-disc-btn--primary,.lm-pw-primary,.lm-tool-primary,.fekra-sr-primary,#fahd-dialog-yes,#roster-save,#visit-send')||key==='primary'?'primary':key|| (b.matches(standard+',.roster-command')?'secondary':'');
  if(tone){if(b.dataset.fekraTone!==tone)b.dataset.fekraTone=tone;}else if(b.hasAttribute('data-fekra-tone'))b.removeAttribute('data-fekra-tone');
 }
 function scan(root){if(root.nodeType===1&&root.matches('button,input[type=button],input[type=submit]'))classify(root);root.querySelectorAll?.('button,input[type=button],input[type=submit]').forEach(classify);}
 function start(){scan(doc.body);new MutationObserver(records=>{
  const roots=new Set();for(const r of records){if(r.type==='characterData'){const b=r.target.parentElement?.closest('button');if(b)roots.add(b);}else if(r.type==='attributes'){if(r.target.matches('button,input[type=button],input[type=submit]'))roots.add(r.target);}else{const b=r.target.closest?.('button');if(b)roots.add(b);for(const n of r.addedNodes)if(n.nodeType===1)roots.add(n);}}
  for(const n of roots)if(n.isConnected)scan(n);
 }).observe(doc.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','aria-label','value']});}
 function language(){try{if(typeof currentLang!=='undefined')return currentLang==='en'?'en':'ar';}catch(_){}return doc.documentElement.lang==='en'?'en':'ar';}
 let pendingMessage=null;
 function message(text,{ask=false,field=null,fields=[],title='',lang=language()}={}){
  // A second concurrent confirmation is declined, never implicitly approved.
  if(pendingMessage)return Promise.resolve(false);
  return new Promise(resolve=>{
   const ar=lang!=='en',t=(a,b)=>ar?a:b,previous=doc.activeElement;
   const d=doc.createElement('dialog');d.className='fekra-ui-message';d.dir=ar?'rtl':'ltr';d.setAttribute('aria-labelledby','fekra-ui-message-title');
   const head=doc.createElement('h2');head.id='fekra-ui-message-title';head.textContent=title||t('رسالة النظام','System message');
   const body=doc.createElement('p');body.className='fekra-ui-message-body';body.textContent=String(text??'');
   const actions=doc.createElement('div');actions.className='fekra-ui-message-actions';
   let input=null,feedback=null,finished=false;const extra=[];
   const finish=result=>{if(finished)return;finished=true;pendingMessage=null;if(d.open)d.close();d.remove();if(previous?.isConnected)previous.focus();resolve(result);};
   const button=(label,tone,handler)=>{const b=doc.createElement('button');b.type='button';b.className='fekra-ui-'+tone;b.textContent=label;b.onclick=handler;actions.append(b);return b;};
   if(ask)button(t('إلغاء','Cancel'),'danger',()=>finish(false));
   const yes=button(ask?t('تأكيد','Confirm'):t('حسنًا','OK'),'primary',()=>{if(field){const value=input.value.trim();if(value.length<field.min||value.length>field.max){feedback.textContent=t('اكتب من '+field.min+' إلى '+field.max+' حرفًا','Enter '+field.min+'–'+field.max+' characters');input.focus();return;}finish(value);}else finish(extra.length?extra.map(x=>x.value):true);});
   d.append(head,body);
   if(field){input=doc.createElement('input');input.type='text';input.maxLength=field.max;input.autocomplete='off';input.setAttribute('aria-label',String(text));feedback=doc.createElement('p');feedback.setAttribute('role','status');feedback.className='fekra-ui-feedback';input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();yes.click();}});d.append(input,feedback);}
   for(const label of fields){const x=doc.createElement('input');x.type='text';x.placeholder=String(label);x.setAttribute('aria-label',String(label));x.maxLength=1000;extra.push(x);d.append(x);}
   d.append(actions);doc.body.append(d);pendingMessage=d;d.addEventListener('cancel',e=>{e.preventDefault();finish(false);});d.addEventListener('close',()=>finish(false));d.showModal();(input||extra[0]||yes).focus();
  });
 }
 global.FekraUI=Object.freeze({semantic,language,message,confirm:(text,lang)=>message(text,{ask:true,lang})});
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',start);else start();
})(window);
/* Portal calendar: custom day/month/year chooser. Native values and form constraints stay intact. */
(function(){
 let active=null,trigger=null;
 const nativeMode=input=>input.dataset.lmCalendar==='year'||input.hasAttribute('data-year')||input.id==='lm-raise-year'?'year':input.type==='month'?'month':input.type==='date'||input.classList.contains('lm25-calendar-value')?'date':null;
 const iso=v=>/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(v||''));
 const dateCandidate=key=>/(?:تاريخ|date|dob|birth|hire|joining|expiry|expiration)/i.test(key)&&!/(?:تاريخ.*(رقم|عدد)|update|created|modified|timestamp)/i.test(key);
 const modeOf=input=>nativeMode(input)||(input.closest('#fahd-fields')&&dateCandidate(input.dataset.fahdKey||input.name||input.id||'')&&(!input.value||iso(input.value))?'date':null);
 const editable=input=>!input.disabled&&(!input.readOnly||input.classList.contains('lm25-calendar-value'));
 const permitted=(input,val,mode)=>{const valid=mode==='year'?/^\d{4}$/.test(val):mode==='month'?/^\d{4}-(0[1-9]|1[0-2])$/.test(val):iso(val);return valid&&(!input.min||val>=input.min)&&(!input.max||val<=input.max);};
 function close(restore=false){if(active){active.remove();active=null;}if(trigger){trigger.setAttribute('aria-expanded','false');if(restore&&trigger.isConnected)trigger.focus();trigger=null;}}
 function show(input,button){
  if(!editable(input))return;const mode=modeOf(input);if(!mode)return;
  if(active&&trigger===button){close(true);return;}close();
  const ar=FekraUI.language()!=='en',t=(a,b)=>ar?a:b,pop=document.createElement('div');pop.className='lm-date-pop';pop.dir=ar?'rtl':'ltr';pop.setAttribute('role','dialog');pop.setAttribute('aria-label',mode==='year'?t('اختيار السنة','Choose year'):mode==='month'?t('اختيار الشهر','Choose month'):t('اختيار التاريخ','Choose date'));
  const todayParts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'numeric',day:'numeric'}).formatToParts().map(p=>[p.type,p.value]));const now=new Date(+todayParts.year,+todayParts.month-1,+todayParts.day,12),chosen=String(input.value||''),bound=v=>/^\d{4}/.test(v||'')?Number(String(v).slice(0,4)):null;
  const min=bound(input.min)??1900,max=bound(input.max)??2200;
  let year=Math.max(min,Math.min(max,bound(chosen)??now.getFullYear())),month=mode!=='year'&&/^\d{4}-\d{2}/.test(chosen)?Math.max(0,Math.min(11,+chosen.slice(5,7)-1)):now.getMonth(),yearPage=year-((year-min)%12);
  const months=ar?['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']:['January','February','March','April','May','June','July','August','September','October','November','December'];
  const week=ar?['ح','ن','ث','ر','خ','ج','س']:['Su','Mo','Tu','We','Th','Fr','Sa'];
  const pad=n=>String(n).padStart(2,'0'),ym=()=>String(year)+'-'+pad(month+1),value=day=>mode==='year'?String(year):mode==='month'?ym():ym()+'-'+pad(day);
  function select(val){if(val!==''&&!permitted(input,val,mode)||val===''&&input.required||!editable(input))return;input.value=val;close(true);input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}
  function buttonOf(label,fn,cls='',aria=''){const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;if(aria)b.setAttribute('aria-label',aria);b.onclick=fn;return b;}
  function draw(){
   pop.replaceChildren();const top=document.createElement('div');top.className='lm-date-top';
   const move=n=>{if(mode==='year')yearPage+=n*12;else if(mode==='month')year+=n;else{month+=n;if(month<0){month=11;year--;}if(month>11){month=0;year++;}}draw();};
   const prev=buttonOf('‹',()=>move(-1),'',t('السابق','Previous')),next=buttonOf('›',()=>move(1),'',t('التالي','Next'));
   prev.disabled=mode==='year'?yearPage<=min:mode==='month'?year<=min:year<=min&&month===0;next.disabled=mode==='year'?yearPage+12>max:mode==='month'?year>=max:year>=max&&month===11;
   if(mode==='year'){const title=document.createElement('strong');title.textContent=yearPage+' – '+Math.min(yearPage+11,max);top.append(prev,title,next);}
   else{
    const y=document.createElement('select');y.setAttribute('aria-label',t('السنة','Year'));for(let n=min;n<=max;n++){const o=document.createElement('option');o.value=n;o.textContent=n;o.selected=n===year;y.append(o);}y.onchange=()=>{year=+y.value;draw();};
    if(mode==='date'){const m=document.createElement('select');m.setAttribute('aria-label',t('الشهر','Month'));months.forEach((name,i)=>{const o=document.createElement('option');o.value=i;o.textContent=name;o.selected=i===month;m.append(o);});m.onchange=()=>{month=+m.value;draw();};top.append(prev,m,y,next);}else top.append(prev,y,next);
   }
   pop.append(top);const grid=document.createElement('div');grid.className='lm-date-grid'+(mode==='date'?'':' lm-date-period-grid');
   function cell(name,val,isToday){const b=buttonOf(name,()=>select(val),'lm-date-day');b.disabled=!permitted(input,val,mode);if(val===chosen){b.classList.add('is-selected');b.setAttribute('aria-pressed','true');}else b.setAttribute('aria-pressed','false');if(isToday)b.classList.add('is-today');grid.append(b);}
   if(mode==='year'){for(let n=yearPage;n<=Math.min(yearPage+11,max);n++)cell(n,String(n),n===now.getFullYear());}
   else if(mode==='month'){months.forEach((name,i)=>cell(name,year+'-'+pad(i+1),year===now.getFullYear()&&i===now.getMonth()));}
   else{
    week.forEach(w=>{const el=document.createElement('span');el.className='lm-date-weekday';el.textContent=w;grid.append(el);});
    const first=new Date(year,month,1).getDay(),total=new Date(year,month+1,0).getDate();for(let i=0;i<first;i++)grid.append(document.createElement('span'));
    for(let day=1;day<=total;day++)cell(day,value(day),year===now.getFullYear()&&month===now.getMonth()&&day===now.getDate());
   }
   pop.append(grid);const footer=document.createElement('div');footer.className='lm-date-footer';
   const today=mode==='year'?String(now.getFullYear()):now.getFullYear()+'-'+pad(now.getMonth()+1)+(mode==='date'?'-'+pad(now.getDate()):'');
   const clear=buttonOf(t('مسح','Clear'),()=>select(''),'fekra-ui-danger'),current=buttonOf(mode==='year'?t('السنة الحالية','Current year'):mode==='month'?t('الشهر الحالي','Current month'):t('اليوم','Today'),()=>select(today),'fekra-ui-primary'),cancel=buttonOf(t('إغلاق','Close'),()=>close(true),'fekra-ui-secondary');
   clear.disabled=input.required;current.disabled=!permitted(input,today,mode);footer.append(clear,current,cancel);pop.append(footer);
  }
  draw();const modal=input.closest('dialog[open]');if(modal){modal.append(pop);if(typeof pop.showPopover==='function'){pop.setAttribute('popover','manual');pop.style.margin='0';pop.style.inset='auto';pop.showPopover();}}else document.body.append(pop);
  active=pop;trigger=button;button.setAttribute('aria-expanded','true');const r=button.parentElement.getBoundingClientRect(),left=Math.min(Math.max(12,r.left),Math.max(12,window.innerWidth-pop.offsetWidth-12));let top=r.bottom+6;if(top+pop.offsetHeight>window.innerHeight-8)top=Math.max(8,r.top-pop.offsetHeight-6);pop.style.left=left+'px';pop.style.top=top+'px';(pop.querySelector('.is-selected:not(:disabled)')||pop.querySelector('button:not(:disabled)'))?.focus();
 }
 const attached=new WeakMap();
 function attach(input){
  const mode=modeOf(input);if(!mode)return;let state=attached.get(input);
  if(state&&input.parentElement===state.wrap){if(state.btn.disabled===editable(input))state.btn.disabled=!editable(input);state.btn.setAttribute('aria-label',mode==='year'?'Choose year / اختيار السنة':mode==='month'?'Choose month / اختيار الشهر':'Choose date / اختيار التاريخ');return;}
  const wrap=document.createElement('span');wrap.className='lm-date-shell';input.parentNode.insertBefore(wrap,input);wrap.append(input);const btn=document.createElement('button');btn.type='button';btn.className='lm-date-trigger';btn.textContent='▦';btn.setAttribute('aria-haspopup','dialog');btn.setAttribute('aria-expanded','false');btn.onclick=e=>{e.preventDefault();show(input,btn);};wrap.append(btn);attached.set(input,{wrap,btn});
  btn.disabled=!editable(input);btn.setAttribute('aria-label',mode==='year'?'Choose year / اختيار السنة':mode==='month'?'Choose month / اختيار الشهر':'Choose date / اختيار التاريخ');
  input.setAttribute('tabindex','-1');wrap.addEventListener('click',e=>{if(e.target===wrap){e.preventDefault();show(input,btn);}});
  if(!state){input.addEventListener('click',e=>{e.preventDefault();const b=attached.get(input)?.btn;if(b&&!b.disabled)show(input,b);});input.addEventListener('focus',()=>{const b=attached.get(input)?.btn;if(b&&!b.disabled)b.focus();});input.addEventListener('keydown',e=>{e.preventDefault();if(['Enter',' ','ArrowDown'].includes(e.key)){const b=attached.get(input)?.btn;if(b&&!b.disabled)show(input,b);}});}
 }
 function scan(){document.querySelectorAll('input[type="date"],input[type="month"],input[data-lm-calendar="year"],input[data-year],#lm-raise-year,input.lm25-calendar-value,#fahd-fields input[data-fahd-key]').forEach(attach);if(active&&!trigger?.isConnected)close();}
 document.addEventListener('click',e=>{if(active&&!active.contains(e.target)&&!e.target.closest('.lm-date-shell'))close();},true);
 document.addEventListener('keydown',e=>{if(active&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close(true);}},true);window.addEventListener('resize',()=>close());window.addEventListener('scroll',e=>{if(active&&!active.contains(e.target))close();},true);
 function start(){scan();new MutationObserver(scan).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['type','data-lm-calendar','disabled','readonly']});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();


