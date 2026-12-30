/* FEKRA – independent shift handover reports. Source ledgers are read-only here. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FekraSecurityReport=api;})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const H=3600000, KEYS=['employees','managers','rosters','transport','visits'];
 const ROUTES=['البلاشون (منيا القمح)','الزقازيق','العاشر من رمضان','بردين','مسطرد','الدقى 1','الدقى 2','كفر طحا','قويسنا 1','قويسنا 2 (بنها)','الهرم','المؤسسة 1','المؤسسة 2','أبو كبير','مشتول','أبو حماد','عين شمس','رمسيس','العزيزية'];
 const CATEGORIES={employees:['حضور وانصراف الموظفين','Employee movements'],managers:['حضور وانصراف المديرين','Manager movements'],rosters:['الكشوف اليدوية','Manual rosters'],transport:['خطوط النقل','Transport routes'],visits:['الزيارات','Visitors']};
 const PATHS={directory:'security_directory',movements:'security_movements',rosters:'security_roster_requests',visits:'security_visits'};
 const parts=n=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(n),g=k=>p.find(x=>x.type===k).value;return {day:g('year')+'-'+g('month')+'-'+g('day'),time:g('hour')+':'+g('minute')};};
 function wall(day,time){if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!['09:00','21:00'].includes(time))throw Error('INVALID_SHIFT');const n=Date.parse(day+'T'+time+':00Z');const candidates=[2,3].map(h=>n-h*H).filter(x=>Number.isFinite(x)&&parts(x).day===day&&parts(x).time===time);if(candidates.length!==1)throw Error('INVALID_SHIFT');return candidates[0];}
 function addDay(day,delta){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10);}
 function shiftAt(n){if(!Number.isFinite(n))return null;const p=parts(n);return p.time>='21:00'?wall(p.day,'21:00'):p.time>='09:00'?wall(p.day,'09:00'):wall(addDay(p.day,-1),'21:00');}
 function shiftEnd(start){const p=parts(start);return p.time==='09:00'?wall(p.day,'21:00'):wall(addDay(p.day,1),'09:00');}
 const validTime=n=>Number.isFinite(n)&&n>0;
 function validMarker(m,start){return !!m&&m.shiftStart===start&&validTime(m.at)&&validTime(m.reviewedThrough)&&m.reviewedThrough>=start&&m.reviewedThrough<shiftEnd(start)&&m.reviewedThrough<=m.at&&typeof m.actorCode==='string'&&KEYS.every(k=>m.reviews?.[k]?.reviewed===true&&typeof m.reviews[k].note==='string');}
 const sorted=rows=>rows.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
 function build(data,start,cutoff){const end=shiftEnd(start),out=Object.fromEntries(KEYS.map(k=>[k,{original:[],supplement:[]}]));
  const add=(k,r)=>{if(validTime(r.at)&&r.at>=start&&r.at<end)out[k][r.at<=cutoff?'original':'supplement'].push(r);};
  const directory=data.directory||{};
  for(const [code,rec] of Object.entries(data.movements||{}))for(const [id,e] of Object.entries(rec?.events||{})){if(!e||!['in','out'].includes(e.action))continue;const person=directory[code]||{};add((typeof e.isManager==='boolean'?e.isManager:person.isManager===true)?'managers':'employees',{id:code+'/'+id,at:e.at,code,name:String(person.name||code),action:e.action,actor:String(e.actorCode||'—')});}
  for(const [code,rec] of Object.entries(data.rosters||{}))for(const [id,e] of Object.entries(rec||{})){if(!e||!['in','out'].includes(e.action))continue;add('rosters',{id:code+'/'+id,at:e.at,reportedAt:e.reportedAt,code,name:String(directory[code]?.name||code),action:e.action,actor:String(e.actorCode||'—'),reason:String(e.reason||'')});}
  for(const [route,record] of Object.entries(data.transport||{}))for(const [action,e] of Object.entries(record||{})){if(!e||!['in','out'].includes(action)||!Number.isInteger(e.count)||e.count<0||e.count>999||e.shiftStart!==start)continue;const i=Number(route.replace(/^route_/ ,''))-1;add('transport',{id:route+'/'+action,at:e.at,name:ROUTES[i]||route,action,count:e.count,actor:String(e.actorCode||'—')});}
  for(const [code,rec] of Object.entries(data.visits||{}))for(const [id,e] of Object.entries(rec||{})){if(!e)continue;add('visits',{id:code+'/'+id,at:e.createdAt,code,name:String(directory[code]?.name||code),visitor:String(e.visitorName||''),company:String(e.company||''),reason:String(e.reason||''),location:String(e.location||''),response:['approved','rejected','waiting'].includes(e.response?.status)?e.response.status:'pending',actor:String(e.actorCode||'—')});}
  for(const k of KEYS){sorted(out[k].original);sorted(out[k].supplement);}return out;
 }
 function summary(rows){return {total:rows.length,ins:rows.filter(r=>r.action==='in').length,outs:rows.filter(r=>r.action==='out').length,inPassengers:rows.filter(r=>r.action==='in').reduce((n,r)=>n+(r.count||0),0),outPassengers:rows.filter(r=>r.action==='out').reduce((n,r)=>n+(r.count||0),0)};}
 const fingerprint=(model,k)=>JSON.stringify(model[k]?.original||[]);
 function mount(host,opts){
  const doc=host.ownerDocument,db=opts.db,lang=opts.lang==='en'?1:0,t=(ar,en)=>lang?en:ar,E=(tag,cls='',value)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;};
  const category=k=>CATEGORIES[k][lang],alive=()=>host.isConnected&&opts.isAlive()&&opts.canRead(), now=()=>opts.now(),canClose=()=>!opts.readOnly&&opts.canClose()&&alive();
  const fmt=n=>validTime(n)?new Date(n).toLocaleString(lang?'en-GB':'ar-EG',{timeZone:'Africa/Cairo',hour12:false}):'—';
  const action=v=>v==='in'?t('حضور','In'):t('انصراف','Out');
  const noteLimit=1000;
  const root=E('section','fekra-sr'),head=E('h3','',t('تقارير وردية الأمن','Security shift reports')),bar=E('div','fekra-sr-controls'),date=E('input'),shift=E('select'),reload=E('button','',t('تحديث التقارير','Refresh reports')),status=E('p','fekra-sr-status'),nav=E('div','fekra-sr-tabs'),content=E('div','fekra-sr-content'),footer=E('div','fekra-sr-footer'),close=E('button','fekra-sr-primary',t('إقفال الوردية ورفع التقارير','Close shift and submit reports'));
  date.type='date';date.setAttribute('aria-label',t('تاريخ بداية الوردية','Shift start date'));shift.setAttribute('aria-label',t('بداية الوردية','Shift start'));
  for(const [v,label] of [['09:00',t('9 صباحاً','9 AM')],['21:00',t('9 مساءً','9 PM')]]){const o=E('option','',label);o.value=v;shift.append(o);}
  reload.type=close.type='button';bar.append(date,shift,reload);status.setAttribute('role','status');const progress=E('p','fekra-sr-info');footer.append(progress,close);root.append(head,bar,status,nav,content,footer);host.replaceChildren(root);
  if(!doc.getElementById('fekra-sr-style')){const css=E('style');css.id='fekra-sr-style';css.textContent=`.fekra-sr{margin-block:12px 20px;min-width:0;color:inherit}.fekra-sr h3{color:#7dd3fc;font-weight:700;font-size:17px;margin:0 0 12px}.fekra-sr h4{font-weight:700;margin:12px 0 8px}.fekra-sr-controls,.fekra-sr-tabs,.fekra-sr-footer,.fekra-sr-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}.fekra-sr button,.fekra-sr input,.fekra-sr select,.fekra-sr textarea{font:inherit;color:inherit;background:var(--panel-bg,#15243a);border:1px solid #34506b;border-radius:8px;padding:8px 11px}.fekra-sr button:disabled{opacity:.5;cursor:not-allowed}.fekra-sr button[aria-selected=true],.fekra-sr .fekra-sr-primary{background:#176f9e;color:#fff;border-color:#38bdf8}.fekra-sr .fekra-sr-wrap{overflow:auto;max-height:48vh;border:1px solid #34506b;border-radius:9px;margin:8px 0}.fekra-sr table{width:100%;border-collapse:collapse;text-align:start;white-space:normal}.fekra-sr th,.fekra-sr td{text-align:start;padding:8px 10px;border-bottom:1px solid #34506b;overflow-wrap:anywhere}.fekra-sr th{background:#172d46;color:#e2e8f0}.fekra-sr-status,.fekra-sr-info{font-size:13px;color:#94a3b8;white-space:pre-wrap}.fekra-sr-status[data-error=true]{color:#fca5a5}.fekra-sr textarea{display:block;width:100%;min-height:74px;resize:vertical;margin:7px 0}.fekra-sr .fekra-sr-review{display:flex;gap:8px;align-items:center;margin-top:8px}.fekra-sr-review input{width:17px;height:17px}.fekra-sr-footer .fekra-sr-primary{min-height:40px}.fekra-sr-supplement{border-inline-start:3px solid #eab308;padding-inline-start:10px}.fekra-sr .fekra-sr-badge{font-weight:700;color:#86efac}.fekra-sr .fekra-sr-note{white-space:pre-wrap;overflow-wrap:anywhere}`;doc.head.append(css);}
  let selected='employees',start=null,marker=null,model=null,baseline=null,cutoff=null,busy=false,sequence=0,draft=blank(),initial=false;
  function blank(){return Object.fromEntries(KEYS.map(k=>[k,{note:'',reviewed:false}]));}
  const tell=(msg,error=false)=>{status.textContent=msg;status.dataset.error=String(error);};
  function selectDefault(){const s=shiftAt(now());if(s===null)return false;const p=parts(s);date.value=p.day;shift.value=p.time;return true;}
  function requested(){return wall(date.value,shift.value);}
  function editable(){return canClose()&&!marker&&model!==null&&start!==null&&now()>=start&&now()-start<=48*H&&!busy;}
  function updateClose(){close.hidden=!!opts.readOnly||!!marker;close.disabled=!editable()||!KEYS.every(k=>draft[k].reviewed);date.disabled=shift.disabled=reload.disabled=busy;progress.hidden=!!marker||!!opts.readOnly;progress.textContent=t('تمت مراجعة ','Reviewed ')+KEYS.filter(k=>draft[k].reviewed).length+' / 5';}
  function freshCutoff(s){return Math.min(shiftEnd(s)-1,Math.max(s,Math.floor(now()-1000)));}
  async function loadRaw(s){const entries=Object.entries(PATHS),all=await Promise.all([...entries.map(([,p])=>db.ref(p).once('value')),db.ref('security_transport_movements/'+s).once('value'),db.ref('security_shift_reports/'+s).once('value')]);const data=Object.fromEntries(entries.map(([k],i)=>[k,all[i].val()||{}]));data.transport=all[entries.length].val()||{};const m=all[entries.length+1].val();if(m&&!validMarker(m,s))throw Error('INVALID_REPORT');return {data,marker:m||null};}
  async function load({keep=true}={}){
   if(!alive()||busy)return;
   let s;try{s=requested();if(s>now())throw Error('FUTURE');}catch(e){model=null;baseline=null;marker=null;draft=blank();start=null;draw();tell(t('اختر وردية بدأت بالفعل وتوقيتاً صحيحاً.','Choose a valid shift that has started.'),true);return;}
   if(start!==s||!keep){draft=blank();model=null;baseline=null;marker=null;}start=s;
   const seq=++sequence;busy=true;updateClose();tell(t('جارٍ تحميل السجلات الأصلية...','Loading source records...'));
   try{const through=freshCutoff(s),raw=await loadRaw(s);if(!alive()||seq!==sequence)return;marker=raw.marker;cutoff=marker?marker.reviewedThrough:through;const next=build(raw.data,s,cutoff);
    if(model&&!marker)for(const k of KEYS)if(fingerprint(model,k)!==fingerprint(next,k))draft[k].reviewed=false;
    model=next;baseline=next;if(marker)draft=Object.fromEntries(KEYS.map(k=>[k,{note:marker.reviews[k].note,reviewed:true}]));
    tell(marker?t('تم رفع الوردية بواسطة كود ','Shift submitted by code ')+marker.actorCode+' | '+fmt(marker.at)+' | '+t('حتى ','Reviewed through ')+fmt(marker.reviewedThrough):t('لم تُرفع الوردية بعد — راجع كل تقرير ثم أكد المراجعة.','Not submitted — review each report and confirm review.'));
   }catch(e){if(alive()&&seq===sequence){model=null;baseline=null;marker=null;tell(t('تعذر تحميل أحد السجلات أو التقرير. راجع صلاحيات الحضور والزيارات والتقارير وقواعد Firebase ثم أعد التحديث.','A source or report could not be loaded. Check attendance, visitor and report permissions and Firebase rules, then refresh.'),true);}}
   finally{if(seq===sequence){busy=false;if(alive()){draw();updateClose();}}}
  }
  function tableFor(rows,k,target,doc2=doc){
   const mk=(tag,value)=>{const e=doc2.createElement(tag);if(value!==undefined)e.textContent=value;return e;};
   if(!rows.length){target.append(mk('p',t('لا توجد حركات.','No records.')));return;}
   const table=mk('table'),thead=mk('thead'),tr=mk('tr'),tbody=mk('tbody');
   const list=k==='transport'?[['الخط','Route'],['الحركة','Movement'],['عدد المستقلين','Passengers'],['وقت السيرفر','Server time'],['المسجل','Operator']]:k==='visits'?[['الزائر','Visitor'],['الجهة','Company'],['الموظف','Employee'],['الغرض','Reason'],['الموقع','Location'],['وقت الطلب','Requested'],['الحالة الحالية','Current status'],['المسجل','Operator']]:k==='rosters'?[['الكود','Code'],['الموظف','Employee'],['الحركة','Movement'],['وقت الكشف','Reported time'],['وقت التسجيل','Recorded'],['المسجل','Operator'],['السبب','Reason']]:[['الكود','Code'],['الموظف','Employee'],['الحركة','Movement'],['وقت السيرفر','Server time'],['المسجل','Operator']];
   for(const h of list)tr.append(mk('th',h[lang]));thead.append(tr);
   for(const r of rows){const row=mk('tr'),v=k==='transport'?[r.name,action(r.action),r.count,fmt(r.at),r.actor]:k==='visits'?[r.visitor,r.company,r.code+' — '+r.name,r.reason,r.location,fmt(r.at),({approved:t('موافقة','Approved'),rejected:t('رفض','Rejected'),waiting:t('انتظار','Waiting'),pending:t('في انتظار الرد','Pending')})[r.response],r.actor]:k==='rosters'?[r.code,r.name,action(r.action),fmt(r.reportedAt),fmt(r.at),r.actor,r.reason]:[r.code,r.name,action(r.action),fmt(r.at),r.actor];for(const x of v)row.append(mk('td',String(x)));tbody.append(row);}
   table.append(thead,tbody);target.append(table);
  }
  function summaryText(k,rows){const v=summary(rows);let s=t('عدد الحركات: ','Records: ')+v.total;if(k!=='visits')s+=' | '+t('حضور: ','In: ')+v.ins+' | '+t('انصراف: ','Out: ')+v.outs;if(k==='transport')s+=' | '+t('ركاب الحضور: ','Arriving passengers: ')+v.inPassengers+' | '+t('ركاب الانصراف: ','Departing passengers: ')+v.outPassengers;return s;}
  function drawReport(k,target,doc2=doc){const mk=(tag,value,cls='')=>{const e=doc2.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e;};
   const r=model[k];target.append(mk('p',summaryText(k,r.original),'fekra-sr-info'));const wrap=mk('div',undefined,'fekra-sr-wrap');tableFor(r.original,k,wrap,doc2);target.append(wrap);
   if(marker||r.supplement.length){const supplement=mk('div',undefined,'fekra-sr-supplement');supplement.append(mk('h4',t('ملحق — حركات بعد وقت المراجعة','Supplement — after review cutoff')),mk('p',summaryText(k,r.supplement),'fekra-sr-info'));const w=mk('div',undefined,'fekra-sr-wrap');tableFor(r.supplement,k,w,doc2);supplement.append(w);target.append(supplement);}
   if(k==='employees'||k==='managers')target.append(mk('p',t('الأسماء والتصنيف حسب دليل الموظفين الحالي؛ أكواد الحركات وتوقيتها من السجل الأصلي.','Names and classification use the current directory; codes and timestamps are from the original ledger.'),'fekra-sr-info'));
   if(k==='rosters')target.append(mk('p',t('هذه كشوف مسجلة للمراجعة وليست بصمات معتمدة.','These are submitted rosters, not approved punches.'),'fekra-sr-info'));
   if(k==='visits')target.append(mk('p',t('طلبات الزيارة حسب وقت تسجيلها؛ حالة الرد المعروضة هي الحالية وقد تتغير بعد الرفع.','Visitor requests are selected by creation time; the displayed response is current and may change after submission.'),'fekra-sr-info'));
  }
  function printReport(k){
   if(!alive()||!model)return;
   const w=doc.defaultView.open('','_blank');if(!w){tell(t('اسمح بالنوافذ المنبثقة للمعاينة والطباعة.','Allow popups for print preview.'),true);return;}
   const d=w.document;d.title=category(k);d.documentElement.lang=lang?'en':'ar';d.documentElement.dir=lang?'ltr':'rtl';d.body.replaceChildren();
   const style=d.createElement('style');style.textContent='body{font:14px Arial,sans-serif;color:#142b47;margin:24px}header{display:flex;align-items:center;gap:16px;border-bottom:2px solid #176f9e;padding-bottom:12px;margin-bottom:16px}img{width:65px;height:65px;object-fit:contain}h1{font-size:19px}h2{font-size:16px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #a8bbc9;padding:7px;text-align:start;overflow-wrap:anywhere}th{background:#e8f1f8}thead{display:table-header-group}tr{break-inside:avoid}.fekra-sr-note{white-space:pre-wrap}.fekra-sr-supplement{margin-top:20px}@page{margin:12mm}@media print{button{display:none}body{margin:0}}';d.head.append(style);
   const h=d.createElement('header'),img=d.createElement('img'),title=d.createElement('h1');img.src=new URL('logo.png',doc.baseURI).href;img.alt='Lacto Misr';title.textContent=category(k);h.append(img,title);d.body.append(h);
   for(const v of [t('بداية الوردية: ','Shift start: ')+fmt(start),marker?t('رفع بواسطة: ','Submitted by: ')+marker.actorCode+' | '+fmt(marker.at)+' | '+t('حتى: ','Reviewed through: ')+fmt(marker.reviewedThrough):t('معاينة قبل الرفع — حتى ','Preview before submission — through ')+fmt(cutoff)]){const p=d.createElement('p');p.textContent=v;d.body.append(p);}
   drawReport(k,d.body,d);const note=d.createElement('p');note.className='fekra-sr-note';note.textContent=t('ملاحظات الأمن: ','Security notes: ')+(draft[k].note||'—');d.body.append(note);const btn=d.createElement('button');btn.textContent=t('طباعة','Print');btn.onclick=()=>w.print();d.body.append(btn);
  }
  function draw(){nav.replaceChildren();content.replaceChildren();updateClose();
   if(!model)return;for(const k of KEYS){const b=E('button','',category(k)+(draft[k].reviewed?' ✓':''));b.type='button';b.setAttribute('aria-selected',String(k===selected));b.onclick=()=>{selected=k;draw();};nav.append(b);}
   const k=selected,actions=E('div','fekra-sr-actions'),print=E('button','',t('معاينة وطباعة','Preview & print'));print.type='button';print.onclick=()=>printReport(k);actions.append(print);content.append(actions);drawReport(k,content);
   const label=E('label','',t('ملاحظات فرد الأمن','Security officer notes')),note=E('textarea');note.maxLength=noteLimit;note.value=draft[k].note;note.disabled=!editable();note.oninput=()=>{draft[k].note=note.value;draft[k].reviewed=false;updateClose();const b=nav.children[KEYS.indexOf(k)];if(b)b.textContent=category(k);if(check)check.checked=false;};label.append(note);content.append(label);
   let check=null;if(!opts.readOnly&&!marker){const l=E('label','fekra-sr-review'),c=E('input');check=c;c.type='checkbox';c.checked=draft[k].reviewed;c.disabled=!editable();c.onchange=()=>{draft[k].reviewed=c.checked;nav.children[KEYS.indexOf(k)].textContent=category(k)+(c.checked?' ✓':'');updateClose();};l.append(c,doc.createTextNode(t('راجعت هذا التقرير وأضفت الملاحظات اللازمة','I reviewed this report and added necessary notes')));content.append(l);}
   updateClose();
  }
  async function submit(){if(!editable()||!KEYS.every(k=>draft[k].reviewed))return;const s=start,uid=opts.uid(),code=String(opts.actorCode()||'');if(!uid||!code)return;const draftSnapshot=JSON.stringify(draft),beforeSequence=sequence;if(!doc.defaultView.FekraUI||!await doc.defaultView.FekraUI.confirm(t('تأكيد إقفال الوردية ورفع التقارير الخمسة بملاحظاتها؟','Close this shift and submit all five reports and notes?'),lang?'en':'ar'))return;if(!alive()||!editable()||uid!==opts.uid()||code!==String(opts.actorCode()||'')||start!==s||sequence!==beforeSequence||JSON.stringify(draft)!==draftSnapshot||!KEYS.every(k=>draft[k].reviewed))return;
   busy=true;draw();updateClose();const seq=++sequence;
   try{const through=freshCutoff(s),raw=await loadRaw(s);if(!alive()||!canClose()||uid!==opts.uid()||start!==s||seq!==sequence)return;if(raw.marker){marker=raw.marker;model=build(raw.data,s,marker.reviewedThrough);draft=Object.fromEntries(KEYS.map(k=>[k,{reviewed:true,note:marker.reviews[k].note}]));tell(t('سبق رفع هذه الوردية.','This shift was already submitted.'));return;}
    const next=build(raw.data,s,through);let changed=false;for(const k of KEYS)if(fingerprint(baseline,k)!==fingerprint(next,k)){draft[k].reviewed=false;changed=true;}
    model=baseline=next;cutoff=through;if(changed||!KEYS.every(k=>draft[k].reviewed)){tell(t('تغيرت بعض الحركات — أعد مراجعة التقارير التي لم تعد مؤكدة.','Some records changed; review unchecked reports again.'),true);return;}
    const reviews=Object.fromEntries(KEYS.map(k=>[k,{reviewed:true,note:String(draft[k].note).trim().slice(0,noteLimit)}]));
    await db.ref('security_shift_reports/'+s).set({shiftStart:s,reviewedThrough:through,at:opts.serverTimestamp(),actorUid:uid,actorCode:code,reviews});
    if(!alive()||uid!==opts.uid()||seq!==sequence)return;const after=await loadRaw(s);if(!alive()||seq!==sequence)return;if(!after.marker)throw Error('NOT_CONFIRMED');marker=after.marker;model=build(after.data,s,marker.reviewedThrough);draft=Object.fromEntries(KEYS.map(k=>[k,{reviewed:true,note:marker.reviews[k].note}]));tell(t('✓ تم إقفال الوردية ورفع التقارير.','✓ Shift closed and reports submitted.')+' | '+fmt(marker.at));
   }catch(e){if(alive()){tell(t('تعذر تأكيد رفع الوردية. حدّث للتحقق من السجل قبل المحاولة مجدداً.','Submission could not be confirmed. Refresh to check the ledger before retrying.'),true);model=null;baseline=null;}}
   finally{if(seq===sequence){busy=false;if(alive()){draw();updateClose();}}}
  }
  reload.onclick=()=>load();date.onchange=shift.onchange=()=>load({keep:false});close.onclick=submit;
  function activate(){if(!alive())return;if(!initial){if(!selectDefault()){tell(t('بانتظار توقيت السيرفر.','Waiting for server time.'));return;}initial=true;}return load();}
  updateClose();return {activate,refresh:load};
 }
 return {KEYS,ROUTES,parts,wall,shiftAt,shiftEnd,validMarker,build,summary,fingerprint,mount};
});
