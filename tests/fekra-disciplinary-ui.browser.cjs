'use strict';
// Offline Chromium fixture: real presentation functions and stylesheet, mock only data/write boundaries.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const cut=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i);assert.ok(i>=0&&j>i);return app.slice(i,j);};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1366,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(7000);
 await page.setContent('<html dir="rtl"><body style="background:#0b1423;color:#dceeff;font-family:Arial"><section id="hr-disciplinary-view"></section><section id="queue"></section></body></html>');
 const css=html.slice(html.indexOf('/* Disciplinary review controls:'),html.indexOf('/* FAHD1 v8 unified native employee profile */'));
 await page.addStyleTag({content:css+fs.readFileSync(path.join(__dirname,"../fekra-ui.css"),"utf8")});
 await page.addScriptTag({content:fs.readFileSync(path.join(__dirname,"../fekra-ui.js"),"utf8")});
 await page.addScriptTag({content:`
 let currentLang='ar',hrActivePage='disciplinary',sent=[],reviewed=[],refresh=0,lmPayEffectsSession=null;
 const hrText=(a,b)=>currentLang==='ar'?a:b,portalIsAdmin=()=>true,portalAuth={currentUser:{uid:'test'}},lmPayWorkspace=null,lmPayrollState={month:'2027-01'},lmBilingualStatus=v=>v,showToast=()=>{};
 const allEmployees=[{code:'101',name:'موظف للاختبار','الإدارة':'الإنتاج'}],lm23IsArchived=()=>false,lmDepartmentDisplayLabels=()=>v=>v,lmV5ShiftDept=e=>e['الإدارة'],getEmployeeCode=e=>e.code,getEmployeeName=e=>e.name,essCairoDay=()=> '2026-12-30',lmUnifiedTabsStyle=()=>{},FekraPersonnel={validDate:()=>true},lmPortalNavigationAccess=null;
 const lmDisciplinaryCatalogue=[{id:'10',group:1,ar:'الغياب دون عذر مقبول',max:['يوم','يومان','ثلاثة أيام','خمسة أيام']}];
 const incident={code:'101',id:'one',date:'2026-12-29',clause:'10',group:1,notes:'واقعة للاختبار',status:'Pending'};
 const candidate={code:'101',id:'attendance_2026-12-29_absence',date:'2026-12-29',type:'absence',actual:420,authorized:0,minutes:420,state:'PROPOSED',clauses:['10'],existing:[]};
 const db={ref:p=>({once:async()=>({val:()=>p.endsWith('/one')?incident:{one:incident}}),update:async data=>{reviewed.push(data)},push:async data=>{sent.push(data)}})};
 const firebase={database:{ServerValue:{TIMESTAMP:123}}},lmPortalRequirePermission=async()=>({uid:'test'}),lmDisciplinaryCycleForDate=()=>({id:'2027-01',start:'2026-12-21',lastAttendanceDate:'2027-01-20'}),lmDisciplinaryCycleHistory=()=>[],lmDisciplinaryRegistrationHistory=()=>({period:lmDisciplinaryCycleForDate(),approved:[],pending:[incident],repetition:1,rows:[]}),lmDisciplinaryMatchesCycle=()=>true;
 const lmPaySubmitAttendanceIncident=async (...args)=>{sent.push(args)};
 `});
 await page.addScriptTag({content:app.slice(app.indexOf('function lmPayWorkspaceEl(')).split('\n').slice(0,2).join('\n')});
 await page.addScriptTag({content:cut('function lmDiscExceptionKinds(','function lmPayAttendanceIncidentMatches(')+cut('function lmDiscButton(','async function lmPayLinkAttendance(')+cut('function lmPayEffectsState(','function lmPayEffectsSelect(')+cut('async function lmOpenDisciplinaryReview(','function lmPayDisciplinaryInventory(')+cut('function lmDisciplinaryPage(','// Deployment retry:')});
 await page.evaluate(()=>lmPayRenderAttendanceIncidents(document.querySelector('#queue'),{month:'2027-01',attendanceIncidents:[candidate]},new Map([['101','موظف للاختبار']]),{fromDiscipline:true,refresh:()=>refresh++}));
 const btn=page.getByRole('button',{name:'مراجعة وتسجيل',exact:true});await btn.waitFor();
 const style=await btn.evaluate(e=>({height:e.offsetHeight,border:getComputedStyle(e).borderTopWidth,background:getComputedStyle(e).backgroundImage,padding:getComputedStyle(e).padding}));assert.ok(style.height>=40);assert.equal(style.border,'1px');assert.match(style.background,/56, 189, 248/);
 await btn.click();let dialog=page.locator('dialog[open]');await dialog.waitFor();assert.equal(await dialog.locator('select').nth(1).inputValue(),'10');
 await dialog.getByRole('button',{name:'إرسال للاعتماد'}).click();await dialog.getByText('اختر البند وأدخل سبب الواقعة').waitFor();assert.equal(await page.evaluate(()=>sent.length),0);
 await dialog.locator('textarea').fill('Test evidence');await dialog.getByRole('button',{name:'إرسال للاعتماد'}).click();await dialog.waitFor({state:'detached'});assert.equal(await page.evaluate(()=>sent.length),1);
 await page.evaluate(()=>lmOpenDisciplinaryReview(incident,'موظف للاختبار',()=>refresh++));await dialog.waitFor();await dialog.getByRole('button',{name:'اعتماد الجزاء'}).waitFor();assert.equal(await dialog.locator('select').first().inputValue(),'1');assert.equal(await dialog.locator('.lm-disc-metric strong').textContent(),'يوم');
 await page.setViewportSize({width:390,height:560});const geometry=await dialog.evaluate(e=>{const r=e.getBoundingClientRect(),body=e.querySelector('.lm-disc-dialog-body'),foot=e.querySelector('.lm-disc-dialog-foot').getBoundingClientRect();return {width:r.width,bottom:foot.bottom,scroll:body.scrollHeight>=body.clientHeight,overflow:getComputedStyle(body).overflowY,background:getComputedStyle(e).backgroundColor};});assert.ok(geometry.width<=390&&geometry.bottom<=560&&geometry.scroll);assert.equal(geometry.overflow,'auto');assert.equal(geometry.background,'rgb(16, 32, 52)');
 await page.evaluate(()=>document.body.classList.add('light-theme'));assert.equal(await dialog.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
 await dialog.locator('textarea').fill('Verified evidence');await dialog.getByRole('button',{name:'اعتماد الجزاء'}).click();await dialog.waitFor({state:'detached'});assert.equal(await page.evaluate(()=>reviewed[0].sanction),'يوم');
 await page.evaluate(()=>{document.querySelector('#queue').replaceChildren();lmPayRenderAttendanceIncidents(document.querySelector('#queue'),{month:'2027-01',attendanceIncidents:[{...candidate,id:'attendance_2026-12-29_late_arrival',type:'late_arrival',state:'ATTENDANCE_REVIEW',actual:75,minutes:75,clauses:['3']}]},new Map([['101','موظف للاختبار']]),{fromDiscipline:true});});
 await page.getByRole('button',{name:'مراجعة وتسجيل',exact:true}).click();await dialog.waitFor();
 await dialog.locator('select').first().selectOption('manager');await dialog.locator('textarea').fill('Manager permission reference');await dialog.getByRole('button',{name:'إرسال للاعتماد'}).click();await dialog.waitFor({state:'detached'});
 assert.equal(await page.evaluate(()=>sent[1][2]),'EXCEPTION');assert.equal(await page.evaluate(()=>sent[1][4].exceptionKind),'manager');
 await page.evaluate(()=>lmOpenDisciplinaryReview(incident,'موظف للاختبار',()=>refresh++));await dialog.waitFor();
 await dialog.locator('select').nth(1).selectOption('humanitarian');await dialog.locator('textarea').fill('Documented emergency');await dialog.getByRole('button',{name:'اعتماد الاستثناء'}).click();await dialog.waitFor({state:'detached'});
 assert.equal(await page.evaluate(()=>reviewed[1].status),'Rejected');assert.match(await page.evaluate(()=>reviewed[1].reviewReason),/^ATTENDANCE_EXCEPTION_APPROVED_V1:humanitarian:discipline/);assert.equal(await page.evaluate(()=>reviewed[1].sanction),undefined);
 await page.evaluate(()=>lmDisciplinaryPage());await page.locator('#lm-disc-search').fill('101');await page.locator('#lm-disc-options button').click();await page.locator('#lm-disc-table button').first().click();await page.locator('#lm-disc-selection[open]').waitFor();assert.equal(await page.locator('#lm-disc-selection').evaluate(e=>getComputedStyle(e).display),'flex');await page.locator('#lm-disc-close').click();assert.equal(await page.locator('#lm-disc-selection').evaluate(e=>e.open),false);
 assert.deepEqual(errors,[]);console.log('PASS: actual HR queue button, validation, submit, approval, responsive dialog, light theme, manual record popup.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
