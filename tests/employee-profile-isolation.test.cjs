// Focused regression using the actual Employee 360 rendering and save functions.
// Lightweight DOM fixture and synthetic employee data; no live Firebase access.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.argv[2]||'app.js','utf8'),legacy=process.argv.includes('--reproduce');
const slice=(start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a+start.length);assert(a>=0&&b>a,start);return source.slice(a,b);};
class Element{
 constructor(tag='div',text=''){this.tag=tag;this._text=text;this.id='';this.dataset={};this.children=[];this.hidden=false;this.attrs={};this.parentElement=null;this.value='';this.style={};this.classList={toggle(){},add(){},remove(){}};}
 set textContent(v){this._text=String(v);this.children=[];}get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 replaceChildren(...c){this._text='';this.children=[];this.append(...c);}
 append(...c){for(const child of c){child.parentElement=this;this.children.push(child);}}
 getAttribute(k){return this.attrs[k]||null;}
 querySelector(selector){if(selector==='svg')return this.children.find(c=>c.tag==='svg')||null;if(selector==='.fahd-tabs')return this.children.find(c=>c.className==='fahd-tabs')||null;if(selector==='.fahd-pane')return this.children.find(c=>c.className==='fahd-pane')||null;return null;}
 querySelectorAll(){return [];}
 insertAdjacentHTML(){}
}
const root=new Element('section'),tabs=new Element(),map={'fahd1-native':root},panes=[];
tabs.className='fahd-tabs';root.append(tabs);
function button(key,unknown=false){const e=new Element('button',unknown?'Future module':key);e.attrs.onclick="fahdTab('"+key+"',this)";e.append(new Element('svg'));tabs.append(e);return e;}
for(const key of ['overview','personal','financial','attendance','leaves','performance']){button(key);const p=new Element();p.id='fahd-tab-'+key;p.className='fahd-pane';root.append(p);panes.push(p);}
for(const id of ['fahd-name','fahd-identity','fahd-code','fahd-photo','fahd-summary','fahd-fields','fahd-financial','fahd-status','fahd-save','fahd-edit','fahd-cancel']){map[id]=new Element();map[id].id=id;root.append(map[id]);}
function find(node,id){if(node.id===id)return node;for(const c of node.children){const r=find(c,id);if(r)return r;}return null;}
const fields=()=>map['fahd-fields'].children.flatMap(c=>c.children).filter(c=>c.dataset.fahdKey);
const document={getElementById:id=>map[id]||find(root,id),querySelectorAll:s=>s==='.fahd-tabs button'?tabs.children:s==='.fahd-pane'?root.children.filter(c=>c.className==='fahd-pane'):s.includes('data-fahd-key')?fields():[],querySelector:s=>s==='.fahd-tabs button'?tabs.children[0]:null,createElement:tag=>new Element(tag),createTextNode:s=>new Element('#text',s)};
const employees=[{code:'101','اسم الموظف ':'موظف اختبار أول','الإدارة ':'اختبار أ','الوظيفة':'سائق','الأجر الشامل':12345,financial:{grossSalary:12345},_firebasePath:'employees_v2/101'},{code:'197','اسم الموظف ':'موظف اختبار ثان','الإدارة ':'اختبار ب','الوظيفة':'سائق','الأجر الشامل':67890,financial:{grossSalary:67890},_firebasePath:'employees_v2/197'}];
const writes=[],toasts=[];let changeOnPermission=false,renderFailure=false,confirmHook=null;
const c=vm.createContext({document,console:{error(){},log:console.log},currentLang:'ar',fahdLang:(a,b)=>c.currentLang==='ar'?a:b,hrText:(a,b)=>c.currentLang==='ar'?a:b,getEmployeeCode:e=>e.code,getEmployeeName:e=>e['اسم الموظف '],getEmployeeDept:e=>e['الإدارة '],getEmployeeJob:e=>e['الوظيفة'],getField:(e,...keys)=>keys.map(k=>e[k]).find(Boolean),getHireDate:()=>'',fahdEmployeeBirth:()=>'',fahdAge:()=>'',lmCustomFieldDefinitions:{},lmFiveUI:()=>'',lmInsuranceExtraUI:()=>'',portalIsAdmin:()=>true,lmRenderGlobalCustomFields:()=>{if(renderFailure)throw Error('fixture render failure');},fahdRefreshFieldVisibility(){},fahdEnableDropdowns(){},fahdSetEditing(on){c.fahdIsEditing=on;},lm22RenderLifecycle(){},fahdEditing:null,fahdIsEditing:false,fahdBusy:false,activeEmployeeCode:null,allEmployees:employees,portalAuth:{currentUser:{uid:'test'}},lmPortalRequirePermission:async()=>{if(changeOnPermission)vm.runInContext("activeEmployeeCode='101';fahdRender(allEmployees[0]);",c);},lmCustomValueInputs:()=>({}),lmReadFiveUI:()=>({enabled:false,workStatus:null}),fahdStoredDate:v=>v,renderTable(){},fahdDialog:async()=>{if(confirmHook)confirmHook();return true;},db:{ref:path=>({update:async v=>writes.push({path,v})})},backToEmployeesList:()=>{c.activeEmployeeCode=null;},showToast:m=>toasts.push(m)});
vm.runInContext(slice('const FAHD_TAB_NAMES=','// Complete employee profile:')+slice('const FAHD_ALL_PROFILE_KEYS =','function fahdHasUnsavedChanges()')+slice('function fahdRenderCompleteFields(','// Approved prior insurance service')+slice('function fahdRender(emp){','function fahdRefreshFieldVisibility()')+slice(legacy?'async function fahdSave(':'function fahdCurrentBinding(','function fahdSetEditing(')+slice('/* Employee 360: account-scoped, read-only operational results.','function lmDisciplinaryCycleForDate('),c);
const open=i=>{c.activeEmployeeCode=employees[i].code;return vm.runInContext('fahdRender(allEmployees['+i+'])',c);};
const field=key=>fields().find(e=>e.dataset.fahdKey===key)?.value;
(async()=>{
 open(0);assert.equal(map['fahd-name'].textContent,employees[0]['اسم الموظف ']);assert.equal(field('الأجر الشامل'),'12,345');assert(document.getElementById('fahd-disciplinary-button'));
 if(legacy){assert.throws(()=>open(1),/iterable|undefined/);assert.equal(map['fahd-name'].textContent,employees[1]['اسم الموظف ']);assert.equal(field('اسم الموظف '),employees[0]['اسم الموظف ']);console.log('REPRODUCED: second header + first employee fields after seventh tab translation error');return;}
 // Select personal, then open the next driver. Header, code, personal and financial values must all agree.
 vm.runInContext("fahdTab('personal',document.querySelectorAll('.fahd-tabs button')[1])",c);
 assert.equal(open(1),true);assert.equal(map['fahd-code'].textContent,'# 197');assert.equal(map['fahd-name'].textContent,employees[1]['اسم الموظف ']);assert.equal(field('اسم الموظف '),employees[1]['اسم الموظف ']);assert.equal(field('الأجر الشامل'),'67,890');assert(map['fahd-financial'].textContent.includes('67,890'));assert(!map['fahd-financial'].textContent.includes('12,345'));
 assert.equal(root.dataset.renderedCode,'197');assert.equal(document.getElementById('fahd-disciplinary-button').textContent,'الجزاءات والمخالفات');
 console.log('PASS: second employee personal and financial data agree with header');
 const later=button('future',true);for(let i=0;i<8;i++){let j=i%2;assert.equal(open(j),true);assert.equal(field('اسم الموظف '),employees[j]['اسم الموظف ']);}
 assert.equal(later.textContent,'Future module');assert.equal(tabs.children.filter(b=>b.id==='fahd-disciplinary-button').length,1);
 c.currentLang='en';open(1);assert.equal(document.getElementById('fahd-disciplinary-button').textContent,'Disciplinary record');assert(tabs.children[2].textContent.includes('Financial'));
 console.log('PASS: repeated switching, extra tab and English translation');
 assert.equal(vm.runInContext('fahdRender(allEmployees[0])',c),false);assert.equal(root.dataset.renderedCode,'197');assert.equal(field('اسم الموظف '),employees[1]['اسم الموظف ']);
 console.log('PASS: stale async renderer cannot overwrite current employee');
 renderFailure=true;assert.equal(open(0),false);assert.equal(root.dataset.renderedCode,undefined);assert.equal(fields().length,0);assert.equal(c.activeEmployeeCode,null);assert.equal(c.fahdEditing,null);assert(toasts.length);
 assert.equal(await vm.runInContext('fahdSave(true)',c),false);assert.equal(writes.length,0);renderFailure=false;
 console.log('PASS: partial render clears stale data and blocks save');
 open(1);fields().find(e=>e.dataset.fahdKey==='اسم الموظف ').value='Test edit';
 changeOnPermission=true;assert.equal(await vm.runInContext('fahdSave(true)',c),false);assert.equal(writes.length,0);changeOnPermission=false;
 console.log('PASS: record switch during async authorization blocks write');
 open(1);fields().find(e=>e.dataset.fahdKey==='اسم الموظف ').value='Test edit';confirmHook=()=>open(0);
 assert.equal(await vm.runInContext('fahdSave()',c),false);assert.equal(writes.length,0);confirmHook=null;
 console.log('PASS: record switch during confirmation blocks write');
 open(1);fields().find(e=>e.dataset.fahdKey==='اسم الموظف ').value='Test edit';assert.equal(await vm.runInContext('fahdSave(true)',c),true);assert.equal(writes.length,1);assert.equal(writes[0].path,'employees_v2/197');assert.equal(writes[0].v['اسم الموظف '],'Test edit');assert.equal(employees[0]['اسم الموظف '],'موظف اختبار أول');
 console.log('PASS: valid save only writes the selected employee');
 // Actual profile mounting must hide ungranted sections, and never show salary cards in Personal.
 c.portalIsAdmin=()=>false;c.lmPortalNavigationAccess={role:'staff',status:'Active',permissions:{employees:{view:true},attendance:{view:true}}};
 c.lmPortalHasPermission=(access,module)=>access.permissions[module]?.view===true;
 assert.equal(open(0),true);
 assert.equal(tabs.children.find(b=>b.dataset.profileTab==='financial').hidden,true);
 assert.equal(tabs.children.find(b=>b.dataset.profileTab==='financial').style.display,'none');
 assert.equal(tabs.children.find(b=>b.dataset.profileTab==='attendance').hidden,false);
 assert.equal(tabs.children.find(b=>b.dataset.profileTab==='loans').hidden,true);
 assert.equal(field('الأجر الشامل'),undefined);
 assert.equal(map['fahd-financial'].textContent,'');
 console.log('PASS: actual embedded tabs hide without module grant and personal salary card remains hidden');
 console.log('EMPLOYEE PROFILE REGRESSION PASSED');
})().catch(e=>{console.error(e);process.exitCode=1;});
