/* Shared minimal responsive conversation UI; no HTML injection. */
(function(g){
'use strict';
g.mountLactoConnect=function(root,db,auth){
 const client=g.createLactoConnect(db,auth);let stopMessages=()=>{},active=null;
 root.replaceChildren();
 const el=(tag,text,parent=root)=>{const n=document.createElement(tag);if(text)n.textContent=text;parent.append(n);return n;};
 el('h2','LACTO CONNECT — مجتمع لاكتو');
 const status=el('p','');const fail=e=>{status.textContent=e.message||String(e);};
 const search=el('input');search.placeholder='بحث بالكود أو الاسم / Search';
 const results=el('div'),inbox=el('div'),messages=el('div');messages.style.cssText='max-height:50vh;overflow:auto;white-space:pre-wrap';
 const input=el('textarea');input.placeholder='اكتب رسالة / Write a message';const send=el('button','إرسال / Send');send.disabled=true;
 search.oninput=async()=>{try{const q=search.value;const d=(await db.ref('lacto_connect/directory').once('value')).val();if(q!==search.value)return;results.replaceChildren();for(const e of g.LactoConnectDirectory.search(d,q)){const b=el('button',e.code+' — '+(e.name||e.nameEn),results);b.onclick=async()=>{try{await g.LactoConnectDirectory.openDirect(db,auth,e.code);status.textContent='طلب المحادثة قيد التجهيز';}catch(e){fail(e);}}}}catch(e){fail(e);}};
 const stopInbox=client.watchInbox(async snap=>{try{inbox.replaceChildren();for(const id of Object.keys(snap.val()||{})){const c=(await db.ref('lacto_connect/conversations').child(id).once('value')).val();if(!c)continue;const b=el('button',c.label||'محادثة فردية / Direct',inbox);b.onclick=()=>{stopMessages();active=id;send.disabled=false;messages.replaceChildren();stopMessages=client.watchMessages(id,s=>{messages.replaceChildren();s.forEach(m=>{const v=m.val();el('p',(v.senderUid===auth.currentUser?.uid?'أنا / Me: ':'')+v.text,messages);});messages.scrollTop=messages.scrollHeight;},fail);};}}catch(e){fail(e);}},fail);
 send.onclick=async()=>{if(!active)return;send.disabled=true;try{await client.send(active,input.value);input.value='';}catch(e){fail(e);}finally{send.disabled=false;}};
 return ()=>{stopInbox();stopMessages();root.replaceChildren();};
};
})(window);
