/* Leave presentation only: print the existing filtered report, never recalculate balances. */
(function(){
 'use strict';
 const t=(a,b)=>hrText(a,b);
 function mount(){
  if(hrActivePage!=='leave-balances'||!portalIsAdmin()||!portalAuth.currentUser)return;
  const report=document.getElementById('lm3-report'),actions=report?.querySelector('.lm3-actions');
  if(!actions||actions.querySelector('[data-fekra-leave-preview]'))return;
  const b=document.createElement('button');b.type='button';b.className='fekra-ui-secondary';b.dataset.fekraLeavePreview='';b.textContent=t('معاينة وطباعة الأرصدة','Preview and print balances');
  b.onclick=async()=>{
   const uid=portalAuth.currentUser?.uid,lang=currentLang;
   const current=()=>report.isConnected&&hrActivePage==='leave-balances'&&portalIsAdmin()&&portalAuth.currentUser?.uid===uid&&currentLang===lang;
   if(!current())return;
   const plain=cell=>{const clone=cell.cloneNode(true);clone.querySelectorAll('[role=tooltip],[aria-hidden=true]').forEach(n=>n.remove());return clone.textContent.trim();};
   const table=report.querySelector('table'),read=()=>({headers:[...table.querySelectorAll('thead th')].map(plain),rows:[...table.querySelectorAll('tbody tr')].filter(r=>r.cells.length===8).map(r=>[...r.cells].map(plain))});
   if(!table)return;
   const data=read();if(!data.rows.length){void lmDialog(t('لا توجد نتائج مطابقة للطباعة','No matching records to print'));return;}
   const w=lmPrintOpen();if(!w)return;b.disabled=true;
   try{
    const access=await lmPortalRequirePermission('leave','view');
    if(!current()||access.uid!==uid||JSON.stringify(read())!==JSON.stringify(data))throw Error('REPORT_CHANGED');
    lmPrintShow(w,t('تقرير أرصدة الإجازات','Leave balance report'),[{headers:data.headers,rows:data.rows,subtitle:t('عدد الموظفين: ','Employees: ')+data.rows.length}],access,true);
   }catch(_){if(!w.closed)w.close();if(current())void lmDialog(t('تعذر تجهيز التقرير. أعد فتح المعاينة.','Unable to prepare report. Open preview again.'));}
   finally{if(b.isConnected)b.disabled=false;}
  };
  actions.append(b);
 }
 const render=renderHRWorkspace;renderHRWorkspace=function(){const result=render();mount();return result;};
})();
