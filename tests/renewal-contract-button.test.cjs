// Focused regression for the deferred print entry point. No real database writes or printing.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('app.js','utf8');
const cut=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i);return src.slice(i,j);};
const emp={code:'110',hr_service_lifecycle:{status:'active'}},overview={children:[],append(o){o.parentElement=this;this.children.push(o);}},root={children:[overview],append(o){o.parentElement=this;this.children.push(o);}};
function element(tag,cls,text=''){return {tag,cls,textContent:text,children:[],append(...o){this.children.push(...o);},replaceChildren(){this.children=[];},setAttribute(){}};}
let dates=[],dialogs=[],answers=[],saveHandler=null,saves=[],closed=false,failSave=false,admin=true,validBinding=true;
const c=vm.createContext({console,currentLang:'ar',activeEmployeeCode:'110',document:{getElementById(id){if(id==='fahd1-native')return root;if(id==='fahd-tab-overview')return overview;return overview.children.find(o=>o.id===id);}},lm22Lifecycle:e=>e.hr_service_lifecycle||{},lm23IsArchived:e=>e.hr_service_lifecycle?.status==='ended',lm23AlertNeeded:()=>false,lm22Text:a=>a,lm24El:element,lm23Now:()=> '2026-12-17',lm23SixtyDate:()=>null,getEmployeeCode:e=>e.code,portalIsAdmin:()=>admin,fahdCurrentBinding:()=>validBinding,LM23_REASONS:{},lm24Modal:(_,build)=>build(element('div'),()=>closed=true),lm24Date:()=>({get value(){return dates.shift();}}),lm24Actions:(_card,_close,fn)=>saveHandler=fn,lmDialog:async(m,ask)=>{dialogs.push({m,ask});return ask?answers.shift():true;},lm23Save:async(e,next,action)=>{if(failSave)throw Error('permission denied');saves.push({next,action});e.hr_service_lifecycle=next;},window:{print(){throw Error('must not print unofficial contract');}}});
vm.runInContext(cut('function lm24HasSavedRenewal(','function lm24Modal(')+cut('function lm24Renew(emp){','// Phase 29:'),c);
const run=s=>vm.runInContext(s,c);c.emp=emp;
const button=()=>overview.children.find(o=>o.id==='lm22-service-panel')?.children.find(o=>o.id==='lm24-print-renewed-contract');
const testRenew=async({start='2027-01-01',end='2027-12-31',confirm=true,print=true}={})=>{
 dialogs=[];closed=false;answers=[confirm,print];dates=[start,end];let v=0;
 // Each date widget returns a stable value, including repeat reads.
 c.lm24Date=()=>({value:v++===0?start:end});
 run('lm24Renew(emp)');const save={disabled:false};await saveHandler(save);return save;
};
(async()=>{
 run('lm22RenderLifecycle(emp)');assert(!button());assert(overview.children.some(o=>o.id==='lm22-service-panel'));assert(!root.children.some(o=>o.id==='lm22-service-panel'));assert(overview.children.find(o=>o.id==='lm22-service-panel').children.some(o=>o.id==='lm24-print-employee-status'));console.log('PASS: lifecycle and status print button nested only in overview; no renewed contract print before renewal');
 await testRenew({end:'2026-12-01'});assert(!saves.length);assert(!dialogs.some(x=>x.m.includes('طباعة العقد الجديد')));
 await testRenew({confirm:false});assert(!saves.length);
 failSave=true;const failed=await testRenew();assert.equal(failed.disabled,false);assert(!closed);assert(!dialogs.some(x=>x.m.includes('طباعة العقد الجديد')));failSave=false;
 console.log('PASS: invalid, cancelled and failed renewals do not offer printing');
 await testRenew();assert(closed);assert.equal(saves.length,1);assert.equal(saves[0].action,'RENEW_SERVICE');assert.equal(saves[0].next.renewalStart,'2027-01-01');assert.equal(saves[0].next.renewalEnd,'2027-12-31');assert(dialogs.some(x=>x.ask&&x.m.includes('طباعة العقد الجديد')));assert(dialogs.some(x=>x.m.includes('لم يُرفق بعد')));
 run('lm22RenderLifecycle(emp)');assert.equal(button().textContent,'طباعة العقد الجديد');dialogs=[];await button().onclick();assert(dialogs.some(x=>x.m.includes('لم يُرفق بعد')));assert.equal(saves.length,1);
 console.log('PASS: confirmed renewal offers printing, with honest template-pending notice');
 await testRenew({print:false});assert.equal(saves.length,2);assert(!dialogs.some(x=>x.m.includes('لم يُرفق بعد')));
 console.log('PASS: declining print does not undo the renewal');
 admin=false;run('lm22RenderLifecycle(emp)');assert(!button());dialogs=[];assert.equal(await run('lm24PrintNewContract(emp)'),false);assert(!dialogs.length);admin=true;
 c.activeEmployeeCode='197';assert.equal(await run('lm24PrintNewContract(emp)'),false);assert(!dialogs.length);c.activeEmployeeCode='110';validBinding=false;assert.equal(await run('lm24PrintNewContract(emp)'),false);assert(!dialogs.length);
 console.log('PASS: non-admin and mismatched profile cannot use print entry point');
 console.log('RENEWAL CONTRACT BUTTON REGRESSION PASSED');
})().catch(e=>{console.error(e);process.exitCode=1;});
