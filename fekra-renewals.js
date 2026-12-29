/* Contract renewals only. General employee and payroll scopes remain untouched. */
(function(global){
 'use strict';
 const validMonth=m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
 function departmentIndex(directory,managers){
  const groups=new Map(),out={};
  for(const [code,entry] of Object.entries(directory||{})){
   if(!/^\d+$/.test(code)||entry?.portalActive!==true||!entry.scopeDepartment)continue;
   const group=groups.get(entry.scopeDepartment)||[];group.push(code);groups.set(entry.scopeDepartment,group);
  }
  for(const [manager,enabled] of Object.entries(managers||{})){
   const record=directory?.[manager];
   if(enabled!==true||!/^\d+$/.test(manager)||record?.portalActive!==true||!record.scopeDepartment)continue;
   // Mark initialized even for a department with no other employee.
   out[manager]={_ready:true,...Object.fromEntries((groups.get(record.scopeDepartment)||[]).filter(c=>c!==manager).map(c=>[c,true]))};
  }
  return out;
 }
 function departmentCodes(index,ownCode){return Object.entries(index||{}).filter(([c,v])=>/^\d+$/.test(c)&&c!==String(ownCode)&&v===true).map(([c])=>c);}
 function selectRows(rows,missing,{mode='due',month='',query='',name=e=>e?.name||''}={}){
  const q=String(query).trim().toLowerCase();
  return (mode==='missing'?missing:rows).filter(r=>{
   if(mode!=='missing'){
    if(!r.period)return false;
    if(validMonth(month)&&!r.period.end.startsWith(month))return false;
    if(mode==='due'&&!r.period.due)return false;
    if(mode==='pending'&&(!r.period.due||r.review))return false;
    if(mode==='reviewed'&&!r.review)return false;
   }
   return !q||(String(r.code)+' '+name(r.employee)).toLowerCase().includes(q);
  });
 }
 function eligible(role,own,code,roster,granted,direct=false){
  return granted===true&&String(own)!==String(code)&&(role==='commercial_technical_director'?(roster===true||direct===true):role==='staff'&&roster===false);
 }
 function canSubmit(row,today,access,allowed){
  return !!row?.period?.due&&!row.review&&!!today&&eligible(access?.role,access?.code,row.code,row.roster,allowed,row.direct);
 }
 function validEnd(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;}
 function completeDate(employee,code,end,expected,actor,stamp,historyKey){
  if(!employee||String(employee.code??employee['الكود']??employee['الكود ']??employee.employeeCode??employee.empCode??employee.EmployeeCode??employee.employee_code??employee.ID??employee.id??'').trim()!==String(code)||employee.hr_service_lifecycle?.status==='ended')return;
  const lifecycle=employee.hr_service_lifecycle||{},prior=lifecycle.renewalEnd??null;
  if(validEnd(prior)||prior!==expected||!validEnd(end)||(validEnd(lifecycle.renewalStart)&&end<lifecycle.renewalStart))return;
  // Only the actual end date is completed; never mark as renewed or alter service/payroll.
  const next={...lifecycle,renewalEnd:end,updatedAt:stamp,updatedBy:actor};
  return {...employee,hr_service_lifecycle:next,hr_service_history:{...(employee.hr_service_history||{}),[historyKey]:{action:'COMPLETE_CONTRACT_END_DATE',previous:lifecycle,next,actorUid:actor,createdAt:stamp}}};
 }
 const api={departmentIndex,departmentCodes,selectRows,eligible,canSubmit,completeDate,validEnd,validMonth};
 if(typeof module==='object'&&module.exports)module.exports=api;
 global.FekraRenewals=api;
})(globalThis);
