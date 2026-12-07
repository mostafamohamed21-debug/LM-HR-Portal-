/* Lacto Connect RTDB client — isolated foundation, Firebase v8.
 * Requires authenticated Firebase user and deployed membership rules.
 * No root listeners, no automatic writes on load.
 */
(function(global){
'use strict';
function createConnect(db, auth){
 const base=db.ref('lacto_connect');
 function uid(){const u=auth.currentUser;if(!u)throw Error('Authentication required');return u.uid;}
 function key(v){if(typeof v!=='string'||!v||/[.#$\[\]\/]/.test(v))throw Error('Invalid key');return v;}
 function watch(query,callback,onError){query.on('value',callback,onError);return ()=>query.off('value',callback);}
 return Object.freeze({
 watchInbox(callback,onError){return watch(base.child('inbox').child(uid()),callback,onError);},
 watchMessages(id,callback,onError){uid();return watch(base.child('messages').child(key(id)).orderByKey().limitToLast(50),callback,onError);},
 async send(id,text){const senderUid=uid();text=String(text).trim();if(!text||text.length>4000)throw Error('Invalid message length');const ref=base.child('messages').child(key(id)).push();await ref.set({senderUid,text,createdAt:global.firebase.database.ServerValue.TIMESTAMP});return ref.key;},
 async markRead(id,messageId){return base.child('read_state').child(key(id)).child(uid()).set({messageId:key(messageId),updatedAt:global.firebase.database.ServerValue.TIMESTAMP});},
 watchReadState(id,callback,onError){uid();return watch(base.child('read_state').child(key(id)),callback,onError);}
 });
}
global.createLactoConnect=createConnect;
})(window);
