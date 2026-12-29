"""Isolated Chromium check of actual personnel module using synthetic employees/decisions."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
base=Path(__file__).resolve().parents[1]
mock="""
let admin=true, allEmployees=[{code:'128','الوظيفة':'موظف','job title':'Staff'},{code:'903',name:'Manager'}],fahdEditing={code:'128'};
const portalAuth={currentUser:{uid:'admin'}}, PORTAL_EMPLOYEE_COLLECTION='employees_v2';
let records={}, registered=0;
const hrText=(ar,en)=>ar, getEmployeeCode=e=>e.code,getEmployeeName=e=>e.name||e.code;
const lm23IsArchived=e=>false,portalIsAdmin=()=>admin,fahdCurrentBinding=b=>b===fahdEditing;
const fahdHasUnsavedChanges=()=>false,essCairoDay=()=> '2026-12-29';
const db={ref:path=>({once:async()=>({val:()=>path==='administrative_decisions'?records:allEmployees.find(e=>path.endsWith('/'+e.code))})})};
const lmDialog=async()=>true,lmDecisionAudit=async()=>{},lmDecisionRegisterRecord=async(d)=>{registered++;records['2026-15']={...d,status:'REGISTERED'};return {key:'2026-15',data:records['2026-15']};};
const fahdTab=(key,b)=>document.querySelectorAll('.fahd-pane').forEach(x=>x.hidden=x.id!=='fahd-tab-'+key);
const lmDecisionApplyPersonnel=async()=>{};
function mount(){const root=document.querySelector('#fahd1-native');FekraPersonnel.mount(allEmployees[0],root,root.querySelector('.fahd-tabs'),root.querySelector('.fahd-pane'));}
"""
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':390,'height':844})
 page.set_content('<html dir="rtl"><body style="background:#101b2b;color:white;font-family:sans-serif"><div id="fahd1-native"><div class="fahd-tabs"></div><div><section class="fahd-pane" id="fahd-tab-overview"></section></div></div></body></html>')
 page.add_style_tag(path=str(base/'fekra-personnel.css'));page.add_script_tag(content=mock);page.add_script_tag(path=str(base/'fekra-personnel.js'));page.evaluate('mount()')
 page.get_by_role('button',name='الحركة الوظيفية').click()
 page.get_by_text('لا توجد حركات مسجلة').wait_for()
 page.get_by_label('نوع الحركة').select_option('transfer')
 page.get_by_label('القسم الجديد (عربي)').fill('شؤون عاملين')
 page.get_by_label('القسم الجديد (إنجليزي)').fill('Personnel')
 page.get_by_label('جهة الاعتماد').fill('رئيس مجلس الإدارة')
 page.get_by_label('سبب / مرجع الاعتماد').fill('قرار معتمد')
 page.get_by_label('تاريخ السريان').fill('2027-01-01')
 page.get_by_role('button',name='تسجيل واعتماد الحركة').click()
 page.get_by_text('بانتظار السريان',exact=False).wait_for()
 assert page.get_by_role('button',name='معاينة وتنفيذ').is_disabled()
 assert page.evaluate('registered')==1
 assert page.evaluate('records["2026-15"].reviewedEffects[0].scope')=='128'
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.evaluate('admin=false;mount()')
 assert page.get_by_role('button',name='الحركة الوظيفية').count()==0
 assert page.locator('#fahd-tab-personnel').count()==0
 browser.close()
 print('PASS: responsive profile, independent transfer, approved registration, future lock and permission isolation.')
