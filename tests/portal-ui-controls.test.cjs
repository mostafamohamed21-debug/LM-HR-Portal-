'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync(__dirname+'/../app.js','utf8'),reports=fs.readFileSync(__dirname+'/../payroll-reports.js','utf8');
const calendar=app.slice(app.indexOf('/* Portal calendar:'),app.indexOf('// MASS HIRING phase 1:'));
const dialog=app.slice(app.indexOf('function lmDialog('),app.indexOf('// Internal notification composer:'));
function harness(inputs=[]){
 let scan;const events={},notices=[];
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.style={};this.listeners={};this.className='';this.textContent='';this.value='';this.disabled=false;this.readOnly=false;this.required=false;this.min='';this.max='';this.id='';this.open=false;this.classList={contains:k=>this.className.split(' ').includes(k),add:k=>{this.className+=' '+k;}};}
  get parentElement(){return this.parentNode||null}get isConnected(){return this===body||!!this.parentNode?.isConnected}
  append(...els){for(const n of els){n.remove();this.children.push(n);n.parentNode=this;}}
  insertBefore(n,child){n.remove();this.children.splice(this.children.indexOf(child),0,n);n.parentNode=this;}
  remove(){const p=this.parentNode;if(p){p.children=p.children.filter(x=>x!==this);this.parentNode=null;}}
  replaceChildren(...n){for(const el of this.children)el.parentNode=null;this.children=[];this.append(...n);}
  setAttribute(k,v){this.attrs[k]=String(v)}hasAttribute(k){return k in this.attrs}
  addEventListener(k,f){(this.listeners[k]||=[]).push(f)}dispatchEvent(e){for(const f of this.listeners[e.type]||[])f(e)}
  focus(){doc.activeElement=this}click(){if(!this.disabled)this.onclick?.({target:this,preventDefault(){}});}
  close(){this.open=false;this.dispatchEvent({type:'close'})}showModal(){this.open=true}
  getBoundingClientRect(){return {left:50,right:350,top:30,bottom:80,width:300}}
  get offsetWidth(){return 318}get offsetHeight(){return 300}
  contains(e){return e===this||this.children.some(c=>c.contains(e))}
  closest(s){if(s==='#fahd-fields')return null;if(s==='dialog[open]')return this.parentNode?.tag==='dialog'&&this.parentNode.open?this.parentNode:null;return this.classList.contains(s.slice(1))?this:this.parentNode?.closest(s)||null;}
  matches(s){return s.split(',').includes(this.tag)}
  querySelector(s){return flatten(this).find(e=>s.includes('is-selected')?e.classList.contains('is-selected')&&!e.disabled:e.tag==='button'&&!e.disabled)||null}
 }
 const flatten=e=>e.children.flatMap(c=>[c,...flatten(c)]),body=new El('body');
 const doc={body,readyState:'complete',createElement:tag=>new El(tag),querySelectorAll:()=>inputs,querySelector:()=>body.children.find(x=>x.open),addEventListener:(k,f)=>(events[k]||=[]).push(f),removeEventListener:(k,f)=>events[k]=events[k]?.filter(x=>x!==f),activeElement:null};
 const ctx=vm.createContext({document:doc,window:{innerWidth:1000,innerHeight:800,addEventListener(){}},currentLang:'ar',hrText:(a,b)=>a,showToast:(s,e)=>notices.push([s,e]),queueMicrotask,MutationObserver:class{constructor(cb){scan=cb}observe(){}},Event:class{constructor(type){this.type=type}},Date,WeakMap});
 const add=(kind,value,opts={})=>{const input=new El('input');input.type=kind;input.value=value;Object.assign(input,opts);const label=new El('label');label.append(input);body.append(label);inputs.push(input);return input;};
 const pop=()=>body.children.find(e=>e.className==='lm-date-pop'),btn=(input)=>input.parentNode.children[1],cell=(text)=>flatten(pop()).find(e=>e.tag==='button'&&String(e.textContent)===String(text)),open=input=>btn(input).click();
 return {ctx,doc,body,add,scan:()=>scan(),pop,open,btn,cell,flatten,notices,events};
}
test('calendar month/year/day selection is branded, range-aware and dispatches original ISO events',()=>{
 const h=harness(),m=h.add('month','2026-12',{min:'2026-11',max:'2027-02'}),d=h.add('date','2026-12-24',{min:'2026-12-01',max:'2026-12-27'}),y=h.add('number','2026',{min:'2026',max:'2027',dataset:{lmCalendar:'year'}});
 vm.runInContext(calendar,h.ctx);let counts=[0,0];m.addEventListener('input',()=>counts[0]++);m.addEventListener('change',()=>counts[1]++);
 h.open(m);assert.equal(h.cell('أكتوبر').disabled,true);h.cell('نوفمبر').click();assert.equal(m.value,'2026-11');assert.deepEqual(counts,[1,1]);assert.equal(h.pop(),undefined);
 h.open(d);assert.equal(h.cell(28).disabled,true);h.cell(25).click();assert.equal(d.value,'2026-12-25');
 h.open(y);h.cell(2027).click();assert.equal(y.value,'2027');
});
test('report-style dynamic month/year transition retains one wrapper; disabled and required constraints respected',()=>{
 const h=harness(),m=h.add('month','2026-12',{required:true});vm.runInContext(calendar,h.ctx);const wrap=m.parentNode;h.open(m);assert.equal(h.cell('مسح').disabled,true);h.cell('إغلاق').click();
 m.type='number';m.dataset.lmCalendar='year';m.min='2026';m.max='2027';m.value='2026';h.scan();assert.equal(m.parentNode,wrap);h.open(m);h.cell(2027).click();assert.equal(m.value,'2027');
 m.type='month';delete m.dataset.lmCalendar;m.min='2026-11';m.max='2027-02';m.value='2027-01';h.scan();h.open(m);assert.equal(h.cell('مارس').disabled,true);h.cell('فبراير').click();assert.equal(m.value,'2027-02');
 m.disabled=true;h.scan();assert.equal(h.btn(m).disabled,true);m.disabled=false;h.scan();assert.equal(h.btn(m).disabled,false);assert.equal(m.parentNode,wrap);
});
test('branded prompt validates length, returns trimmed reference, and cancel has no result',async()=>{
 const h=harness();vm.runInContext(dialog,h.ctx);const p=h.ctx.lmPortalPrompt('سبب الإرجاع',8,20),card=h.body.children[0].children[0],input=card.children[1],feedback=card.children[2],actions=card.children[3];actions.children[1].click();assert.match(feedback.textContent,/8/);input.value='  سبب مراجعة معتمد  ';actions.children[1].click();assert.equal(await p,'سبب مراجعة معتمد');
 const q=h.ctx.lmPortalPrompt('مرجع الصرف',3,20);h.body.children[0].children[0].children[3].children[0].click();assert.equal(await q,null);
});
test('native form validity still prevents invalid action but feedback uses Portal toast',()=>{
 const h=harness();vm.runInContext(dialog,h.ctx);let prevented=false;const input=h.add('date','');input.validity={valueMissing:true};h.events.invalid[0]({target:input,preventDefault:()=>{prevented=true}});assert.equal(prevented,true);assert.deepEqual(h.notices,[['استكمل الحقول المطلوبة',true]]);
});
test('portal contains no direct browser alerts, confirms, prompts or payroll report popup; annual selector is marked for Portal calendar',()=>{
 assert.doesNotMatch(app,/\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/);assert.doesNotMatch(reports,/window\.open\s*\(/);assert.match(reports,/setAttribute\('data-lm-calendar','year'\)/);assert.match(app,/lmPortalPrompt\(.*مرجع تجربة الصرف/);
});
