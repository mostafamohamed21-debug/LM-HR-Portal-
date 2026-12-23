'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const settings=require('../portal-settings.js'),app=fs.readFileSync(__dirname+'/../app.js','utf8'),html=fs.readFileSync(__dirname+'/../index.html','utf8'),css=fs.readFileSync(__dirname+'/../portal-settings.css','utf8');
function storage(){const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),values:()=>[...m.values()]};}
test('theme and remembrance preferences persist per UID, preserve approved dark default and reject malformed settings',()=>{
 const s=storage();assert.deepEqual(settings.readPrefs(s,'account-a'),{theme:'dark',dhikr:true});assert.equal(settings.writePrefs(s,'account-a',{theme:'light',dhikr:false,password:'DO_NOT_STORE'}),true);assert.deepEqual(settings.readPrefs(s,'account-a'),{theme:'light',dhikr:false});assert.deepEqual(settings.readPrefs(s,'account-b'),{theme:'dark',dhikr:true});assert.doesNotMatch(s.values().join(''),/DO_NOT_STORE/);assert.deepEqual(settings.clean({theme:'bad',dhikr:'false'}),{theme:'dark',dhikr:true});assert.equal(settings.writePrefs(null,'account-a',{}),false);assert.equal(settings.DHIKR.length,36);assert.equal(new Set(settings.DHIKR).size,36);
});
test('password change validates locally; reauthenticates own identity before Firebase Auth update',async()=>{
 const calls=[],user={uid:'u',email:'test@example.test',providerData:[{providerId:'password'}],reauthenticateWithCredential:async()=>calls.push('reauth'),updatePassword:async()=>calls.push('update')},auth={currentUser:user};
 const args={auth,credential:(email,old)=>{assert.equal(email,user.email);assert.equal(old,'old-test-password');return {test:true};},current:'old-test-password',next:'new-test-password',confirm:'new-test-password'};
 assert.equal(settings.validatePassword('old','123','123'),'TOO_SHORT');assert.equal(settings.validatePassword('old','test-password','wrong'),'MISMATCH');assert.equal(settings.validatePassword('test-password','test-password','test-password'),'UNCHANGED');
 await assert.rejects(settings.changePassword({...args,confirm:'bad'}),/MISMATCH/);assert.deepEqual(calls,[]);
 await settings.changePassword(args);assert.deepEqual(calls,['reauth','update']);
});
test('failed reauthentication or switched session never updates password',async()=>{
 let updates=0;const user={uid:'u',email:'test@example.test',providerData:[{providerId:'password'}],reauthenticateWithCredential:async()=>{throw Error('bad credential')},updatePassword:async()=>updates++};const auth={currentUser:user};const args={auth,credential:()=>({}),current:'old-test-password',next:'new-test-password',confirm:'new-test-password'};
 await assert.rejects(settings.changePassword(args),/bad credential/);assert.equal(updates,0);user.reauthenticateWithCredential=async()=>{auth.currentUser={uid:'other'}};await assert.rejects(settings.changePassword(args),/AUTH_CHANGED/);assert.equal(updates,0);
});
const bellSource=app.slice(app.indexOf('const LM_BELL_READ_PREFIX='),app.indexOf('function lmBellCss()'));
function bellHarness(shared=storage(),tab=storage()){
 const ctx=vm.createContext({localStorage:shared,sessionStorage:tab,lmRenewalCurrent:()=>true,lmRenewalBell(){},hrText:(a,b)=>a,lmPayReturnAlertRows:()=>[{month:'2026-12',sourceVersion:123,stage:'PAYROLL',note:'reason',at:100}],lmPayWorkspaceMonthLabel:x=>x,lmRenewalState:row=>row.review?'renew':'pending',getEmployeeName:()=> 'موظف تجريبي',essPilotReady:()=>false});
 vm.runInContext(bellSource,ctx);return ctx;
}
const sess=uid=>({uid,admin:true,rows:[{code:'122',period:{due:true,end:'2027-01-31'},employee:{},review:null}]});
test('reading renewal and payroll notification persists after reload with same UID; new event remains unread',()=>{
 const local=storage(),tab=storage(),ctx=bellHarness(local,tab),first=sess('a');const list=ctx.lmBellItems(first);assert.equal(list.length,2);ctx.lmBellMarkRead(first,list.map(x=>x.key));assert.equal(ctx.lmBellUnread(first).length,0);
 const reload=bellHarness(local,storage()),second=sess('a');assert.equal(reload.lmBellUnread(second).length,0);assert.equal(reload.lmBellItems(second).length,2);assert.equal(reload.lmBellUnread(sess('b')).length,2);
 second.rows[0].review={at:200};assert.equal(reload.lmBellUnread(second).length,1);assert.equal(reload.lmBellUnread(second)[0].type,'renewal');
});
test('blocked localStorage falls back to tab session storage and persists on reload',()=>{
 const denied={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}},tab=storage(),ctx=bellHarness(denied,tab),first=sess('a');ctx.lmBellMarkRead(first,ctx.lmBellItems(first).map(x=>x.key));assert.equal(bellHarness(denied,tab).lmBellUnread(sess('a')).length,0);
});
test('single center defaults to unread and old payroll banner mount no longer inserts standalone panel',()=>{
 assert.match(app,/const m=\{el,bell,filter:'unread'\}/);assert.match(app,/session\.inboxFilter\|\|'unread'/);assert.match(app,/key:'inbox',label:t\('الإشعارات الواردة'/);const fn=app.slice(app.indexOf('function lmPayReturnAlertsMount('),app.indexOf('function lmRenewalStop()'));assert.match(fn,/lmNotificationInboxDraw/);assert.doesNotMatch(fn,/prepend|createElement/);
 assert.match(html,/id="lm-settings-button"/);assert.match(html,/<\/header>\s*<section id="lm-dhikr-strip"/);assert.match(html,/src="portal-settings\.js\?v=/);assert.match(css,/body\.portal-signed-in\[data-theme=light\]/);
});
test('header preferences apply to signed-in UI and reset on account switch/logout',()=>{
 const source=fs.readFileSync(__dirname+'/../portal-settings.js','utf8'),classes=new Set(['portal-signed-in']),storageMock=storage(),nodes=new Map(),timers=new Map();let serial=0;
 function node(tag='div'){return {tag,children:[],textContent:'',className:'',style:{setProperty(){},removeProperty(){}},dataset:{},hidden:false,value:'',open:false,checked:false,isConnected:true,attrs:{},listeners:{},append(...x){this.children.push(...x)},replaceChildren(){this.children=[];this.textContent=''},get firstElementChild(){return this.children[0]},getBoundingClientRect(){return {width:5760}},matches(){return false},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,f){this.listeners[k]=f},querySelectorAll(){return []},remove(){this.isConnected=false},showModal(){this.open=true},close(){this.open=false;this.listeners.close?.()},focus(){}}}
 const body=node('body');body.classList={contains:x=>classes.has(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x),remove:x=>classes.delete(x)};
 const gear=node('button'),strip=node('section'),txt=node('span');nodes.set('lm-settings-button',gear);nodes.set('lm-dhikr-strip',strip);nodes.set('lm-dhikr-text',txt);
 const mq={matches:true,addEventListener(k,f){this.change=f},removeEventListener(){delete this.change}};
 const ctx=vm.createContext({document:{body,hidden:false,activeElement:gear,getElementById:id=>nodes.get(id),createElement:node},portalAuth:{currentUser:{uid:'a'}},portalInitialized:true,localStorage:storageMock,currentLang:'ar',hrText:(a,b)=>a,window:{matchMedia:()=>mq},setInterval:fn=>{const id=++serial;timers.set(id,fn);return id;},clearInterval:id=>timers.delete(id)});
 vm.runInContext(source,ctx);ctx.lmPortalSettingsStart();assert.equal(body.dataset.theme,'dark');assert.equal(strip.hidden,false);assert.equal(gear.hidden,false);assert.equal(timers.size,1);const first=txt.textContent;[...timers.values()][0]();assert.notEqual(txt.textContent,first);
 mq.matches=false;mq.change();assert.equal(timers.size,0);assert.equal(strip.dataset.mode,'ticker');assert.equal(txt.children.length,2);assert.deepEqual(txt.children[0].children.map(x=>x.textContent),settings.DHIKR);assert.deepEqual(txt.children[1].children.map(x=>x.textContent),settings.DHIKR);assert.equal(txt.children[1].attrs['aria-hidden'],'true');const firstGroup=txt.children[0];ctx.lmPortalSettingsRefresh();assert.equal(txt.children[0],firstGroup);
 mq.matches=true;mq.change();assert.equal(strip.dataset.mode,'quiet');assert.equal(timers.size,1);assert.equal(txt.children.length,0);
 ctx.lmPortalSettingsOpen();const d=body.children.at(-1),pref=d.children[1],themes=pref.children[2];themes.children[2].onclick();assert.equal(body.dataset.theme,'light');assert.equal(classes.has('light-theme'),true);const toggle=pref.children[3].children[0];toggle.checked=false;toggle.onchange();assert.equal(strip.hidden,true);assert.equal(timers.size,0);
 ctx.lmPortalSettingsStop();assert.equal(body.dataset.theme,undefined);assert.equal(gear.hidden,true);ctx.lmPortalSettingsStart();assert.equal(body.dataset.theme,'light');assert.equal(strip.hidden,true);
 ctx.portalAuth.currentUser={uid:'b'};ctx.lmPortalSettingsStart();assert.equal(body.dataset.theme,'dark');assert.equal(strip.hidden,false);ctx.lmPortalSettingsStop();assert.equal(timers.size,0);
});
test('inbox renders unread only, then keeps marked notification in All without claiming approval',()=>{
 const ctx=bellHarness(),session=sess('a'),panel={children:[],dataset:{},className:'',replaceChildren(){this.children=[]},append(...x){this.children.push(...x)}};
 function el(tag){return {tag,children:[],className:'',dataset:{},textContent:'',disabled:false,attrs:{},setAttribute(k,v){this.attrs[k]=v},append(...x){this.children.push(...x)}}}
 Object.assign(ctx,{hrActivePage:'notifications',lmRenewalSession:session,document:{getElementById:()=>({querySelector:()=>panel}),createElement:el},lmPayReturnAlertsError:()=>false,lmRenewalBell:()=>ctx.lmNotificationInboxDraw(session,panel)});
 vm.runInContext(app.slice(app.indexOf('function lmNotificationInboxEnsure('),app.indexOf('function lmRenewalStop()')),ctx);
 ctx.lmNotificationInboxDraw(session,panel);const row=panel.children.at(-1).children[0];assert.equal(row.dataset.unread,'true');const mark=row.children[1].children[0];mark.onclick();assert.equal(panel.children.at(-1).children.length,1);const actions=panel.children[0].children[1];actions.children[1].onclick();assert.equal(panel.children.at(-1).children.length,2);assert.ok(panel.children.at(-1).children.some(r=>r.dataset.unread==='false'));assert.equal(session.rows[0].review,null);
});

test('ticker moves rightward seamlessly, pauses for mouse or keyboard, and has reduced-motion mode',()=>{
 assert.match(css,/@keyframes lm-dhikr-scroll\{from\{transform:translateX\(-50%\)\}to\{transform:translateX\(0\)\}\}/);assert.match(css,/animation:lm-dhikr-scroll[^;]+ linear infinite/);assert.match(css,/:is\(:hover,:focus-within\) #lm-dhikr-text\{animation-play-state:paused\}/);assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);assert.match(html,/id="lm-dhikr-strip" hidden tabindex="0"/);
});
