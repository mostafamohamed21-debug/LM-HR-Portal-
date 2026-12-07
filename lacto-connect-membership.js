/* Pure membership planner. Run only in a trusted administrative workflow.
 * Input: normalized employee records from the existing ESS directory.
 * No database writes; caller must validate authority and reconcile membership.
 */
(function(global){
'use strict';
function plan(employees){
 const directory=Object.create(null), groups=Object.create(null), seen=new Set();
 function add(id,type,uid,label){if(!groups[id])groups[id]={type,label,members:Object.create(null)};groups[id].members[uid]=true;}
 function safe(v){return typeof v==='string' && !!v && !/[.#$\[\]\/]/.test(v);}
 for(const [code,e] of Object.entries(employees||{})){
  if(!e||e.status!=='Active'||!safe(code)||!safe(e.authUid))continue;
  if(seen.has(e.authUid))throw Error('Duplicate ESS identity: '+code);
  seen.add(e.authUid);
  directory[code]={uid:e.authUid};
  add('company','channel',e.authUid,'Lacto Misr');
  const department=String(e.departmentId||'').trim(),section=String(e.sectionId||'').trim();
  if(safe(department))add('department_'+encodeURIComponent(department).replace(/\./g,'%2E'),'department',e.authUid,department);
  if(safe(department)&&safe(section))add('section_'+JSON.stringify([department,section]).split('').map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join(''),'section',e.authUid,section);
 }
 const inbox=Object.create(null);
 for(const [id,g] of Object.entries(groups))for(const uid of Object.keys(g.members)){if(!inbox[uid])inbox[uid]=Object.create(null);inbox[uid][id]=true;}
 return {directory,groups,inbox};
}
global.planLactoConnectMembership=plan;
})(typeof window==='undefined'?globalThis:window);
