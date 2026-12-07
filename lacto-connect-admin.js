/* Explicit administrative processing of direct requests. */
(function(g){
'use strict';
async function approve(db,requester,id){
 const base=db.ref('lacto_connect');
 const result=await base.transaction(s=>{
  if(!s)return;
  const req=s.direct_requests?.[requester]?.[id];
  const target=s.directory?.[req?.targetCode]?.uid;
  if(!target||!Object.values(s.directory||{}).some(e=>e.uid===requester)||target===requester)return;
  if(g.LactoConnectDirectory.directId(requester,target)!==id)return;
  s.conversations=s.conversations||{};s.inbox=s.inbox||{};
  if(!s.conversations[id])s.conversations[id]={type:'direct',members:{[requester]:true,[target]:true}};
  for(const uid of [requester,target]){s.inbox[uid]=s.inbox[uid]||{};s.inbox[uid][id]=true;}
  delete s.direct_requests[requester][id];return s;
 },undefined,false);
 if(!result.committed)throw Error('Invalid or unavailable request');
}
g.approveLactoDirect=approve;
})(window);
