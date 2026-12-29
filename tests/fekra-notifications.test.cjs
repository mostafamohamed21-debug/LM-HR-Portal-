'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('app.js','utf8'),extract=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
const people=[{code:'101',name:'موظف أول',dept:'HR',portalActive:true},{code:'102',name:'موظف ثان',dept:'HR',hr_service_lifecycle:{status:'ended'}},{code:'103',name:'موظف ثالث',dept:'QA',portalActive:false},{code:'104',name:'موظف رابع',dept:'QA',portalActive:true}];
const paths=[['leave_requests','إجازة','Leave'],['attendance_requests','حضور','Attendance']];
function context(extras={}){
 const ctx=vm.createContext({allEmployees:people,essPaths:paths,hrText:(ar,en)=>ar,getEmployeeCode:e=>String(e.code),getEmployeeName:e=>e.name,getEmployeeDept:e=>e.dept,lm23IsArchived:e=>e?.hr_service_lifecycle?.status==='ended',...extras});
 vm.runInContext(extract('function lmPendingStatus(','function lmRefreshNotificationUI(')+extract('function hrNotificationActive(','async function hrNotificationMount(')+extract('function hrNotificationCodes(','function hrNotificationSelection(')+extract('function lmUnifiedAlertRows(','function lmUnifiedAlertsDraw('),ctx);
 return ctx;
}
const arr=a=>Array.from(a);
test('audience excludes ended or directory-inactive employees for company, department and selection',()=>{
 const c=context();assert.deepEqual(arr(c.hrNotificationCodes(people,'all','',new Set())),['101','104']);assert.deepEqual(arr(c.hrNotificationCodes(people,'department','HR',new Set())),['101']);assert.deepEqual(arr(c.hrNotificationCodes(people,'employees','',new Set(['102','103','104']))),['104']);
});
test('admin refreshes employee source at send time; manager uses existing authorized scope and active directory only',async()=>{
 let readCount=0,admin=true;
 const c=context({portalIsAdmin:()=>admin,readEmployeeSources:async()=>{readCount++;return [{...people[0],hr_service_lifecycle:{status:'ended'}},people[3]];},lmPortalReadScope:async()=>({mode:'reports'}),lmPortalReadDirectory:async()=>({101:people[0],103:people[2],104:{...people[3],portalActive:undefined}})});
 assert.deepEqual(arr((await c.hrNotificationRecipients({})).map(x=>x.code)),['101','104']);assert.equal(readCount,0);
 assert.deepEqual(arr((await c.hrNotificationRecipients({},true)).map(x=>x.code)),['104']);assert.equal(readCount,1);
 admin=false;assert.deepEqual(arr((await c.hrNotificationRecipients({},true)).map(x=>x.code)),['101']);assert.equal(readCount,1);
});
test('all 205 requests remain accessible, oldest first, filter by status, name and type; invalid timestamp is safe',()=>{
 const c=context();const byId=Object.fromEntries(Array.from({length:205},(_,i)=>['id'+String(i).padStart(3,'0'),{status:'Pending',createdAt:i+1}]));
 const state={leave_requests:{101:byId,104:{closed:{status:'Approved',createdAt:1000}}},attendance_requests:{104:{bad:{verificationStatus:'HELD',timestamp:1e90}}}};
 const rows=c.lmUnifiedAlertRows(state,'leave_requests','','pending',people);assert.equal(rows.length,205);assert.equal(rows[0].id,'id000');assert.equal(rows[204].id,'id204');
 const p1=c.lmUnifiedAlertsPage(rows,1),p2=c.lmUnifiedAlertsPage(rows,2),p3=c.lmUnifiedAlertsPage(rows,3);
 assert.equal(p1.rows.length,100);assert.equal(p2.rows[0].id,'id100');assert.equal(p3.rows.length,5);assert.equal(p3.end,205);
 assert.equal(c.lmUnifiedAlertsPage(rows,999).n,3);assert.equal(c.lmUnifiedAlertsPage([],99).n,1);
 assert.equal(c.lmUnifiedAlertRows(state,'','موظف رابع','closed',people).length,1);assert.equal(c.lmUnifiedAlertRows(state,'','104','pending',people)[0].time,0);
});
test('actual send rejects changed recipients before write, sends audit plus one message each atomically, clears successful draft',async()=>{
 const elements={ 'hr-notify-title':{value:'Notice'},'hr-notify-body':{value:'Message'},'hr-notify-send':{disabled:false,isConnected:true},'hr-notify-target':{value:'all'},'hr-notify-ack':{checked:true},'hr-notify-preview':{textContent:'Preview'} };
 let live=people,updates=[],dialogs=[],checks=0;const c=context({
  document:{getElementById:k=>elements[k]},portalAuth:{currentUser:{uid:'test'}},hrNotificationUid:'test',hrNotificationRows:people,hrSelectedNotificationCodes:new Set(),hrActivePage:'notifications',firebase:{database:{ServerValue:{TIMESTAMP:123}}},portalIsAdmin:()=>true,readEmployeeSources:async()=>live,
  lmPortalRequirePermission:async()=>({uid:'test'}),lmPortalPermissionDenied:()=>false,hrFilterNotificationEmployees:()=>{checks++;},
  lmDialog:async m=>{dialogs.push(m);return true;},essDb:{ref:p=>p?{push:()=>({key:'batch'})}:{update:async u=>updates.push(u)}}
 });
 vm.runInContext(extract('function hrNotificationSelection(','function hrPreviewNotification(')+extract('async function hrSendNotification(','// CODE 2 PILOT:'),c);
 live=[{...people[0],hr_service_lifecycle:{status:'ended'}},people[3]];
 await c.hrSendNotification();assert.equal(updates.length,0);assert.equal(elements['hr-notify-title'].value,'Notice');assert.equal(elements['hr-notify-send'].disabled,false);assert.match(dialogs.at(-1),/تغير نطاق/);
 live=people;await c.hrSendNotification();assert.equal(updates.length,1);assert.deepEqual(Object.keys(updates[0]).sort(),['notification_audit/batch','notifications/101/batch','notifications/104/batch']);assert.equal(updates[0]['notification_audit/batch'].recipientCount,2);assert.equal(updates[0]['notifications/101/batch'].requiresAcknowledgement,true);assert.equal(elements['hr-notify-title'].value,'');assert.equal(elements['hr-notify-body'].value,'');assert.equal(checks,1);
});
test('navigation and Firebase listeners isolate stale session, discard failed source; no request action writes',()=>{
 assert.match(app,/hrActivePage==='notifications'&&page!=='notifications'\)essStopListeners\(\)/);
 assert.match(app,/delete essRequestState\[path\];essRequestErrors\[path\]/);assert.match(app,/delete lmEssBadgeValues\[path\];lmEssBadgeErrors\.add\(path\)/);
 const fn=extract('function lmUnifiedAlertsDraw(','// Attendance workspace UI:');assert.doesNotMatch(fn,/\.(set|update|remove|push)\(/);assert.match(fn,/data-alert-next/);
});
