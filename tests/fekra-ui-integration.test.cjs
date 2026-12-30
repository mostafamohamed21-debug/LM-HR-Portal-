'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const gate=fs.readFileSync(__dirname+'/../security-gate.html','utf8');
const report=fs.readFileSync(__dirname+'/../fekra-security-report.js','utf8');
const app=fs.readFileSync(__dirname+'/../app.js','utf8');
function fixture(){
 let resolve,writes=[];
 const c=vm.createContext({transportCount:Number,gateShiftStart:()=>1,gateServerNow:()=>100,auth:{currentUser:{uid:'u'}},operator:'155',activePage:'transport',canCreate:()=>true,transportReady:true,transportPending:new Set(),transportStart:1,transportRoutes:['route'],transportRouteId:()=> 'route_01',transportCanRecord:()=>true,transportData:{},transportDrafts:new Map(),drawTransport:()=>{},el:()=>({textContent:''}),FekraUI:{confirm:()=>new Promise(r=>resolve=r)},db:{ref:p=>({set:async value=>writes.push({p,value})})},firebase:{database:{ServerValue:{TIMESTAMP:123}}}});
 vm.runInContext(gate.match(/^async function recordTransport\(.*$/m)[0],c);
 return {c,writes,confirm:v=>resolve(v)};
}
test('gate transport cancellation and changed account/shift/page during in-app confirmation cannot write',async()=>{
 for(const mutate of [c=>{c.activePage='security'},c=>{c.auth.currentUser.uid='other'},c=>{c.transportStart=2},c=>{c.operator='358'},c=>{c.transportPending.add('route_01')}]){
  const f=fixture();const p=f.c.recordTransport('route_01','route','in',25);mutate(f.c);f.confirm(true);await p;assert.equal(f.writes.length,0);
 }
 const f=fixture();const p=f.c.recordTransport('route_01','route','in',25);f.confirm(false);await p;assert.equal(f.writes.length,0);
});
test('confirmed gate movement keeps original path, actor, server timestamp and count',async()=>{
 const f=fixture(),p=f.c.recordTransport('route_01','route','in',25);f.confirm(true);await p;assert.equal(f.writes.length,1);const w=f.writes[0];assert.equal(w.p,'security_transport_movements/1/route_01/in');assert.equal(w.value.at,123);assert.equal(w.value.actorUid,'u');assert.equal(w.value.actorCode,'155');assert.equal(w.value.count,25);
});
test('shared calendar and dialog loaded before business scripts; no native browser confirmations in reviewed gate flows',()=>{
 for(const text of [gate,fs.readFileSync(__dirname+'/../index.html','utf8')]){assert.ok(text.indexOf('fekra-ui.js?v=')<text.indexOf('fekra-security-report.js?v='));assert.match(text,/fekra-ui\.css\?v=/);}
 assert.doesNotMatch(gate,/window\.confirm\(/);assert.doesNotMatch(report,/defaultView\.confirm\(/);
 assert.match(report,/sequence!==beforeSequence\|\|JSON\.stringify\(draft\)!==draftSnapshot/);
 assert.match(gate,/codes\.some\(c=>!rosterSelected\.has\(c\)\)/);assert.match(app,/return window\.FekraUI\.message\(message,\{ask,field,lang:currentLang\}\)/);
});
