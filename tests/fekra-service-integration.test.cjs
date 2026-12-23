'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync(__dirname+'/../app.js','utf8');
const start=app.indexOf('async function lmAuditOpen(){'),end=app.indexOf('function lmLeaveReqPanel(){',start),source=app.slice(start,end);
function harness(admin){
 const nodes=new Map(),read=[];const node=()=>({value:'',innerHTML:'',textContent:'',style:{},querySelector(selector){if(!nodes.has(selector))nodes.set(selector,node());return nodes.get(selector)},querySelectorAll(){return ["[data-code]","[data-from]","[data-to]","[data-type]"].map(k=>this.querySelector(k))}});
 const root=node(),data={notification_audit:{batch:{recipientCount:3,createdAt:1760000000000,senderUid:'manager'}},'fekra_services/audit':{push:{code:'128',action:'PUSH_SENT',sent:2,failed:0,skipped:1,at:1760000000000}},ess_account_audit:{reset:{code:'128',action:'AUTH_RESTORE',recoveryPhase:'COMPLETE',createdAt:1760000000000,actorUid:'admin'}}};
 const ctx={portalIsAdmin:()=>admin,hrActivePage:'payroll',currentLang:'ar',hrText:(a,b)=>a,hrEscape:x=>String(x),PORTAL_EMPLOYEE_COLLECTION:'employees_v2',PORTAL_ADMIN_UID:'admin',allEmployees:[],document:{getElementById:()=>null,createElement:()=>root,body:{append(){}}},db:{ref:p=>({once:async()=>{read.push(p);return {val:()=>data[p]||{}}}})}};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {open:()=>ctx.lmAuditOpen(),root,nodes,read};
}
test('existing admin audit includes manual notification, FCM result and recovery phase',async()=>{const h=harness(true);await h.open();const content=h.nodes.get('[data-table]').innerHTML;assert.match(content,/إرسال إشعار داخلي/);assert.match(content,/عدد المستلمين: 3/);assert.match(content,/قبول الإشعار للإرسال من FCM/);assert.match(content,/Fekra HR Services/);assert.match(content,/COMPLETE/);assert.match(h.root.innerHTML,/value="notification"/);h.nodes.get('[data-type]').value='notification';h.nodes.get('[data-type]').oninput();assert.doesNotMatch(h.nodes.get('[data-table]').innerHTML,/AUTH_RESTORE/);assert.match(h.nodes.get('[data-table]').innerHTML,/Fekra HR Services/)});
test('nonadministrator does not read service audit',async()=>{const h=harness(false);await h.open();assert.deepEqual(h.read,[])});
