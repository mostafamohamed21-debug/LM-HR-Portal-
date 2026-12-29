/* Presentation-only company picker. The existing portal controls authentication,
 * authorization and data access. No database lookup, account write or tenant switch. */
(function(){
'use strict';
const root=document.documentElement,gate=document.getElementById('fekra-company-gate');
if(!gate)return;
const form=gate.querySelector('form'),field=gate.querySelector('input'),button=gate.querySelector('button'),error=document.getElementById('fekra-company-error'),scroll=gate.querySelector('.fpg-scroll');
const companyTitle='مركز التحكم - شؤون العاملين | Lacto Misr';
let english=false,restoreCandidate=false;
try{english=localStorage.getItem('lacto_lang')==='en';restoreCandidate=performance.getEntriesByType('navigation')[0]?.type==='reload'&&!!sessionStorage.getItem('lacto_active_code');}catch(_){}
const t=(ar,en)=>english?en:ar;
if(english){
 gate.lang='en';gate.dir='ltr';
 const tag=gate.querySelector('.fpg-tag');tag.setAttribute('aria-label','From a dream... to an idea... to reality');
 ['From a dream...','to an idea...','to reality'].forEach((text,i)=>tag.children[i].textContent=text);
 gate.querySelector('label').textContent='Enter company code';field.placeholder='Company code';button.textContent='Continue';
}
const normalize=value=>String(value).trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776));
const previous=new Map();
let leaving=false,finished=false,frame=0,lastHeight=0,lastTop=0,wasEditing=false;
function lock(){
 if(finished)return;
 for(const el of document.body.children){
  if(el===gate||['SCRIPT','STYLE','LINK','NOSCRIPT'].includes(el.tagName)||previous.has(el))continue;
  previous.set(el,el.inert);el.inert=true;
 }
}
function restored(){
 return restoreCandidate&&document.body.classList.contains('portal-signed-in')&&!root.classList.contains('lm-auth-pending');
}
const observer=new MutationObserver(()=>{
 lock();
 if(restored())release(true);
});
observer.observe(document.body,{childList:true,attributes:true,attributeFilter:['class']});
observer.observe(root,{attributes:true,attributeFilter:['class']});
lock();
const viewport=window.visualViewport;
function fit(force=false){
 const heights=[window.innerHeight,viewport?.height].filter(v=>Number.isFinite(v)&&v>0);
 const height=Math.min(...heights),top=Math.max(0,Math.round(viewport?.offsetTop||0)),editing=document.activeElement===field;
 if(!Number.isFinite(height))return;
 gate.style.setProperty('--fpg-height',Math.floor(height)+'px');gate.style.setProperty('--fpg-top',top+'px');
 gate.classList.toggle('fpg-compact',height<560||editing&&height<700);
 gate.classList.toggle('fpg-editing',editing&&height<700);
 if(editing&&(force||!wasEditing||Math.abs(lastHeight-height)>8||Math.abs(lastTop-top)>8)){
  cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
   if(document.activeElement!==field)return;
   const box=scroll.getBoundingClientRect(),end=button.getBoundingClientRect(),start=field.getBoundingClientRect();
   if(end.bottom>box.bottom-10&&end.bottom-start.top<=box.height-20)scroll.scrollTop+=end.bottom-box.bottom+10;
   else if(start.top<box.top+10)scroll.scrollTop-=box.top+10-start.top;
  });
 }
 lastHeight=height;lastTop=top;wasEditing=editing;
}
const resize=()=>fit(false),focus=()=>fit(true),blur=()=>requestAnimationFrame(()=>fit(false));
window.addEventListener('resize',resize);viewport?.addEventListener('resize',resize);viewport?.addEventListener('scroll',resize);
field.addEventListener('focus',focus);field.addEventListener('blur',blur);
fit();
function finish(restoredSession){
 if(finished)return;
 finished=true;observer.disconnect();cancelAnimationFrame(frame);
 window.removeEventListener('resize',resize);viewport?.removeEventListener('resize',resize);viewport?.removeEventListener('scroll',resize);
 field.removeEventListener('focus',focus);field.removeEventListener('blur',blur);
 for(const [el,value] of previous)el.inert=value;
 gate.hidden=true;root.classList.remove('fekra-company-pending');document.title=companyTitle;
 window.dispatchEvent(new CustomEvent('fekra:company-selected',{detail:{restored:restoredSession}}));
}
function release(restoredSession=false){
 if(finished)return;
 if(restoredSession){finish(true);return;}
 if(leaving)return;
 leaving=true;button.disabled=true;field.disabled=true;gate.classList.add('fpg-leaving');
 setTimeout(()=>finish(restored()),window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:300);
}
field.addEventListener('input',()=>{field.removeAttribute('aria-invalid');error.textContent='';});
form.addEventListener('submit',event=>{
 event.preventDefault();if(leaving||finished)return;
 // Only company 1 is provisioned on this deployment.
 if(normalize(field.value)!=='1'){
  error.textContent=normalize(field.value)?t('كود الشركة غير مسجل','Company code is not registered'):t('أدخل كود الشركة','Enter your company code');
  field.setAttribute('aria-invalid','true');field.focus();return;
 }
 release();
});
document.addEventListener('DOMContentLoaded',()=>{
 const change=document.getElementById('fekra-company-change');
 // A fresh unauthenticated reload returns to this picker. Existing sign-out stays untouched.
 change?.addEventListener('click',()=>window.location.reload());
 lock();
 if(restored())release(true);
},{once:true});
})();
