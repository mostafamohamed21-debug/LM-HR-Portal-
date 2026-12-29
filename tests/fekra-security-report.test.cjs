'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../fekra-security-report.js');
const s=R.wall('2026-12-29','21:00'),end=R.shiftEnd(s),cut=s+10000;
const e=(at,action='in',other={})=>({at,action,actorCode:'155',...other});
const data={directory:{'101':{name:'Employee'},'102':{name:'Manager',isManager:true}},movements:{'101':{events:{old:e(s-1),first:e(s),late:e(cut+1,'out'),next:e(end)}},'102':{events:{m:e(s+1)}}},rosters:{'101':{r:e(s+2,'in',{reportedAt:s-86400000,reason:'paper'})}},transport:{route_01:{in:e(s+3,'in',{count:25,shiftStart:s}),out:e(s+4,'out',{count:23,shiftStart:s})},route_02:{in:e(s+4,'in',{count:-1,shiftStart:s})}},visits:{'102':{v:{createdAt:s+5,visitorName:'Visitor <tag>',actorCode:'155'}}}};
test('five independent reports, server-time cutoff, exact shift and supplement',()=>{
 const b=R.build(data,s,cut);assert.deepEqual(R.KEYS.map(k=>b[k].original.length),[1,1,1,2,1]);assert.equal(b.employees.supplement.length,1);assert.equal(b.employees.supplement[0].action,'out');assert.equal(b.rosters.original[0].reportedAt,s-86400000);assert.equal(b.visits.original[0].visitor,'Visitor <tag>');assert.equal(b.transport.original[0].name,R.ROUTES[0]);assert.equal(R.summary(b.transport.original).inPassengers,25);assert.equal(R.summary(b.transport.original).outPassengers,23);
 assert.notEqual(R.fingerprint(b,'employees'),R.fingerprint(R.build(data,s,cut+1),'employees'));assert.equal(R.fingerprint(b,'managers'),R.fingerprint(R.build(data,s,cut+1),'managers'));
});
test('Cairo shift windows include midnight and DST; boundary is exclusive',()=>{assert.equal(R.shiftAt(end-1),s);assert.equal(R.shiftAt(end),end);assert.equal(R.shiftEnd(R.wall('2026-04-23','21:00'))-R.wall('2026-04-23','21:00'),11*3600000);assert.equal(R.shiftEnd(R.wall('2026-10-29','21:00'))-R.wall('2026-10-29','21:00'),13*3600000);assert.throws(()=>R.wall('2026-02-31','09:00'));});
test('marker must contain all five reviews and a valid cutoff',()=>{const m={shiftStart:s,at:cut+100,reviewedThrough:cut,actorCode:'155',reviews:Object.fromEntries(R.KEYS.map(k=>[k,{reviewed:true,note:''}]))};assert.ok(R.validMarker(m,s));assert.ok(!R.validMarker({...m,reviewedThrough:end},s));assert.ok(!R.validMarker({...m,reviews:{...m.reviews,visits:{reviewed:false,note:''}}},s));});
