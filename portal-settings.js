/* Personal Portal preferences. No Firebase database writes; password changes use Firebase Auth only. */
(function(root){
'use strict';
const PREFIX='fekra_portal_preferences_v1:',DEFAULTS=Object.freeze({theme:'dark',dhikr:true});
const DHIKR=Object.freeze([
 'سُبْحَانَ اللَّهِ',
 'الْحَمْدُ لِلَّهِ',
 'لَا إِلٰهَ إِلَّا اللَّهُ',
 'اللَّهُ أَكْبَرُ',
 'أَسْتَغْفِرُ اللَّهَ',
 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
 'سُبْحَانَ اللَّهِ الْعَظِيمِ',
 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
 'رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ',
 'اللَّهُمَّ اغْفِرْ لَنَا وَارْحَمْنَا',
 'لَا إِلٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
 'سُبْحَانَ اللَّهِ وَالْحَمْدُ لِلَّهِ وَلَا إِلٰهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ',
 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ',
 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
 'لَا إِلٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
 'لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
 'سُبْحَانَ اللَّهِ عَدَدَ خَلْقِهِ',
 'سُبْحَانَ اللَّهِ رِضَا نَفْسِهِ',
 'سُبْحَانَ اللَّهِ زِنَةَ عَرْشِهِ',
 'سُبْحَانَ اللَّهِ مِدَادَ كَلِمَاتِهِ',
 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنَّا',
 'اللَّهُمَّ أَعِنَّا عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ',
 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ نَسْتَغِيثُ',
 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
 'رَبِّ زِدْنِي عِلْمًا',
 'رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي',
 'رَبِّ إِنِّي لِمَا أَنْزَلْتَ إِلَيَّ مِنْ خَيْرٍ فَقِيرٌ',
 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا',
 'اللَّهُمَّ اهْدِنَا وَسَدِّدْنَا',
 'اللَّهُمَّ إِنَّا نَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ',
 'اللَّهُمَّ ارْزُقْنَا الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى',
 'اللَّهُمَّ بَارِكْ لَنَا فِي أَرْزَاقِنَا',
 'اللَّهُمَّ تَقَبَّلْ مِنَّا صَالِحَ الْأَعْمَالِ',
 'رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ',
 'اللَّهُمَّ إِنَّا نَسْأَلُكَ حُسْنَ الْخَاتِمَةِ'
]);
function clean(value){return {theme:value?.theme==='light'?'light':'dark',dhikr:value?.dhikr!==false};}
function key(uid){if(typeof uid!=='string'||!uid)throw Error('AUTH_REQUIRED');return PREFIX+uid;}
function readPrefs(storage,uid){try{return clean(JSON.parse(storage.getItem(key(uid))||'null'));}catch(e){return {...DEFAULTS};}}
function writePrefs(storage,uid,value){const prefs=clean(value);try{storage.setItem(key(uid),JSON.stringify(prefs));return true;}catch(e){return false;}}
function validatePassword(old,next,confirm){
 if(typeof old!=='string'||!old)return 'CURRENT_REQUIRED';
 if(typeof next!=='string'||next.length<8)return 'TOO_SHORT';
 if(next!==confirm)return 'MISMATCH';
 if(next===old)return 'UNCHANGED';
 return '';
}
async function changePassword({auth,credential,current,next,confirm,alive=()=>true}){
 const problem=validatePassword(current,next,confirm);if(problem)throw Error(problem);
 const user=auth.currentUser,uid=user?.uid;
 if(!uid||!user.email||!alive()||!user.providerData?.some(p=>p.providerId==='password'))throw Error('AUTH_REQUIRED');
 await user.reauthenticateWithCredential(credential(user.email,current));
 if(auth.currentUser?.uid!==uid||!alive())throw Error('AUTH_CHANGED');
 await user.updatePassword(next);
 return true;
}
const api={readPrefs,writePrefs,validatePassword,changePassword,clean,DHIKR};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
root.FekraPortalSettings=api;
let session=null,dialog=null,timer=null,index=0,barMode='',motionQuery=null;
const tr=(a,b)=>hrText(a,b),by=id=>document.getElementById(id),deviceStorage=()=>{try{return localStorage;}catch(e){return null;}};
const current=()=>!!session&&portalAuth.currentUser?.uid===session.uid&&portalInitialized&&document.body.classList.contains('portal-signed-in');
function clearBar(){
 clearInterval(timer);timer=null;barMode='';
 if(motionQuery){motionQuery.removeEventListener?.('change',updateBar);motionQuery=null;}
 const text=by('lm-dhikr-text');if(text){text.replaceChildren();text.style.removeProperty('--lm-dhikr-duration');}
}
function updateBar(){
 const strip=by('lm-dhikr-strip'),text=by('lm-dhikr-text');
 if(!strip||!text)return;
 strip.hidden=!current()||!session.prefs.dhikr;
 if(strip.hidden){clearBar();return;}
 if(!motionQuery){motionQuery=window.matchMedia?.('(prefers-reduced-motion: reduce)')||null;motionQuery?.addEventListener?.('change',updateBar);}
 const mode=motionQuery?.matches?'quiet':'ticker';if(barMode===mode)return;
 clearInterval(timer);timer=null;barMode=mode;strip.dataset.mode=mode;text.replaceChildren();text.style.removeProperty('--lm-dhikr-duration');
 if(mode==='quiet'){
  text.textContent=DHIKR[index%DHIKR.length];
  timer=setInterval(()=>{if(!current()||!session.prefs.dhikr||document.hidden||strip.matches(':hover,:focus-within'))return;index=(index+1)%DHIKR.length;text.textContent=DHIKR[index];},8000);
  return;
 }
 // Two identical RTL groups form a single seamless, rightward-moving loop.
 for(let copy=0;copy<2;copy++){
  const group=document.createElement('span');group.className='lm-dhikr-group';group.dir='rtl';
  if(copy)group.setAttribute('aria-hidden','true');
  for(const phrase of DHIKR){const item=document.createElement('span');item.className='lm-dhikr-item';item.textContent=phrase;group.append(item);}
  text.append(group);
 }
 const groupWidth=text.firstElementChild.getBoundingClientRect().width;
 if(groupWidth>0)text.style.setProperty('--lm-dhikr-duration',`${Math.max(30,groupWidth/48)}s`);
}
function apply(){
 if(!current())return;
 document.body.dataset.theme=session.prefs.theme;document.body.classList.toggle('light-theme',session.prefs.theme==='light');
 const gear=by('lm-settings-button');if(gear){gear.hidden=false;gear.title=tr('الإعدادات','Settings');gear.setAttribute('aria-label',gear.title);}
 updateBar();
}
function save(change){if(!current())return false;session.prefs=clean({...session.prefs,...change});const saved=writePrefs(deviceStorage(),session.uid,session.prefs);apply();return saved;}
function stop(){
 const d=dialog;dialog=null;if(d){d.querySelectorAll('input[type=password]').forEach(i=>i.value='');if(d.open)d.close();d.remove();}
 clearBar();session=null;index=0;document.body.classList.remove('light-theme');delete document.body.dataset.theme;
 const gear=by('lm-settings-button'),strip=by('lm-dhikr-strip');if(gear)gear.hidden=true;if(strip)strip.hidden=true;
}
function start(){
 const uid=portalAuth.currentUser?.uid;if(!uid||!portalInitialized||!document.body.classList.contains('portal-signed-in')){stop();return;}
 if(session?.uid!==uid){stop();session={uid,prefs:readPrefs(deviceStorage(),uid)};}
 apply();
}
function errorMessage(code){
 const messages={CURRENT_REQUIRED:['اكتب كلمة المرور الحالية','Enter the current password'],TOO_SHORT:['كلمة المرور الجديدة 8 أحرف على الأقل','New password must contain at least 8 characters'],MISMATCH:['تأكيد كلمة المرور غير مطابق','Passwords do not match'],UNCHANGED:['اختر كلمة مرور مختلفة','Choose a different password'],AUTH_REQUIRED:['يلزم تسجيل الدخول بحساب البورتال','Sign in with your Portal account'],AUTH_CHANGED:['تغيرت جلسة الدخول؛ لم يتم الحفظ','Session changed; no change saved'],'auth/wrong-password':['كلمة المرور الحالية غير صحيحة','Current password is incorrect'],'auth/invalid-credential':['كلمة المرور الحالية غير صحيحة','Current password is incorrect'],'auth/invalid-login-credentials':['كلمة المرور الحالية غير صحيحة','Current password is incorrect'],'auth/weak-password':['كلمة المرور الجديدة لا تستوفي سياسة الأمان','New password does not meet security policy'],'auth/too-many-requests':['محاولات كثيرة، حاول لاحقًا','Too many attempts, try later'],'auth/network-request-failed':['تعذر الاتصال، حاول مرة أخرى','Network unavailable, retry'],'auth/requires-recent-login':['أعد تسجيل الدخول ثم حاول مرة أخرى','Sign in again and retry']};
 return tr(...(messages[code]||['تعذر تغيير كلمة المرور؛ حاول مرة أخرى','Unable to change password; retry']));
}
function open(){
 if(!current())return;if(dialog?.open)return;
 const uid=session.uid,d=document.createElement('dialog'),previous=document.activeElement;dialog=d;d.className='lm-settings-dialog';d.dir=currentLang==='ar'?'rtl':'ltr';d.setAttribute('aria-label',tr('الإعدادات','Settings'));
 const E=(tag,cls,text='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=text;return x;};
 const B=(label,fn,cls='portal-ghost-btn')=>{const b=E('button',cls,label);b.type='button';b.onclick=fn;return b;};
 const head=E('div','lm-settings-head'),title=E('h2','text-xl font-bold text-sky-300',tr('الإعدادات','Settings'));let busy=false;
 const close=B(tr('إغلاق','Close'),()=>{if(!busy)d.close();});head.append(title,close);
 const preferences=E('section','lm-settings-section'),h=E('h3','font-bold',tr('المظهر والتفضيلات','Appearance and preferences')),hint=E('p','lm-settings-muted',tr('تُحفظ تفضيلات العرض لهذا الحساب على هذا الجهاز.','Display preferences are saved for this account on this device.'));
 const themes=E('div','lm-settings-themes'),label=E('span','',tr('الثيم','Theme')),feedback=E('p','lm-settings-muted');feedback.setAttribute('role','status');
 const dark=B(tr('غامق — الافتراضي','Dark — default'),()=>pick('dark')),light=B(tr('فاتح','Light'),()=>pick('light'));
 function paint(){for(const [mode,b] of [['dark',dark],['light',light]]){b.className=session?.prefs.theme===mode?'portal-action-btn':'portal-ghost-btn';b.setAttribute('aria-pressed',String(session?.prefs.theme===mode));}}
 function pick(theme){if(!current())return;feedback.textContent=save({theme})?tr('تم حفظ الثيم','Theme saved'):tr('تم تطبيق الثيم مؤقتًا؛ تعذر حفظه على الجهاز','Theme applied for this session; device storage unavailable');paint();}
 themes.append(label,dark,light);paint();
 const toggleLabel=E('label','lm-settings-toggle'),toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=session.prefs.dhikr;toggle.setAttribute('role','switch');toggle.onchange=()=>{if(!current())return;feedback.textContent=save({dhikr:toggle.checked})?tr('تم حفظ تفضيل شريط الأذكار','Remembrance strip preference saved'):tr('تم التغيير مؤقتًا؛ تعذر الحفظ على الجهاز','Applied for this session; storage unavailable');};toggleLabel.append(toggle,E('span','',tr('إظهار شريط الأذكار','Show remembrance strip')));preferences.append(h,hint,themes,toggleLabel,feedback);
 const password=E('section','lm-settings-section'),ph=E('h3','font-bold',tr('تغيير كلمة المرور','Change password')),note=E('p','lm-settings-muted',tr('تغيير كلمة مرور حساب البورتال الحالي فقط.','Changes only your current Portal account password.'));
 const form=E('form','lm-settings-password');form.noValidate=true;
 function field(name,auto){const l=E('label','',name),i=document.createElement('input');i.type='password';i.className='hr-feature-input';i.autocomplete=auto;i.required=true;l.append(i);form.append(l);return i;}
 const old=field(tr('كلمة المرور الحالية','Current password'),'current-password'),next=field(tr('كلمة المرور الجديدة','New password'),'new-password'),confirm=field(tr('تأكيد كلمة المرور الجديدة','Confirm new password'),'new-password');
 const result=E('p','lm-settings-status');result.setAttribute('role','status');const submit=E('button','portal-action-btn',tr('حفظ كلمة المرور','Save password'));submit.type='submit';
 const alive=()=>current()&&session.uid===uid&&dialog===d&&d.open;
 const clear=()=>{old.value=next.value=confirm.value='';};
 form.onsubmit=async e=>{e.preventDefault();if(busy||!alive())return;const problem=validatePassword(old.value,next.value,confirm.value);if(problem){result.textContent=errorMessage(problem);result.dataset.error='true';return;}
  busy=true;submit.disabled=close.disabled=true;result.textContent=tr('جارٍ التحقق...','Verifying...');result.dataset.error='false';
  try{await changePassword({auth:portalAuth,credential:(email,value)=>firebase.auth.EmailAuthProvider.credential(email,value),current:old.value,next:next.value,confirm:confirm.value,alive});if(alive()){result.textContent=tr('تم تغيير كلمة المرور بنجاح','Password changed successfully');result.dataset.error='false';}clear();}
  catch(error){if(alive()){result.textContent=errorMessage(error.code||error.message);result.dataset.error='true';}clear();}
  finally{busy=false;if(alive())submit.disabled=close.disabled=false;}
 };
 form.append(result,submit);password.append(ph,note,form);d.append(head,preferences,password);document.body.append(d);
 d.addEventListener('cancel',e=>{if(busy)e.preventDefault();});d.addEventListener('close',()=>{clear();if(dialog===d)dialog=null;d.remove();if(previous?.isConnected)previous.focus();},{once:true});
 d.showModal();
}
root.lmPortalSettingsStart=start;root.lmPortalSettingsStop=stop;root.lmPortalSettingsRefresh=()=>{if(current())apply();};root.lmPortalSettingsOpen=open;
})(typeof globalThis!=='undefined'?globalThis:this);
