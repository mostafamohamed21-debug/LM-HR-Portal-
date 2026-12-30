'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const app=read('app.js');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<main id="hr-leave-balances-view"><section id="lm3-report"><div class="lm3-actions"></div><input id="lm3-search" value="test"><select id="lm3-dept"><option value="">all</option><option selected>HR</option></select><input id="lm3-category"><input id="lm3-balance"><input id="lm3-settlement" data-lm-calendar="year" required type="number" min="2026" max="9999" value="2027" disabled><input id="lm5-all-years" type="checkbox" checked><button id="next" onclick="lm5Step(1)">+</button><button id="reset" onclick="lm3Reset()">Reset</button><table><thead><tr>'+Array.from({length:8},(_,i)=>'<th>H'+i+'</th>').join('')+'</tr></thead><tbody><tr><td>1</td><td>Example</td><td>HR</td><td>0 <span aria-hidden="true">ⓘ</span><span role="tooltip">Not printed</span></td><td>15</td><td>2</td><td>Regular</td><td>2027-01-01</td></tr></tbody></table></section></main>');
 await page.addStyleTag({content:read('fekra-ui.css')});
 await page.addScriptTag({content:`
 let currentLang='ar',hrActivePage='leave-balances',portalAuth={currentUser:{uid:'admin'}},admin=true,calls=[],deny=false;
 function hrText(a,b){return currentLang==='ar'?a:b}function portalIsAdmin(){return admin}
 function renderHRWorkspace(){}function lm3Apply(){calls.push('filter')}
 function lmDialog(s){calls.push(s)}
 function lmPortalRequirePermission(){return deny?Promise.reject(Error('DENIED')):Promise.resolve({uid:portalAuth.currentUser.uid})}
 function lmPrintOpen(){return {closed:false,close(){this.closed=true;calls.push('closed')}}}
 function lmPrintShow(w,t,p){calls.push(['print',p[0]])}
 `+['lm5Step','lm5ToggleAll','lm3Reset'].map(n=>app.match(new RegExp('^function '+n+'\\([^\\n]+','m'))[0]).join('\n')});
 await page.addScriptTag({content:read('fekra-ui.js')});await page.addScriptTag({content:read('fekra-leave-ui.js')});
 await page.evaluate(()=>renderHRWorkspace());await page.locator('#lm3-settlement + .lm-date-trigger').waitFor();
 assert.equal(await page.locator('#lm3-settlement + .lm-date-trigger').isDisabled(),true);
 await page.locator('#next').click();assert.equal(await page.locator('#lm3-settlement').inputValue(),'2028');assert.equal(await page.locator('#lm5-all-years').isChecked(),false);assert.equal(await page.locator('#lm3-settlement + .lm-date-trigger').isDisabled(),false);
 await page.locator('#lm3-settlement + .lm-date-trigger').click();await page.locator('.lm-date-day').filter({hasText:/^2029$/}).click();assert.equal(await page.locator('#lm3-settlement').inputValue(),'2029');
 await page.locator('#reset').click();assert.equal(await page.locator('#lm5-all-years').isChecked(),true);assert.equal(await page.locator('#lm3-settlement').isDisabled(),true);assert.equal(await page.locator('#lm3-search').inputValue(),'');
 await page.getByRole('button',{name:'معاينة وطباعة الأرصدة'}).click();await page.waitForFunction(()=>calls.some(x=>Array.isArray(x)&&x[0]==='print'));
 const result=await page.evaluate(()=>calls.find(x=>Array.isArray(x)&&x[0]==='print')[1]);assert.deepEqual(result.rows,[['1','Example','HR','0','15','2','Regular','2027-01-01']]);assert.equal(result.headers.length,8);
 await page.evaluate(()=>deny=true);await page.getByRole('button',{name:'معاينة وطباعة الأرصدة'}).click();await page.waitForFunction(()=>calls.includes('closed'));assert.equal(await page.evaluate(()=>calls.filter(x=>Array.isArray(x)&&x[0]==='print').length),1);
 await page.evaluate(()=>renderHRWorkspace());assert.equal(await page.locator('[data-fekra-leave-preview]').count(),1);
 assert.deepEqual(errors,[]);console.log('PASS: leave year picker and filter reset, visible rows printed without tooltips, permission denial and no duplicate buttons.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
