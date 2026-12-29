"""Isolated real Chromium presentation check; no live portal or Firebase.
Run with Python playwright and installed Chromium: python tests/payroll-tools-ui.browser.py
"""
from pathlib import Path
import os, tempfile, re
from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parents[1]
app = (BASE/'app.js').read_text()
html = (BASE/'index.html').read_text()
def cut(a,b):
    start=app.index(a)
    return app[start:app.index(b,start+1)]
# Exact production rendering functions and the existing wage engine.
code='''let currentLang='ar',isAdmin=true,selectedBatch=null,logged=[];
const hrText=(ar,en)=>currentLang==='ar'?ar:en;
const lmPayNum=(v,d=0)=>v==null||v===''||!Number.isFinite(Number(v))?d:Number(v);
const lmPayrollState={month:'2027-01',taxVersion:2,taxPhone:.2,taxTransport:0,taxGlasses:0,insuranceMin:2700,insuranceMax:16700};
const lmPayWorkspaceCurrent=s=>!!s&&s.shell.isConnected;
const portalIsAdmin=()=>isAdmin,portalAuth={currentUser:{uid:'admin'}};
const lmActiveCycleMonth=()=> '2027-01',lmPayCurrentMonth=()=> '2027-01';
const lmPortalNavigationAccess={code:'22',role:'staff',status:'Active',permissions:{'hr-effects-review':{view:true,approve:true},disciplinary:{view:true}}};
const lmPortalHasPermission=(a,m,x)=>a?.permissions?.[m]?.[x]===true;
const lmPortalReadScope=async()=>({mode:'all'});
const db={ref:path=>({once:async()=>({val:()=>path.startsWith('portal_access/')?lmPortalNavigationAccess:path.includes('heads/')?(selectedBatch?'test-review':null):path.includes('batches/')?selectedBatch:null}),set:async value=>{logged.push(path);selectedBatch.head=value;}})};
const firebase={database:{ServerValue:{TIMESTAMP:1}}};
const lmPayrollCycleConfirm=async()=>false;
const shell=document.querySelector('.lm-pw'),s={shell,month:'2027-01'};
''' + cut('function lmPayMoney(n){','function lmPayNum(') + cut('function lmPayTax(','/* Live attendance') + cut('function lmPayWorkspaceMonthLabel(','function lmPayWorkspacePanel(') + cut('function lmPayWorkspaceCss(){','function lmPayWorkspaceCycleInfo(').split('function lmPayWorkspaceCycleInfo(')[0]
# Only style injection function; avoid referencing unrelated runtime declarations.
# Cut based on exact CSS closure instead if the workspace helper moves.
style_start=code.index('function lmPayWorkspaceCss(){')
style_end=code.index('document.head.append(css);}',style_start)+len('document.head.append(css);}')
code=code[:style_end] + '\n' + cut('function lmPayEffectsPage(','function lmPayEffectsSearch(')
launcher=cut(" const wageFab=lmPayWorkspaceButton('',", "\n shell.append(header,tabbar,body,wageFab);")
code += '\nlmPayWorkspaceCss();'+launcher+'\nshell.append(wageFab);'
css=(BASE/'payroll-tools.css').read_text()
page_html='''<!doctype html><html lang="ar" dir="rtl"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
body{font:16px Arial,sans-serif;background:#0a1421;color:#d5eafa;padding:20px;margin:0}
body.light-theme{background:#eaf3f9;color:#18364e}
.lm-pw-header{min-height:70px}.preview-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.preview-grid div{background:#101e30;border:1px solid #28475e;border-radius:12px;height:120px;padding:15px}
</style></head><body><section id="hr-payroll-view"><div class="lm-pw" dir="rtl"><div class="lm-pw-header"><h1>إدارة المرتبات</h1><button id="review" class="lm-pw-btn">كشف اعتماد التأخيرات والجزاءات</button></div><div class="preview-grid"><div>عدد الموظفين</div><div>إجمالي الأجر الشامل</div><div>إجمالي الإضافي</div></div></div></section></body></html>'''
screens=Path(os.getenv('FEKRA_UI_SCREEN_DIR',tempfile.mkdtemp(prefix='fekra-payroll-ui-')))
screens.mkdir(parents=True,exist_ok=True)
def screenshot(page,name):
    page.screenshot(path=str(screens/name),animations='disabled')
def check_bounds(page,selector):
    assert page.locator(selector).evaluate('el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1}')
