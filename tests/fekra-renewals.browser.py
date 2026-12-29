"""Isolated browser checks for actual contract renewal UI, no production reads."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
base=Path(__file__).resolve().parents[1]
app=(base/'app.js').read_text()
functions=app[app.index('function lmRenewalDate('):app.index('let lmRenewalSession')]+app[app.index('function lmRenewalButton('):app.index('async function lmRenewalDecisionForm(')]
mock="""
let lmPortalNavigationAccess={code:'101',role:'staff',permissions:{'contract-renewals':{view:true,approve:true}}}, currentLang='ar';
const LM_DIRECTOR_ROLE='commercial_technical_director',hrText=(ar,en)=>ar,lm23Now=()=> '2026-12-29';
const lmPortalHasPermission=(a,m,k)=>a?.permissions[m]?.[k]===true,lmRenewalCurrent=()=>true;
const getEmployeeName=e=>e.name,getEmployeeDept=e=>e.dept;
const lmDialog=async()=>true,lmRenewalRefresh=()=>{},viewEmployee=()=>{},lmRenewalNoticeForm=()=>{};
let chosen=null;const lmRenewalDecisionForm=(d,s,row)=>{chosen=row.code;},lmRenewalCompleteDateForm=(d,s,row)=>{chosen='date-'+row.code;};
function lmDirectorTable(host,headers,rows){host.replaceChildren();const table=document.createElement('table');table.style.minWidth='620px';const h=table.createTHead().insertRow();for(const label of headers){const th=document.createElement('th');th.textContent=label;h.append(th)}const body=table.createTBody();for(const row of rows){const tr=body.insertRow();for(const value of row){const td=tr.insertCell();if(value instanceof Node)td.append(value);else td.textContent=value;}}host.append(table);}
const rows=[{code:'102',employee:{name:'موظف أول',dept:'HR'},period: {end:'2027-01-06',due:true,cutoff:'2026-10-06',late:true},roster:false},{code:'103',employee:{name:'موظف ثان',dept:'HR'},period:{end:'2027-01-31',due:true,cutoff:'2026-10-31',late:true},roster:false},{code:'105',employee:{name:'مستقبلي',dept:'HR'},period:{end:'2027-09-01',due:false,cutoff:'2027-06-01'},roster:false},{code:'107',employee:{name:'مدير آخر',dept:'HR'},period:{end:'2027-01-31',due:true,cutoff:'2026-10-31'},roster:true}];
const s={admin:false,rows,missing:[{code:'104',employee:{name:'عقد ناقص',dept:'HR'},period:null}],loading:false,error:'',scopeNotice:''};
function redraw(){lmRenewalDraw(document.querySelector('dialog'),s);}
"""
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1100,'height':820})
 errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
 page.set_content('<html dir="rtl"><body style="background:#111827;color:white"><dialog open style="width:94vw;background:#102033;color:white;border:1px solid #36718a;max-height:85vh;overflow:auto"></dialog></body></html>')
 page.add_script_tag(content=mock);page.add_script_tag(path=str(base/'fekra-renewals.js'));page.add_script_tag(content=functions);page.evaluate('redraw()')
 assert page.get_by_role('button',name='اعتماد / عدم تجديد').count()==2
 assert page.get_by_text('مسار المدير التجاري والفني').count()==1
 page.get_by_label('شهر انتهاء العقد').fill('2027-09')
 assert page.get_by_text('مستقبلي').count()==1
 assert page.get_by_text('لم يبدأ موعد الاعتماد').count()==1
 assert page.get_by_role('button',name='اعتماد / عدم تجديد').count()==0
 page.get_by_label('شهر انتهاء العقد').fill('2027-01')
 assert page.get_by_role('button',name='اعتماد / عدم تجديد').count()==2
 page.get_by_role('button',name='اعتماد / عدم تجديد').first.click()
 assert page.evaluate('chosen')=='102'
 page.evaluate('redraw()')
 assert page.get_by_label('شهر انتهاء العقد').input_value()=='2027-01'
 page.locator('[data-renewal-filter]').select_option('missing')
 assert page.get_by_text('عقد ناقص').count()==1
 assert page.get_by_role('button',name='استكمال تاريخ العقد الحالي').count()==0
 page.evaluate('s.admin=true;redraw()')
 assert page.get_by_role('button',name='استكمال تاريخ العقد الحالي').count()==1
 page.get_by_role('button',name='استكمال تاريخ العقد الحالي').click();assert page.evaluate('chosen')=='date-104'
 page.evaluate("s.admin=false;lmPortalNavigationAccess.code='900';lmPortalNavigationAccess.role='commercial_technical_director';s.rows[0].direct=true; s.rows[1].direct=false; document.querySelector('dialog').dataset.savedFilter='due';document.querySelector('dialog').replaceChildren();redraw()")
 assert page.get_by_role('button',name='اعتماد / عدم تجديد').count()==2
 assert page.locator('tr').filter(has_text='موظف أول').get_by_role('button',name='اعتماد / عدم تجديد').count()==1
 assert page.locator('tr').filter(has_text='موظف ثان').get_by_role('button',name='اعتماد / عدم تجديد').count()==0
 assert not errors,errors
 browser.close()
 print('PASS: month and refresh state, per-employee approval, director route, future preview, missing date recovery HR only.')
