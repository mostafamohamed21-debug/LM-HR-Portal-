'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 await page.setContent('<!doctype html><html><body></body></html>');
 const app=fs.readFileSync('app.js','utf8');
 await page.addScriptTag({content:`
 let currentLang='ar',hrActivePage='payroll',portalAuth={currentUser:{uid:'reviewer'}};
 const employee={code:'test',reason:'death'},LM23_REASONS={death:['الوفاة','Death']},currentUserData={code:'admin'};
 const portalIsAdmin=()=>true,LactoPayrollCycle={schedule:()=>({id:'2027-01'})},lmPayrollState={month:'2027-01'},lmSafeCycleSettings=()=>({}),lmPayCycleEmployees=()=>[employee],getEmployeeCode=e=>e.code,getEmployeeName=()=> 'Synthetic employee',lmPayServiceWindow=()=>({settlement:true,start:'2026-12-21',last:'2026-12-26'}),lmPayEmployee=()=>({gross:10000,insurance:6500}),lmPayNum=v=>Number(v)||0,lmPayRound=v=>Math.round(v*100)/100,lmPayInsuredWage=(g,i)=>i,lmFinalGratuity=()=>null,lmPayField=()=>null,lm8Date=()=>null,lm22Lifecycle=e=>e,hrText=(a,b)=>currentLang==='ar'?a:b,escapeHtml=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),lmPayMoney=v=>Number(v).toFixed(2),lmPayCalc=()=>({earning:2000,net:1800,insuranceEmployee:200,tax:0,martyrs:0,deductions:200}),lmDialog=()=>{};
 const lmPrintOpen=()=>({button:{},document:{getElementById:()=>null},close(){}});
 const lmPrintShow=(w,title,parts)=>{window.previewHtml=JSON.stringify(parts);w.document.getElementById=()=>w.button;w.button.onclick=()=>{window.printed=true};};
 const lmPayEmployeeBase=lmPayEmployee;
 `+app.slice(app.indexOf('function lmDeathSettlementPreview('),app.indexOf('function lmPayServiceWindow('))});
 await page.evaluate(()=>lmFinalSettlementOpen('test'));
 assert.equal(await page.locator('[data-death-field]').count(),5);
 assert.match(await page.locator('[data-result]').innerText(),/غير متاح/);
 await page.locator('[data-death-field=transport]').fill('500');
 await page.locator('[data-death-field=paid]').fill('0');
 const table=await page.locator('[data-result]').innerText();
 for(const value of ['20000.00','30000.00','23000.00','22300.00','52300.00','45300.00'])assert.ok(table.includes(value),value);
 await page.locator('[data-preview]').click();
 assert.match(await page.evaluate(()=>window.previewHtml),/30000\.00/);
 await page.locator('[data-print]').click();assert.equal(await page.evaluate(()=>window.printed),true);
 await page.evaluate(()=>{portalAuth.currentUser.uid='other';window.previewHtml='unchanged';});
 await page.locator('[data-preview]').click();assert.equal(await page.evaluate(()=>window.previewHtml),'unchanged');
 await page.evaluate(()=>{hrActivePage='employees';lmFinalSettlementOpen('test',{period:{id:'2027-01'},employee,valid:()=>true});});
 assert.equal(await page.locator('[data-death-field]').count(),5);
 await page.locator('[data-preview]').click();assert.match(await page.evaluate(()=>window.previewHtml),/الوفاة/);
 await page.evaluate(()=>{hrActivePage='payroll';employee.reason='resignation';lmFinalSettlementOpen('test');});
 assert.equal(await page.locator('[data-death-field]').count(),0);
 assert.doesNotMatch(await page.locator('[data-result]').innerText(),/منحة الوفاة/);
 console.log('PASS: isolated death settlement UI, amounts, print, account guard and non-death isolation');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
