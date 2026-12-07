(function(g){
'use strict';
async function approve(db,requester,id){
 const base=db.ref('lacto_connect');
 const [req,directory]=await Promise.all([base.child('direct_requests').child(requester).child(id).once('value'),base.child('directory').once('value')]);
 const d=directory.val()||{},target=d[req.val()?.targetCode]?.uid;
 if(!target||!Object.values(d).some(e=>e.uid===requester)||target===requester||g.LactoConnectDirectory.directId(requester,target)!==id)throw Error('Invalid request');
 const ref=base.child('conversations').child(id);
 const existing=(await ref.once('value')).val();
 if(existing&&(existing.type!=='direct'||!existing.members?.[requester]||!existing.members?.[target]))throw Error('Conversation conflict');
 await base.update({['conversations/'+id]:existing||{type:'direct',members:{[requester]:true,[target]:true}},['inbox/'+requester+'/'+id]:true,['inbox/'+target+'/'+id]:true,['direct_requests/'+requester+'/'+id]:null});
}
g.approveLactoDirect=approve;
})(window);