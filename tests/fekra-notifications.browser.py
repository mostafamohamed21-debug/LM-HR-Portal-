"""Isolated notification request UI: mocked sources, no network or production data."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
base=Path(__file__).resolve().parents[1]
app=(base/'app.js').read_text()
def cut(a,b):return app[app.index(a):app.index(b,app.index(a))]
functions=cut('function lmPendingStatus(','function lmRefreshNotificationUI(')+cut('function essStopListeners(','function essRenderRequestPanel(')+cut('essRenderRequestPanel=function(){','function lmOpenGpsApproval(')+cut('function lmUnifiedAlertRows(','// Attendance workspace UI:')
mock="""
let hrActivePage='notifications',currentLang='ar',admin=true,essRequestGeneration=0,essRequestPending=new Set(),essRequestState={},essRequestErrors={},essRequestUnsubscribers=[],opened='';
const portalAuth={currentUser:{uid:'test'}},portalIsAdmin=()=>admin,hrText=(ar,en)=>ar,essPaths=[['leave_requests','إجازات','Leaves'],['attendance_requests','بصمات','Attendance']];
const allEmployees=[{code:'101',name:'موظف أول'},{code:'104',name:'موظف رابع'}],getEmployeeName=e=>e.name,getEmployeeCode=e=>e.code;
const escapeHtml=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const callbacks={},db={ref:path=>({on:(event,ok,err)=>{callbacks[path]={ok,err};},off:()=>{}})};
let essRenderRequestPanel;const showHRPage=p=>{opened=p;},lmOpenGpsApproval=id=>{opened=id;};
const data={101:Object.fromEntries(Array.from({length:205},(_,i)=>['id'+String(i).padStart(3,'0'),{status:'Pending',createdAt:i+1}]))};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1100,'height':800}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_content('<html dir="rtl"><body style="background:#102033;color:white"><div id="ess-request-panel"></div></body></html>')
 page.add_script_tag(content=mock);page.add_script_tag(content=functions);page.evaluate('essRenderRequestPanel()')
 assert page.get_by_text('جاري تحميل الطلبات...').count()==1
 page.evaluate("callbacks.leave_requests.ok({val:()=>data});callbacks.attendance_requests.ok({val:()=>({104:{gps:{verificationStatus:'HELD',timestamp:99999}}})})")
 assert page.locator('tbody tr').count()==100
 assert page.get_by_text('عرض 1–100').count()==1
 page.get_by_role('button',name='التالي').click()
 assert page.get_by_text('عرض 101–200').count()==1
 page.get_by_role('button',name='التالي').click()
 assert page.locator('tbody tr').count()==6
 assert page.get_by_text('موظف رابع — 104').count()==1
 page.locator('#lm-alert-code').fill('موظف رابع')
 assert page.locator('tbody tr').count()==1
 page.get_by_role('button',name='مراجعة واعتماد').click();assert page.evaluate('opened')=='gps'
 page.locator('#lm-alert-code').fill('')
 page.evaluate("callbacks.attendance_requests.err({code:'PERMISSION_DENIED'})")
 assert page.get_by_text('تعذر قراءة بعض المسارات؛ القائمة غير مكتملة',exact=False).count()==1
 assert page.get_by_text('موظف رابع — 104').count()==0
 page.evaluate("void (window.old=callbacks.leave_requests.ok)")
 page.get_by_role('button',name='إعادة المحاولة').click()
 assert page.get_by_text('جاري تحميل الطلبات...').count()==1
 page.evaluate("old({val:()=>data})")
 assert page.locator('tbody tr').count()==0
 page.evaluate("callbacks.leave_requests.ok({val:()=>({})});callbacks.attendance_requests.ok({val:()=>({})})")
 assert page.get_by_text('لا توجد سجلات مطابقة').count()==1
 assert not errors,errors
 b.close()
 print('PASS: 206 requests paginated, name search, actual module destination, incomplete/loading states, stale listener rejected.')
