/* Administrative membership synchronization and directory search.
 * Call only with an authorized Portal session. Rules integration required.
 */
(function(g){
'use strict';
const field=(r,...names)=>{const m=Object.fromEntries(Object.entries(r||{}).map(([k,v])=>[k.trim().toLowerCase(),v]));for(const n of names){const v=m[n.toLowerCase()];if(v!=null&&v!=='')return String(v).trim();}return '';};
const valid=s=>typeof s==='string'&&s.length>0&&!/[.#$\[\]\/]/.test(s);
const normalize=s=>String(s||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').toLowerCase().trim();
async function sync(db){
 const [employees,accounts]=await Promise.all(['employees_v2','ess_accounts'].map(p=>db.ref(p).once('value').then(s=>s.val()||{})));
 const records={},directory={};
 for(const [code,a] of Object.entries(accounts)){
  const e=employees[code];if(!e||a.status!=='Active'||!valid(a.authUid)||!valid(code))continue;
  records[code]={status:a.status,authUid:a.authUid,departmentId:field(e,'الإدارة','department'),sectionId:field(e,'القسم','section')};
  directory[code]={uid:a.authUid,name:field(e,'اسم الموظف','name'),nameEn:field(e,'emp_name _en'),department:records[code].departmentId};
 }
 const plan=g.planLactoConnectMembership(records);
 const base=db.ref('lacto_connect');
 await base.transaction(current=>{
  const state=current||{};const conversations=state.conversations||{};
  for(const [id,c] of Object.entries(conversations))if(['channel','department','section'].includes(c.type)&&!plan.groups[id])delete conversations[id];
  for(const [id,c] of Object.entries(plan.groups))conversations[id]={...conversations[id],...c};
  const active=new Set(Object.values(directory).map(e=>e.uid));
  const inbox=plan.inbox;
  for(const [id,c] of Object.entries(conversations))if(c.type==='direct')for(const uid of Object.keys(c.members||{}))if(active.has(uid)){if(!inbox[uid])inbox[uid]={};inbox[uid][id]=true;}
  return {...state,conversations,directory,inbox};
 },undefined,false);
 return Object.keys(directory).length;
}
function search(directory,query){const q=normalize(query);if(!q)return [];return Object.entries(directory||{}).filter(([code,e])=>[code,e.name,e.nameEn].some(v=>normalize(v).includes(q))).slice(0,30).map(([code,e])=>({code,...e}));}
function directId(a,b){if(!valid(a)||!valid(b)||a===b)throw Error('Invalid participants');return 'direct_'+[a,b].sort().map(s=>Array.from(s).map(c=>c.codePointAt(0).toString(16).padStart(6,'0')).join('')).join('_');}
async function openDirect(db,auth,code){
 const me=auth.currentUser?.uid;if(!me||!valid(code))throw Error('Invalid identity');
 const target=(await db.ref('lacto_connect/directory').child(code).once('value')).val();
 if(!target)throw Error('Employee unavailable');
 const id=directId(me,target.uid);
 // Request only: authorized administrative processing must verify both active identities.
 await db.ref('lacto_connect/direct_requests').child(me).child(id).set({targetCode:code});
 return id;
}
g.LactoConnectDirectory=Object.freeze({sync,search,directId,openDirect});
})(window);
