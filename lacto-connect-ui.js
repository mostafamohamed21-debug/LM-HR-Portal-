/* Shared minimal responsive conversation UI; no HTML injection. */
(function(g){
'use strict';
g.mountLactoConnect=function(root,db,auth){
 const client=g.createLactoConnect(db,auth);let stopMessages=()=>{},active=null;
 root.replaceChildren();
 const el=(tag,text,parent=root)=>{const n=document.createElement(tag);if(text)n.textContent=text;parent.append(n);return n;};
 root.classList.add('lc-shell');
 const header=el('header','');header.className='lc-header';el('h2','LACTO CONNECT — مجتمع لاكتو',header);el('small','Internal Communication System',header);
 const layout=el('div');layout.className='lc-layout';
 const sidebar=el('aside','',layout);sidebar.className='lc-sidebar';el('h3','المحادثات / Conversations',sidebar);
 const thread=el('section','',layout);thread.className='lc-thread';const heading=el('h3','اختر محادثة / Select a conversation',thread);
 const status=el('p','');const fail=e=>{status.textContent=e.message||String(e);};
 const search=el('input','',sidebar);search.placeholder='بحث بالكود أو الاسم / Search';
 const results=el('div','',sidebar),inbox=el('div','',sidebar),messages=el('div','',thread);results.className='lc-results';inbox.className='lc-inbox';messages.className='lc-messages';
 const composer=el('div','',thread);composer.className='lc-composer';const input=el('textarea','',composer);input.placeholder='اكتب رسالة / Write a message';const send=el('button','إرسال / Send',composer);send.disabled=true;
 search.oninput=async()=>{try{const q=search.value;const d=(await db.ref('lacto_connect/directory').once('value')).val();if(q!==search.value)return;results.replaceChildren();for(const e of g.LactoConnectDirectory.search(d,q)){const b=el('button',e.code+' — '+(e.name||e.nameEn),results);b.onclick=async()=>{try{await g.LactoConnectDirectory.openDirect(db,auth,e.code);status.textContent='طلب المحادثة قيد التجهيز';}catch(e){fail(e);}}}}catch(e){fail(e);}};
 const stopInbox=client.watchInbox(async snap=>{try{inbox.replaceChildren();for(const id of Object.keys(snap.val()||{})){const c=(await db.ref('lacto_connect/conversations').child(id).once('value')).val();if(!c)continue;const b=el('button',c.label||'محادثة فردية / Direct',inbox);b.onclick=()=>{stopMessages();active=id;heading.textContent=c.label||'محادثة فردية / Direct';send.disabled=false;messages.replaceChildren();stopMessages=client.watchMessages(id,s=>{messages.replaceChildren();s.forEach(m=>{const v=m.val();const bubble=el('article','',messages);bubble.className='lc-bubble'+(v.senderUid===auth.currentUser?.uid?' lc-mine':'');el('div',v.text,bubble);el('small',new Date(v.createdAt||0).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}),bubble);});messages.scrollTop=messages.scrollHeight;},fail);};}}catch(e){fail(e);}},fail);
 send.onclick=async()=>{if(!active)return;send.disabled=true;try{await client.send(active,input.value);input.value='';}catch(e){fail(e);}finally{send.disabled=false;}};
 return ()=>{stopInbox();stopMessages();root.replaceChildren();};
};
})(window);
