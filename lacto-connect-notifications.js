/* In-app notification watcher, independent of chat window. */
(function(g){
'use strict';
g.startLactoNotifications=function(db,auth,notify){
 const uid=auth.currentUser.uid,base=db.ref('lacto_connect'),inbox=base.child('inbox').child(uid),watchers=new Map();
 function detach(id){const w=watchers.get(id);if(w){w.ref.off('value',w.cb);watchers.delete(id);}}
 function update(s){const ids=new Set(Object.keys(s.val()||{}));for(const id of watchers.keys())if(!ids.has(id))detach(id);for(const id of ids){if(watchers.has(id))continue;const ref=base.child('messages').child(id).orderByKey().limitToLast(1);let ready=false,last=null;const cb=s=>{let m=null;s.forEach(x=>{m={key:x.key,...x.val()};});if(ready&&m&&m.key!==last&&m.senderUid!==uid)notify(id);last=m?.key;ready=true;};watchers.set(id,{ref,cb});ref.on('value',cb,()=>{});}}
 inbox.on('value',update,()=>{});return ()=>{inbox.off('value',update);for(const id of watchers.keys())detach(id);};
};
})(window);
