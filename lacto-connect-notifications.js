/* In-app notification watcher, independent of chat window. */
(function(g){
'use strict';
let audio=null,lastAlert=0;
const prefs={message:true,admin:true,send:true,vibrate:true};
try{Object.assign(prefs,JSON.parse(localStorage.getItem('lc-alert-prefs')||'{}'));}catch(e){}
function unlock(){try{const C=g.AudioContext||g.webkitAudioContext;if(C){audio=audio||new C();if(audio.state==='suspended')audio.resume().catch(()=>{});}}catch(e){}}
document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);
g.lactoAlert=function(kind){if(kind!=='send'){if(Date.now()-lastAlert<350)return;lastAlert=Date.now();}try{if(prefs[kind]&&audio?.state==='running'){const notes=kind==='send'?[520]:kind==='admin'?[660,880,1040]:[740,980];notes.forEach((hz,i)=>{const t=audio.currentTime+i*.13,o=audio.createOscillator(),a=audio.createGain();o.type='sine';o.frequency.value=hz;a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(.12,t+.015);a.gain.exponentialRampToValueAtTime(.0001,t+.12);o.connect(a);a.connect(audio.destination);o.start(t);o.stop(t+.13);});}if(kind!=='send'&&prefs.vibrate)navigator.vibrate?.(kind==='admin'?[120,80,120]:[90,50,90]);}catch(e){}};
g.lactoAlertSettings=function(){const existing=document.getElementById('lc-alert-settings');if(existing){existing.remove();return;}const panel=document.createElement('div');panel.id='lc-alert-settings';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Sound settings');panel.style.cssText='position:fixed;z-index:2147483000;top:50%;left:50%;transform:translate(-50%,-50%);width:min(320px,90vw);padding:18px;background:#172333;color:#fff;border:1px solid #64748b;border-radius:14px;box-shadow:0 8px 40px #0006;display:grid;gap:12px';for(const [key,label] of Object.entries({message:'صوت الرسائل الواردة / Incoming',admin:'صوت الإشعارات / Notices',send:'صوت الإرسال / Sent',vibrate:'الاهتزاز / Vibration'})){const row=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=!!prefs[key];input.style.cssText='width:auto;margin:0 8px';input.onchange=()=>{prefs[key]=input.checked;try{localStorage.setItem('lc-alert-prefs',JSON.stringify(prefs));}catch(e){}};row.append(input,document.createTextNode(label));panel.append(row);}const test=document.createElement('button');test.textContent='اختبار الصوت / Test';test.onclick=()=>{unlock();g.lactoAlert('message');};const close=document.createElement('button');close.textContent='إغلاق / Close';close.onclick=()=>panel.remove();panel.append(test,close);document.body.append(panel);};

g.startLactoNotifications=function(db,auth,notify){
 const uid=auth.currentUser.uid,base=db.ref('lacto_connect'),inbox=base.child('inbox').child(uid),watchers=new Map();
 function detach(id){const w=watchers.get(id);if(w){w.ref.off('value',w.cb);watchers.delete(id);}}
 function update(s){const ids=new Set(Object.keys(s.val()||{}));for(const id of watchers.keys())if(!ids.has(id))detach(id);for(const id of ids){if(watchers.has(id))continue;const ref=base.child('messages').child(id).orderByKey().limitToLast(1);let ready=false,last=null;const cb=s=>{let m=null;s.forEach(x=>{m={key:x.key,...x.val()};});if(ready&&m&&m.key!==last&&m.senderUid!==uid){g.lactoAlert('message');notify(id);}last=m?.key;ready=true;};watchers.set(id,{ref,cb});ref.on('value',cb,()=>{});}}
 inbox.on('value',update,()=>{});return ()=>{inbox.off('value',update);for(const id of watchers.keys())detach(id);};
};
})(window);
