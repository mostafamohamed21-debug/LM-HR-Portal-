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
 const adminUid=g.firebase.auth().currentUser?.uid;
 if(adminUid!=='iwiAJHISsqaMAVtT3NG3SNqaQ7m2')throw Error('Authorized Portal session required');
 if(!Object.values(records).some(r=>r.authUid===adminUid)){
  if(directory.HR)throw Error('Reserved HR directory code already used');
  records.HR={status:'Active',authUid:adminUid,departmentId:'',sectionId:''};
  const admin=employees['778'];if(!admin)throw Error('Employee 778 missing');const name=field(admin,'اسم الموظف','name','emp_name');if(!name)throw Error('Employee 778 name missing');directory.HR={uid:adminUid,name,nameEn:field(admin,'emp_name _en','nameEn'),department:field(admin,'الإدارة','department'),role:'HR Admin',employeeCode:'778'};
 }
 const plan=g.planLactoConnectMembership(records);
 plan.groups.company.publishers={[adminUid]:true};
 const base=db.ref('lacto_connect');
 const conversations=(await base.child('conversations').once('value')).val()||{};
 const active_codes=Object.fromEntries(Object.entries(directory).map(([code,e])=>[e.uid,code]));
 for(const [id,c] of Object.entries(conversations))if(['channel','department','section'].includes(c.type)&&!plan.groups[id])delete conversations[id];
 for(const [id,c] of Object.entries(plan.groups))conversations[id]={...conversations[id],...c};
 const inbox=plan.inbox;
 for(const [id,c] of Object.entries(conversations))if(c.type==='direct')for(const uid of Object.keys(c.members||{}))if(active_codes[uid]){inbox[uid] ||= {};inbox[uid][id]=true;}
 await base.update(JSON.parse(JSON.stringify({conversations,directory,inbox,active_codes})));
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
 if(typeof g.approveLactoDirect==='function')await g.approveLactoDirect(db,me,id);
 return id;
}
g.LactoConnectDirectory=Object.freeze({sync,search,directId,openDirect});
})(window);