def check_scroll(page,selector):
    assert page.locator(selector).evaluate('el=>el.scrollWidth<=el.clientWidth+1')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':900},locale='ar-EG',reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    # Block every network request: all test markup/data live in this file.
    page.set_default_timeout(7000)
    page.route('**/*',lambda route:route.abort())
    page.set_content(page_html)
    page.add_style_tag(content=css)
    page.add_script_tag(content=code)
    page.add_script_tag(content=(BASE/'hr-effects-review.js').read_text())
    page.evaluate("()=>{document.getElementById('review').onclick=()=>FekraHREffects.open(s.month,s)}")
    assert page.locator('#lm-wage-fab').evaluate("el=>getComputedStyle(el).position==='fixed'&&Math.abs(el.offsetWidth-el.offsetHeight)<1&&getComputedStyle(el).borderRadius==='50%'")
    screenshot(page,'floating.png')
    page.locator('#lm-wage-fab').click()
    wage=page.locator('#lm-wage-dialog')
    assert wage.is_visible()
    assert wage.locator('input').count()==6
    assert wage.locator('input[type=number]').count()==6
    assert not re.search(r'التأخير|الغياب|الجزاءات|الإضافي|السلف|الخصم الطبي|الحوافز',wage.inner_text())
    wage.get_by_label('الأجر الشامل',exact=True).fill('9500')
    wage.get_by_label('أجر الاشتراك التأميني',exact=True).fill('7400')
    wage.get_by_role('button',name='احسب الأجر').click()
    assert wage.locator('.lm-wage-hero strong').inner_text()=='8,132.58'
    screenshot(page,'calc-desktop.png')
    check_bounds(page,'#lm-wage-dialog');check_scroll(page,'#lm-wage-dialog')
    wage.get_by_role('button',name='من الصافي إلى الشامل').click()
    wage.get_by_label('الصافي المطلوب',exact=True).fill('8132.58')
    wage.get_by_role('button',name='احسب الأجر').click()
    assert wage.locator('.lm-wage-hero strong').inner_text()=='9,500.00'
    wage.get_by_label('التأمين الاجتماعي',exact=True).select_option('no')
    assert wage.get_by_label('أجر الاشتراك التأميني',exact=True).is_disabled()
    page.keyboard.press('Escape');page.wait_for_selector('#lm-wage-dialog',state='detached')
    assert page.locator('#lm-wage-fab').evaluate('el=>document.activeElement===el')
    page.locator('#review').click()
    review=page.locator('#lm-hr-effects-dialog');review.get_by_text('لا يوجد كشف لهذه الدورة').wait_for()
    assert review.evaluate("el=>getComputedStyle(el).backgroundColor==='rgb(16, 29, 46)'")
    assert review.get_by_role('button',name='إعداد كشف جديد من المؤثرات').is_visible()
    screenshot(page,'review-empty.png');check_bounds(page,'#lm-hr-effects-dialog');check_scroll(page,'#lm-hr-effects-dialog')
    page.keyboard.press('Escape');page.wait_for_selector('#lm-hr-effects-dialog',state='detached')
    page.evaluate("""selectedBatch={start:'2026-12-21',endExclusive:'2027-01-21',staff:{uid:'hr',code:11,at:Date.now(),note:'تمت مراجعة الدقائق'},rows:{}};for(let i=1;i<=32;i++)selectedBatch.rows[i]={name:'موظف تجريبي '+i,lateness:22,lateMinutes:31,lateVerified:true,penaltyDays:0,penalty:0,penaltyVerified:true,details:'تفاصيل اختبار'};""")
    page.locator('#review').click();review.get_by_text('في انتظار: رئيس قسم الموارد البشرية').wait_for()
    assert review.locator('tbody tr').count()==25
    screenshot(page,'review-desktop.png');check_bounds(page,'#lm-hr-effects-dialog');check_scroll(page,'#lm-hr-effects-dialog')
    review.get_by_role('searchbox').fill('موظف تجريبي 32')
    assert review.locator('tbody tr').count()==1
    review.get_by_role('button',name='إغلاق',exact=True).click();page.wait_for_selector('#lm-hr-effects-dialog',state='detached')
    # Standalone disciplinary page, same styling; reviewer can approve the next stage.
    page.evaluate("()=>{isAdmin=false;portalAuth.currentUser.uid='head';document.getElementById('review').onclick=()=>FekraHREffects.open('2027-01')}")
    page.locator('#review').click();review.get_by_role('button',name='اعتماد وإرسال').wait_for()
    assert review.locator('textarea').is_visible()
    screenshot(page,'review-staff.png')
    page.keyboard.press('Escape');page.wait_for_selector('#lm-hr-effects-dialog',state='detached')
    page.set_viewport_size({'width':390,'height':844})
    page.locator('#lm-wage-fab').click();check_bounds(page,'#lm-wage-dialog');check_scroll(page,'#lm-wage-dialog')
    screenshot(page,'calc-mobile.png')
    wage.get_by_label('الأجر الشامل',exact=True).fill('9500')
    wage.get_by_label('أجر الاشتراك التأميني',exact=True).fill('7400')
    wage.get_by_role('button',name='احسب الأجر').click()
    assert wage.locator('.lm-wage-hero strong').inner_text()=='8,132.58'
    assert wage.locator('.lm-wage-result').evaluate('el=>el.getBoundingClientRect().top<innerHeight')
    page.keyboard.press('Escape');page.wait_for_selector('#lm-wage-dialog',state='detached')
    page.locator('#review').click();review.get_by_role('button',name='اعتماد وإرسال').wait_for()
    check_bounds(page,'#lm-hr-effects-dialog');check_scroll(page,'#lm-hr-effects-dialog');screenshot(page,'review-mobile.png')
    review.locator('textarea').fill('مراجعة تجريبية')
    review.get_by_role('button',name='اعتماد وإرسال').click()
    review.get_by_text('في انتظار: مدير الموارد البشرية').wait_for()
    assert page.evaluate('logged.length')==1
    page.keyboard.press('Escape');page.wait_for_selector('#lm-hr-effects-dialog',state='detached')
    page.evaluate("document.body.classList.add('light-theme')")
    page.locator('#lm-wage-fab').click()
    assert wage.evaluate("el=>getComputedStyle(el).backgroundColor==='rgb(247, 251, 255)'")
    screenshot(page,'calc-light.png')
    assert errors==[],errors
    browser.close()
print('PASS isolated Chromium: circular launcher, actual two-way calculation, 6 fixed fields, no monthly inputs, dialog close/focus, empty/populated review, reviewer UI, search, responsive and light theme.')
print(screens)
