'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const D=require('../fekra-decision-delivery.js');
const rows=[{code:'101',department:'hr',sectionKey:D.sectionKey('hr','service')},{code:'102',department:'hr',sectionKey:D.sectionKey('hr','pay')},{code:'103',department:'finance',sectionKey:D.sectionKey('finance','service')},{code:'104',department:'hr',sectionKey:D.sectionKey('hr','service'),active:false}];
const make=(a,extra={})=>{const record={number:'1',year:'2027',status:'REGISTERED',type:'general',documentType:'instruction',title:'Safety',body:'Read policy',requiresAcknowledgement:true,testMode:false,audience:a,...extra};return {...record,history:{1:structuredClone(record)}};};
const audience=D.resolve(rows,'DEPARTMENTS',['hr']);
test('scope is explicit, active only, sections qualified by department, no empty or stale keys',()=>{
 assert.deepEqual(D.resolve(rows,'ALL').codes,['101','102','103']);assert.deepEqual(audience.codes,['101','102']);assert.deepEqual(D.resolve(rows,'SECTIONS',[D.sectionKey('finance','service')]).codes,['103']);
 assert.deepEqual(D.resolve(rows,'EMPLOYEES',['103','101','101']).codes,['101','103']);
 for(const [m,k] of [['',[]],['ALL',['hr']],['EMPLOYEES',['104']],['SECTIONS',['service']],['DEPARTMENTS',[]]])assert.throws(()=>D.resolve(rows,m,k));
});
test('registered audience is frozen and history verified; legacy pilot stays code 2; missing new scope fails closed',()=>{
 const record=make(audience);assert.deepEqual(D.audienceOf(record).codes,['101','102']);assert.deepEqual(D.audienceOf({year:'2026'}).codes,['2']);assert.throws(()=>D.audienceOf({year:'2027'}));
 const altered=structuredClone(record);altered.audience.codes[1]='103';assert.throws(()=>D.audienceOf(altered));assert.ok(D.validAudience({...D.resolve(rows,'ALL'),keys:undefined}));
});
test('company holidays and raises cannot use narrow scope; targeted hours reuse existing modes; private promotions and transfers are isolated',()=>{
 for(const d of [{type:'holiday'},{annualRaise:{year:2027}},{holidayCorrection:{}}])assert.throws(()=>D.validateEffect(d,audience),/DECISION_COMPANY_SCOPE/);
 const a=D.resolve(rows,'EMPLOYEES',['101']);assert.ok(D.validateEffect({temporaryHours:{scope:'EMPLOYEES',codes:['101']}},a));assert.throws(()=>D.validateEffect({temporaryHours:{scope:'ALL',codes:['101']}},a));
 const p={reviewedEffects:[{type:'promotion',reviewStatus:'accepted',scope:'101'}]};assert.ok(D.validateEffect(p,a));assert.throws(()=>D.validateEffect(p,audience));assert.throws(()=>D.validateEffect({reviewedEffects:[...p.reviewedEffects,{type:'transfer',reviewStatus:'accepted',scope:'102'}]},a));
});
test('delivery confirms persisted messages, retry only missing, read-only progress and acknowledgements preserved',async()=>{
 const data=new Map(),writes=[],record=make(audience),key='2027-1',base='notifications/',path=c=>base+c+'/decision-'+key;
 let fail=true,allow=true;const db={ref:p=>({once:async()=>{if(fail&&p===path('102'))throw Error('offline');return {val:()=>structuredClone(data.get(p)??null)};},transaction:async f=>{const v=f(data.get(p)??null);if(v!==undefined){data.set(p,structuredClone(v));writes.push(p);}}})};
 const opts={db,key,record,uid:'admin',stamp:100,guard:()=>allow,send:true};
 let result=await D.process(opts);assert.equal(result.delivered,1);assert.equal(result.counts.ERROR,1);assert.deepEqual(writes,[path('101')]);
 data.get(path('101')).acknowledgement={status:'ACKNOWLEDGED',at:200,reason:''};fail=false;
 result=await D.process({...opts,send:false});assert.equal(result.counts.ACKNOWLEDGED,1);assert.equal(result.counts.MISSING,1);assert.equal(writes.length,1);
 result=await D.process(opts);assert.equal(result.delivered,2);assert.equal(result.counts.ACKNOWLEDGED,1);assert.equal(data.get(path('101')).acknowledgement.at,200);assert.deepEqual(writes,[path('101'),path('102')]);
 data.get(path('102')).body='different';result=await D.process(opts);assert.equal(result.counts.CONFLICT,1);assert.equal(writes.length,2);
 allow=false;result=await D.process(opts);assert.equal(result.counts.STALE,2);assert.equal(writes.length,2);
 assert.deepEqual([...data.keys()].sort(),[path('101'),path('102')]);
});
test('existing attendance matching/correction still recognizes section and employee codes; no automatic wage changes',()=>{
 const app=fs.readFileSync('app.js','utf8'),cut=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
 const c=vm.createContext({lmV5ShiftDept:e=>e.d,lmV5ShiftAdd:(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10)});
 vm.runInContext(cut('function lmTemporaryHoursMatches(','function lmHolidayRanges('),c);
 const rules=[{scope:'SECTIONS',codes:['101'],from:'2027-01-01',to:'2027-01-03',shift:'A',start:'10:00',end:'17:00'},{scope:'DEPARTMENTS',departments:['hr'],from:'2027-01-01',to:'2027-01-03',shift:'B'}];
 assert.equal(c.lmTemporaryHoursFor(rules,'101','2027-01-02','A',{d:'hr'}),rules[0]);assert.equal(c.lmTemporaryHoursFor(rules,'102','2027-01-02','A',{d:'hr'}),null);assert.equal(c.lmTemporaryHoursFor(rules,'102','2027-01-02','B',{d:'hr'}),rules[1]);
 const records={'2027-1':{type:'holiday',status:'REGISTERED',from:'2027-01-07',to:'2027-01-07'},'2027-2':{status:'REGISTERED',documentType:'decision',holidayCorrection:{approved:true,originalId:'2027-1',action:'replace',effectiveDate:'2027-01-01',from:'2027-01-08',to:'2027-01-08'}}};
 assert.equal(JSON.stringify(c.lmDecisionCorrectionRanges(records,'2027-01-02')),JSON.stringify([{from:'2027-01-08',to:'2027-01-08'}]));
 assert.match(app,/d\.annualRaise=\{year,rate,effectiveDate:date,mode:'PREVIEW_ONLY'\}/);
 assert.match(app,/lmPayWorkspaceSelectTab\(lmPayWorkspace,'raise'\)/);
 assert.doesNotMatch(app,/Register officially and send to pilot employee 2/);
});
