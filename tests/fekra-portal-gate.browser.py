"""Isolated Chromium checks for the FEKRA company-entry UI.
No live Firebase, authentication or production data. The actual startup
callbacks are exercised against synthetic auth outcomes.
CHROMIUM_PATH=/path/to/chromium python tests/fekra-portal-gate.browser.py
"""
from pathlib import Path
import os,re,tempfile,base64
from playwright.sync_api import sync_playwright

BASE=Path(__file__).resolve().parents[1]
html=(BASE/'index.html').read_text()
app=(BASE/'app.js').read_text()
gate=html[html.index('<section id="fekra-company-gate"'):html.index('<script src="fekra-portal-gate.js')]
head=html.split('</head>',1)[0]
legacy_styles=''.join(re.findall(r'<style(?:\s[^>]*)?>.*?</style>',head,re.S))
assert 'fekra-company-pending' in legacy_styles
recovery=re.search(r'<!-- Independent startup recovery:.*?<script>(.*?)</script>',html,re.S).group(1)
startup=app[app.index("window.addEventListener('DOMContentLoaded',async()=>{"):app.index('// HR workspace: presentation-only')]
auth=app[app.index("document.addEventListener('DOMContentLoaded',()=>{\n const nav=performance"):app.index('// Dashboard uses employee records only.')]
change=re.search(r'<button type="button" id="fekra-company-change".*?</button>',html).group()
mock=r"""
let currentLang='ar',portalInitialized=false,PORTAL_ADMIN_CODE='100',PORTAL_ADMIN_UID='admin';
window.intros=0;window.reveals=0;window.events=[];window.restores=[];window.signouts=0;
window.addEventListener('fekra:company-selected',e=>events.push(e.detail.restored));
const outcome=()=>sessionStorage.getItem('mock_auth');
const portalAuth={onAuthStateChanged(cb){setTimeout(()=>cb(outcome()==='admin'?{uid:'admin'}:outcome()==='staff'||outcome()==='denied'?{uid:'staff'}:null),40);return()=>{}},signOut:async()=>{signouts++}};
function setLanguage(){}function prepareRememberedLogin(){}
function showHRPage(){}
function runPortalIntro(){intros++;document.getElementById('intro-screen').classList.add('fade-out');revealLoginAfterIntro()}
function revealLoginAfterIntro(){reveals++}
function enter(code){restores.push(code);portalInitialized=true;document.body.classList.add('portal-signed-in');document.getElementById('intro-screen').classList.add('fade-out');document.getElementById('login-modal').style.display='none';document.documentElement.classList.remove('lm-auth-pending')}
async function completeLogin(code){enter(code)}
async function lmPortalEnterOriginalWorkspace(code){if(outcome()==='denied')throw Error('denied');enter(code)}
if(performance.getEntriesByType('navigation')[0]?.type==='reload'&&sessionStorage.getItem('lacto_active_code'))document.documentElement.classList.add('lm-auth-pending');
"""
fixture=f"""<!DOCTYPE html><html lang="ar" dir="rtl" class="fekra-company-pending"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FEKRA | فكرة</title>{legacy_styles}
<link rel="stylesheet" href="fekra-portal-gate.css"><style>body{{margin:0;background:#101a2c;color:white;font-family:sans-serif}}.fade-out{{visibility:hidden}}</style><script>{mock}</script></head>
<body>{gate}<script src="fekra-portal-gate.js"></script><div id="intro-screen">Lacto Misr</div>
<div id="login-modal"><div id="login-brand">Lacto Misr Logo</div><div id="login-panel"><input id="login-password" type="password">{change}</div></div>
<header>portal workspace</header><script>{recovery}</script><script>{startup}{auth}</script></body></html>"""
screens=Path(os.getenv('FEKRA_UI_SCREEN_DIR',tempfile.mkdtemp(prefix='fekra-gate-')))
screens.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 context=browser.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce')
 page=context.new_page();page.set_default_timeout(8000)
 unexpected=[]
 def route(r):
  url=r.request.url
  files={'https://fekra.test/fekra-portal-gate.css':('fekra-portal-gate.css','text/css'),'https://fekra.test/fekra-portal-gate.js':('fekra-portal-gate.js','application/javascript'),'https://fekra.test/fekra-portal-logo.webp':('fekra-portal-logo.webp','image/webp')}
  if url=='https://fekra.test/':r.fulfill(body=fixture,content_type='text/html')
  elif url in files:
   f,m=files[url];r.fulfill(body=(BASE/f).read_bytes(),content_type=m)
  elif url=='https://fekra.test/background.jpg':r.fulfill(body=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF6sAAAAASUVORK5CYII='),content_type='image/png')
  else:unexpected.append(url);r.abort()
 context.route('**/*',route)
 page.goto('https://fekra.test/')
 gate=page.locator('#fekra-company-gate');field=page.locator('#fekra-company-code');cont=page.locator('#fekra-company-continue')
 assert gate.is_visible() and not page.locator('#login-modal').is_visible()
 assert page.title()=='FEKRA | فكرة'
 assert page.locator('#login-modal').evaluate('el=>el.inert')
 assert page.evaluate('intros')==0
 page.locator('.fpg-logo img').evaluate('el=>el.decode()')
 page.screenshot(path=str(screens/'desktop.png'),animations='disabled')
 page.evaluate("document.body.append(Object.assign(document.createElement('button'),{id:'dynamic',textContent:'other'}))")
 page.wait_for_function("document.getElementById('dynamic').inert")
 for invalid in ['', '2','01','1a','١٢']:
  field.fill(invalid);cont.click()
  assert gate.is_visible() and field.get_attribute('aria-invalid')=='true'
  assert page.evaluate('intros')==0
 field.fill('١');field.press('Enter')
 gate.wait_for(state='hidden')
 assert page.evaluate('events')==[False] and page.evaluate('intros')==1
 assert not page.locator('#login-modal').evaluate('el=>el.inert')
 assert page.locator('#login-modal').is_visible() and 'Lacto Misr' in page.title()
 assert page.evaluate("sessionStorage.getItem('lacto_active_code')") is None
 page.locator('#fekra-company-change').click();gate.wait_for(state='visible');assert page.evaluate('intros')==0
 # Real reload: valid preexisting admin and staff sessions restore without requiring new code.
 for code,role in [('100','admin'),('20','staff')]:
  page.evaluate("([code,role])=>{sessionStorage.setItem('lacto_active_code',code);sessionStorage.setItem('mock_auth',role)}",[code,role])
  page.reload();gate.wait_for(state='hidden');assert page.evaluate('events')==[True]
  assert page.evaluate('restores')==[code] and page.evaluate('intros')==0
 # Failed or stale session cannot bypass the selector.
 page.evaluate("sessionStorage.setItem('lacto_active_code','20');sessionStorage.setItem('mock_auth','denied')")
 page.reload();page.wait_for_function("signouts===1&&sessionStorage.getItem('lacto_active_code')===null")
 assert gate.is_visible() and not page.locator('#login-modal').is_visible()
 field.fill('۱');cont.click();gate.wait_for(state='hidden')
 assert page.evaluate('events')==[False]
 # Logout-like reload (existing logout clears session code and signs out).
 page.evaluate("sessionStorage.clear();localStorage.setItem('lacto_lang','en')")
 page.reload();assert gate.is_visible()
 assert field.get_attribute('placeholder')=='Company code'
 assert cont.inner_text()=='Continue'
 assert gate.get_attribute('dir')=='ltr'
 # Mobile / keyboard-size viewport: button remains reachable by scrolling.
 page.set_viewport_size({'width':360,'height':320});field.focus();field.fill('1')
 page.screenshot(path=str(screens/'mobile-keyboard.png'),animations='disabled')
 assert gate.evaluate('el=>el.getBoundingClientRect().height<=innerHeight+1')
 assert gate.locator('.fpg-scroll').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
 cont.scroll_into_view_if_needed();assert cont.is_visible()
 cont.click();gate.wait_for(state='hidden')
 assert not unexpected,unexpected
 context.close();browser.close()
print('PASS: company-gate desktop/mobile, code validation, Arabic/Persian digits, keyboard, existing login handoff, verified admin/staff reload, denied session, logout/change company, EN, no external requests.')
