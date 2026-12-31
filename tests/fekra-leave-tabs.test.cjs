'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8');
const cut=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i+a.length);assert(i>=0&&j>i);return app.slice(i,j)};
// Small DOM fixture: runs the real tab mounting and activation code, rejects unsupported/invalid selectors.
class El{
 constructor(tag='div',props={}){Object.assign(this,{tagName:tag.toUpperCase(),children:[],parentElement:null,style:{},dataset:{},attributes:{},className:'',id:'',hidden:false},props);this.classList={contains:c=>this.className.split(' ').includes(c),add:c=>{if(!this.classList.contains(c))this.className+=' '+c;}}}
 append(...nodes){for(const n of nodes){n.remove();n.parentElement=this;this.children.push(n);}}
 remove(){if(this.parentElement){const siblings=this.parentElement.children;siblings.splice(siblings.indexOf(this),1);this.parentElement=null;}}
 before(...nodes){const p=this.parentElement;assert(p);for(const n of nodes){n.remove();n.parentElement=p;p.children.splice(p.children.indexOf(this),0,n);}}
 get nextElementSibling(){const p=this.parentElement;return p?.children[p.children.indexOf(this)+1]||null;}
 setAttribute(k,v){this.attributes[k]=String(v);}
 addEventListener(){}
 matches(s){if(s.startsWith('#'))return this.id===s.slice(1);if(s.startsWith('.'))return this.classList.contains(s.slice(1));if(s==='[data-lm-settlement-action]')return this.dataset.lmSettlementAction!=null;throw Error('Unsupported or malformed selector: '+s);}
 querySelectorAll(s){if(s.startsWith(':scope > '))return this.children.filter(n=>n.matches(s.slice(9)));return this.children.flatMap(n=>[...(n.matches(s)?[n]:[]),...n.querySelectorAll(s)]);}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
}
function fixture(lang='ar'){
 const root=new El('main',{id:'hr-leave-balances-view'}),top=new El('div',{id:'lm-leave-top-actions'}),heading=new El('h1'),review=new El('section',{className:'hr-panel lm-dir-panel'}),mass=new El('section'),requests=new El('section'),report=new El('section',{id:'lm3-report'}),actions=new El('div',{className:'lm3-actions'}),filters=new El('div',{className:'lm3-filters'}),count=new El('p',{id:'lm3-count'}),table=new El('div',{className:'lm3-table-scroll'}),year=new El('input',{id:'lm3-settlement',value:'2027'}),calls=[];
 const c=vm.createContext({document:{getElementById:id=>id===root.id?root:root.querySelector('#'+id),createElement:tag=>new El(tag)},hrText:(a,b)=>lang==='ar'?a:b,lm3T:(a,b)=>lang==='ar'?a:b,lm3Rows:()=>[],lm3Select:()=>'',portalIsAdmin:()=>true,lmUnifiedTabsStyle:()=>{},lmUnifiedTabSerial:0,lm12OpenOrdinaryReport:()=>calls.push(['ordinary',year.value]),lm12OpenSpecialReport:()=>calls.push(['special',year.value]),lm15OpenLegacy:()=>calls.push(['legacy',year.value]),lm3Export:()=>calls.push(['excel',year.value])});
 vm.runInContext(cut('function lm3UI(){','/* Phase 10:')+cut('function lmUnifiedTabMount(','// The functions below only organize'),c);
 const markup=c.lm3UI();
 for(const m of markup.matchAll(/<button type="button" class="([^"]+)"(?: data-lm-settlement-action="([^"]+)")? onclick="(lm15OpenLegacy|lm12OpenOrdinaryReport|lm12OpenSpecialReport|lm3Export)\(\)">([^<]+)<\/button>/g)){
  const b=new El('button',{className:m[1],textContent:m[4],dataset:m[2]?{lmSettlementAction:m[2]}:{}});b.onclick=()=>vm.runInContext(m[3]+'()',c);actions.append(b);
 }
 filters.append(year);report.append(actions,filters,count,table);mass.append(new El('div',{id:'lm-b-preview'}));requests.append(new El('div',{id:'lm-leave-rows'}));root.append(review,heading,top,mass,report,requests);
 return {root,report,actions,filters,count,table,year,calls,c,review,mass,requests,top,markup};
}
for(const lang of ['ar','en'])test('actual leave tab mounting and repeated clicks keep all three original actions and shared filters visible: '+lang,()=>{
 const f=fixture(lang),tabs=f.c.lmUnifiedPageMount('leave-balances');
 assert.equal(tabs.selected(),'balances-report');assert.equal(f.top.parentElement,null);
 assert.equal(tabs.panes.director,undefined);assert.equal(f.review.parentElement,tabs.panes.requests);
 assert.equal(f.filters.parentElement,f.report);assert.equal(f.table.parentElement,f.report);
 for(let i=0;i<3;i++){
  tabs.bar.children.find(b=>b.id.endsWith('-tab-settlements')).onclick();
  const pane=tabs.panes.settlements,host=pane.children[0];assert.equal(pane.hidden,false);assert.equal(host.id,'lm-leave-settlement-panel');
  assert.equal(f.filters.parentElement,host);assert.equal(f.count.parentElement,host);assert.equal(f.table.parentElement,host);
  const buttons=host.querySelectorAll('[data-lm-settlement-action]');assert.equal(buttons.length,3);assert.equal(f.actions.querySelectorAll('[data-lm-settlement-action]').length,0);
  f.year.value=String(2028+i);for(const button of buttons)button.onclick();
  assert.deepEqual(f.calls.slice(-3),[['ordinary',f.year.value],['special',f.year.value],['legacy',f.year.value]]);
  tabs.select('requests');assert.equal(tabs.panes.requests.hidden,false);assert.equal(f.review.parentElement,tabs.panes.requests);
  tabs.select('balances-report');assert.equal(f.filters.parentElement,f.report);assert.equal(f.count.parentElement,f.report);assert.equal(f.table.parentElement,f.report);assert.equal(f.year.value,String(2028+i));
  assert.equal(f.actions.children.length,1);f.actions.children[0].onclick();assert.equal(f.calls.at(-1)[0],'excel');
 }
 assert.equal(f.root.querySelectorAll('#lm3-settlement').length,1);
 assert.equal(f.c.lmUnifiedPageMount('leave-balances'),undefined);
});
test('missing settlement control fails safely: existing controls do not disappear',()=>{
 const f=fixture();f.actions.children[0].remove();const before=f.actions.children.slice();assert.equal(f.c.lmLeaveSettlementSection(f.report),null);assert.deepEqual(f.actions.children,before);assert.equal(f.filters.parentElement,f.report);
});
test('only obsolete wording was removed, genuine approval gate remains for commercial director',()=>{
 assert.doesNotMatch(app,/الحساب الشهري يراعي تاريخ التعيين والاستحقاق والإجازات المعتمدة|Opening balances include October 2026 accrual|ESS approvals\/refusals are not yet connected\./);
 assert.match(app,/اعتمادات المدير التجاري والفني/);
 assert.match(app,/return r\?\.type==='unpaid'\|\|\(await db\.ref\('director_manager_roster\/'\+code\)/);
 assert.match(app,/if\(decision\?\.decision!==status\)throw Error/);
});
