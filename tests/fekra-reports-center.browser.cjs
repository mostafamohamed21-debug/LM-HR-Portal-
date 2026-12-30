'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<main id="hr-reports-view"></main><section id="hr-attendance-view"><div class="lm-ut-shell"></div></section><section id="hr-leave-balances-view"></section>');
 await page.addStyleTag({content:read('fekra-ui.css')});
 await page.addScriptTag({content:`
 let currentLang='ar',hrActivePage='reports',portalAuth={currentUser:{uid:'user'}},admin=true,activeEmployeeCode=null,grants={},revoked=[],calls=[],records=[{dept:'أ',active:true},{dept:'أ',active:true},{dept:'ب',active:true},{dept:'ب',active:false}],scope='all';
 let lmPortalNavigationAccess={};
 function hrText(a,b){return currentLang==='ar'?a:b}
 function portalIsAdmin(){return admin}
 function lmPortalHasPermission(a,m,x){return grants[m]?.includes(x)||false}
 async function lmPortalRequirePermission(m,x){if(revoked.includes(m+':'+x)||!admin&&!lmPortalHasPermission(null,m,x))throw Error('denied');return {uid:portalAuth.currentUser.uid}}
 function lmReportsCenter(){document.querySelector('#hr-reports-view').innerHTML='<h1>Reports</h1><p>old</p>'+Array.from({length:8},(_,i)=>'<article data-lm-report-group="'+i+'"><h2>Group '+i+'</h2><p class="opacity-70">placeholder</p></article>').join('');for(const i of [2,4])document.querySelector('[data-lm-report-group="'+i+'"] p').textContent='preserved';}
 function showHRPage(p){hrActivePage=p;calls.push(p);renderHRWorkspace()}
 function renderHRWorkspace(){if(hrActivePage==='reports'){lmReportsCenter();let n=document.createElement('div');n.className='lm-ut-shell';n._lmUnifiedTabs={select:k=>calls.push(k)};document.getElementById('hr-reports-view').append(n);}}
 function lmDialog(s){calls.push(s)}
 function lmAttMode(m){calls.push(m)}
 function lmLeaveOpenFullReport(){calls.push('balance')}
 function lm12OpenOrdinaryReport(){lm12Close();calls.push('ordinary');let d=document.createElement('div');d.id='lm12-settlement-report';d.innerHTML='<div class=lm12-actions></div>';document.body.append(d)}
 function lm12Close(){document.getElementById('lm12-settlement-report')?.remove()}
 function lm12OpenSpecialReport(){calls.push('special')}
 function lmPrintAccess(){return Promise.resolve({uid:portalAuth.currentUser.uid,scope})}
 function lmPrintSameAccess(a,b){return JSON.stringify(a)===JSON.stringify(b)}
 async function readEmployeeSources(){calls.push('read');return records}
 function lm23IsArchived(e){return !e.active}
 function getEmployeeDept(e){return e.dept}
 function lmPrintOpen(){return {closed:false,close(){this.closed=true}}}
 function lmPrintShow(w,t,p){calls.push(['print',p[0].rows])}
 window.XLSX={utils:{aoa_to_sheet:r=>r,book_new:()=>({}),book_append_sheet:(b,s)=>b.rows=s},writeFile:(b,n)=>calls.push(['xlsx',b.rows,n])};
 document.querySelector('#hr-attendance-view .lm-ut-shell')._lmUnifiedTabs={select:k=>calls.push(k)};
 `});
 await page.addScriptTag({content:read('fekra-reports-center.js')});
 const group=i=>page.locator('[data-lm-report-group="'+i+'"]');
 const render=()=>page.evaluate(()=>{hrActivePage='reports';renderHRWorkspace()});
 await render();
 assert.equal(await group(2).locator('p').textContent(),'preserved');assert.equal(await group(4).locator('p').textContent(),'preserved');
 await group(0).getByRole('button',{name:'فتح تقرير الحضور والانصراف'}).click();assert.deepEqual(await page.evaluate(()=>calls),['attendance','records','report']);
 await page.locator('#hr-attendance-view').getByRole('button',{name:'العودة إلى مركز التقارير'}).click();await page.waitForFunction(()=>calls.at(-1)==='report-0');assert.equal(await page.locator('[data-fekra-report-return]').count(),0);
 await render();await group(1).getByRole('button',{name:'فتح التسويات العادية'}).click();assert.deepEqual((await page.evaluate(()=>calls)).slice(-3),['leave-balances','balance','ordinary']);
 const modal=page.locator('#lm12-settlement-report');await modal.getByRole('button',{name:'العودة إلى مركز التقارير'}).click();await page.waitForFunction(()=>calls.at(-1)==='report-1');assert.equal(await modal.count(),0);
 await render();await group(1).getByRole('button',{name:'فتح تقرير أرصدة الإجازات'}).click();await page.locator('#hr-leave-balances-view').getByRole('button',{name:'العودة إلى مركز التقارير'}).waitFor();
 await page.evaluate(()=>{revoked=['reports:view']});await page.locator('#hr-leave-balances-view').getByRole('button',{name:'العودة إلى مركز التقارير'}).click();await page.waitForFunction(()=>String(calls.at(-1)).includes('صلاحيات'));assert.equal(await page.evaluate(()=>hrActivePage),'leave-balances');
 await page.evaluate(()=>{revoked=[];portalAuth.currentUser={uid:'other'};renderHRWorkspace();});assert.equal(await page.locator('[data-fekra-report-return]').count(),0);
 await page.evaluate(()=>{portalAuth.currentUser={uid:'user'};});
 await render();await group(3).getByRole('button',{name:'عرض التقرير'}).click();await group(3).locator('table').waitFor();
 assert.deepEqual(await group(3).locator('tbody tr').allTextContents(),['أ2','ب1','الإجمالي3']);
 await group(3).getByRole('combobox').selectOption('أ');await group(3).getByRole('button',{name:'معاينة وطباعة'}).click();await page.waitForFunction(()=>calls.some(c=>Array.isArray(c)&&c[0]==='print'));
 assert.deepEqual(await page.evaluate(()=>calls.find(c=>Array.isArray(c)&&c[0]==='print')[1]),[['أ',2],['الإجمالي',2]]);
 await group(3).getByRole('button',{name:'تصدير Excel'}).click();await page.waitForFunction(()=>calls.some(c=>Array.isArray(c)&&c[0]==='xlsx'));
 await page.evaluate(()=>{admin=false;grants={reports:['view','export'],employees:['view']};scope='dept';records=[{dept:'ب',active:true}];});await render();
 assert.equal(await group(0).getByRole('button').count(),0);assert.equal(await group(1).getByRole('button').count(),0);assert.equal(await group(5).getByRole('button').count(),0);
 await group(3).getByRole('button',{name:'عرض التقرير'}).click();await group(3).locator('table').waitFor();assert.deepEqual(await group(3).locator('tbody tr').allTextContents(),['ب1','الإجمالي1']);
 await page.evaluate(()=>{revoked=['reports:export'];});await group(3).getByRole('button',{name:'تصدير Excel'}).click(); // cached navigation is not authorization; action must not export
 await group(3).getByRole('status').filter({hasText:'تعذر التصدير'}).waitFor();assert.equal(await page.evaluate(()=>calls.filter(c=>Array.isArray(c)&&c[0]==='xlsx').length),1);
 await page.evaluate(()=>{currentLang='en';revoked=[];grants={reports:['view'],attendance:['view']};});await render();
 assert.equal(await group(3).getByRole('button').count(),0);
 assert.equal(await group(0).getByRole('button',{name:'Open attendance report'}).count(),1);assert.equal(await group(0).getByRole('button').count(),1);
 await page.evaluate(()=>{revoked=['attendance:view'];});await group(0).getByRole('button',{name:'Open attendance report'}).click();await group(0).getByRole('status').filter({hasText:'Unable to open'}).waitFor();assert.equal(await page.evaluate(()=>hrActivePage),'reports');
 assert.equal(await group(6).getByRole('button').count(),0);assert.deepEqual(errors,[]);
 console.log('PASS: Reports routing and section restoration, overlay close, revoked return and changed account, preserved payroll/audit, active workforce totals/filter, preview/Excel, scoped manager data, revoked permission and bilingual labels; no database calls.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
