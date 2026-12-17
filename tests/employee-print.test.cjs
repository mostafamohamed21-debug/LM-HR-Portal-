// Actual report/filter functions, synthetic employees and a mocked print window/database.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('app.js','utf8'),cut=(a,b)=>{const i=app.indexOf(a),j=app.indexOf(b,i+1);assert(i>=0&&j>i,a);return app.slice(i,j);};
const employee=(code,name,dept,job,extra={})=>({code,'اسم الموظف ':name,'الإدارة ':dept,'الوظيفة':job,'تاريخ التعيين ':'2020-01-02','الأجر الشامل':12345.67,insuranceWage:9000,'رصيد الاجازات ':17,authUid:'SECRET-UID',password:'SECRET-PASSWORD',photoUrl:'https://example.test/private',hr_custom_fields:{cf_note:{valueAr:'معلومة',valueEn:'Note'}},hr_service_lifecycle:{status:'active',renewal:'yes',renewalStart:'2026-01-01',renewalEnd:'2026-12-31'},...extra});
const e1=employee('110','موظف اختبار <script>','مالية','سائق'),e2=employee('197','موظف ثان','هندسية','سائق'),e3=employee('212','موظف ثالث','مالية','مهندس'),e4=employee('213','موظف أرشيف','مالية','سائق',{hr_service_lifecycle:{status:'ended',endDate:'2026-12-01',reason:'resignation'}});
const employees=[e1,e2,e3,e4];
const filters={'lm-filter-job':{selectedOptions:[{value:'سائق'}]},'lm-filter-dept':{selectedOptions:[]},'lm-header-name':{textContent:'مستخدم الاختبار'}};
const esc=s=>String(s).replace(/[&<>'"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[x]));
let reads=[],shows=[],errors=[],bindingValid=true,readGate=null,wrongRecord=false;
const admin={role:'admin',uid:'admin',code:'778',scope:'all'},staff={role:'staff',uid:'staff',code:'110',scope:{mode:'own_department'},status:'Active',permissions:{employees:{view:true}}};
const c=vm.createContext({console,currentLang:'ar',hrText:(a,b)=>a,escapeHtml:esc,document:{getElementById:id=>filters[id]},getEmployeeCode:e=>String(e?.code||''),getEmployeeName:e=>e['اسم الموظف '],getEmployeeDept:e=>e['الإدارة '],getEmployeeJob:e=>e['الوظيفة'],getHireDate:e=>e['تاريخ التعيين '],getField:(e,...ks)=>ks.map(k=>e[k]).find(Boolean),lm23IsArchived:e=>e.hr_service_lifecycle?.status==='ended',lm22Lifecycle:e=>e.hr_service_lifecycle||{},LM23_REASONS:{resignation:['استقالة','Resignation']},lmFilterValue:(e,fn)=>String(fn(e)||'').trim(),lmFilterSpecs:[['dept',e=>e['الإدارة ']],['job',e=>e['الوظيفة']]],lmHireISO:e=>e['تاريخ التعيين '],lmAppliedSearchQuery:'',lm23ShowArchive:false,lmIsSalaryKey:k=>/salary|wage|أجر|الأجر|merit/i.test(k),lmNormalizeFieldKey:k=>String(k).trim().toLowerCase(),fahdActualKey:(e,k)=>Object.keys(e).find(x=>x.trim()===k.trim())||k,fahdProfileKeyLabel:k=>k.trim(),fahdProfileLanguage:k=>/[\u0600-\u06ff]/.test(k)?'ar':'en',fahdAge:()=>'',fahdEmployeeBirth:()=>'',lmCustomFieldDefinitions:{cf_note:{labelAr:'ملاحظة',labelEn:'Note'}},lmPortalHasPermission:(a,m)=>a?.permissions?.[m]?.view===true,portalIsAdmin:()=>true,fahdEditing:{code:'110'},fahdCurrentBinding:()=>bindingValid,PORTAL_EMPLOYEE_COLLECTION:'employees_v2',portalSafeRecord:(e,code,path)=>({...e,code,_firebasePath:path}),db:{ref:path=>({once:async()=>{reads.push(path);if(readGate)await readGate;return {val:()=>wrongRecord?e2:e1};}})},LM_PROFILE_SECTIONS:{financial:'payroll',attendance:'attendance',leaves:'leave',performance:'appraisal',disciplinary:'disciplinary',loans:'service-center'},lmProfileRead:async()=>({}),lmProfileModel:()=>({cards:[],rows:[],headers:[],note:''})});
vm.runInContext(cut('function lmFilteredEmployeeRows(','function filterEmployees()')+cut('function lmExportSafeField(','function lmExportCell(')+cut('/* Employee reports: preview-only','function renderTable(dataList)'),c);
(async()=>{
 assert.deepEqual(Array.from(c.lmFilteredEmployeeRows(employees),e=>e.code),['110','197']);filters['lm-filter-dept'].selectedOptions=[{value:'مالية'}];assert.deepEqual(Array.from(c.lmFilteredEmployeeRows(employees),e=>e.code),['110']);
 c.lm23ShowArchive=true;assert.deepEqual(Array.from(c.lmFilteredEmployeeRows(employees),e=>e.code),['213']);c.lm23ShowArchive=false;filters['lm-filter-dept'].selectedOptions=[];
 console.log('PASS: repeat existing filters on the fresh snapshot; AND conditions and archive respected');
 const cols=c.lmPrintColumns(employees,admin),restricted=c.lmPrintColumns(employees,staff);
 assert(cols.some(x=>x.label.includes('الأجر الشامل')));assert(!restricted.some(x=>x.label.includes('الأجر الشامل')||x.label.includes('insuranceWage')||x.label.includes('رصيد الاجازات')));
 assert(!cols.some(x=>/password|authUid|photoUrl/i.test(x.id)));assert(cols.some(x=>x.id==='custom:cf_note:ar'));
 const gross=cols.find(x=>x.label.includes('الأجر الشامل'));assert.equal(gross.read(e1),'12345.67');
 const groups=c.lmPrintColumnGroups(cols);assert(groups.every(g=>g.length<=8));assert(groups.every(g=>g.some(x=>x.id==='code')&&g.some(x=>x.id==='name')));assert.deepEqual(new Set(groups.flat().map(x=>x.id)),new Set(cols.map(x=>x.id)));
 console.log('PASS: requested columns, exact money decimals, custom fields, no credentials or ungranted salary');
 const chosen=cols.filter(x=>['code','name','job'].includes(x.id)),report=c.lmPrintMarkup('تقرير الموظفين',[{headers:chosen.map(x=>x.label),rows:[e1,e2].map(e=>chosen.map(x=>x.read(e)))}],{name:'المستخدم <admin>',code:'778',date:'17/12/2026',time:'04:15:00'},'https://example.test/logo.png',false);
 assert(report.includes('شركة لاكتو مصر'));assert(report.includes('Industrial')===false);assert(report.includes('https://example.test/logo.png'));assert(report.includes('04:15:00'));assert(report.includes('&lt;script&gt;'));assert(!report.includes('<script>'));assert(report.includes('&lt;admin&gt;'));assert(!report.includes('12345.67'));assert(!report.includes('SECRET'));assert(report.includes('<tfoot>')&&report.includes('table-footer-group'));
 const actor=c.lmPrintActor(admin,new Date('2026-12-17T02:15:00Z'));assert.equal(actor.name,'مستخدم الاختبار');assert.equal(actor.code,'778');assert(actor.time.includes('٠٤')||actor.time.includes('04'));
 console.log('PASS: safe print HTML, company header/logo, Cairo date/time and footer; no unselected columns');
 // Exercise actual fresh profile read and fail-closed behavior with a synthetic preview.
 c.lmPrintOpen=()=>({});c.lmPrintAccess=async()=>admin;c.lmPrintStatusRows=async emp=>[['code',emp.code]];
 c.lmPrintShow=(w,title,parts)=>shows.push({title,parts});c.lmPrintError=(w,e)=>errors.push(e.message);
 c.emp=e1;await c.lmPrintEmployeeStatus(e1);assert.deepEqual(reads,['employees_v2/110']);assert.equal(shows[0].parts[0].rows[0][1],'110');
 wrongRecord=true;await c.lmPrintEmployeeStatus(e1);assert(errors.includes('EMPLOYEE_RECORD_MISMATCH'));assert.equal(shows.length,1);wrongRecord=false;
 let release;readGate=new Promise(r=>release=r);bindingValid=true;const p=c.lmPrintEmployeeStatus(e1);await new Promise(r=>setImmediate(r));bindingValid=false;release();await p;assert(errors.includes('ACCESS_OR_PROFILE_CHANGED'));assert.equal(shows.length,1);
 console.log('PASS: fresh single-code read, mismatched or stale profile never prints');
 // Exercise the real field-picker callback: selected columns only, filtered drivers only.
 bindingValid=true;readGate=null;shows=[];errors=[];
 class El{constructor(tag,cls,text=''){this.tag=tag;this.cls=cls;this.textContent=text;this.children=[];this.style={};this.value='';this.checked=false;}append(...x){this.children.push(...x);}replaceChildren(){this.children=[];}}
 let modal,confirm,closed=false;c.allEmployees=employees;c.portalAuth={currentUser:{uid:'admin'}};
 c.lm24El=(...args)=>new El(...args);c.lm24Modal=(_,build)=>{modal=new El('div');build(modal,()=>closed=true);};
 c.lm24Actions=(_card,_close,fn)=>confirm=fn;c.readEmployeeSources=async()=>employees;
 c.lmPrintShow=(w,title,parts)=>shows.push({title,parts});c.lmPrintOpen=()=>({});
 c.lmOpenEmployeeReportPicker();
 const scan=(el,fn)=>fn(el)?el:el.children.map(x=>scan(x,fn)).find(Boolean);
 const clear=scan(modal,x=>x.textContent==='إلغاء التحديد');assert(clear);clear.onclick();
 const salaryLabel=scan(modal,x=>x.tag==='label'&&x.children.some(y=>y.textContent.includes('الأجر الشامل')));
 const cb=salaryLabel.children.find(x=>x.tag==='input');cb.checked=true;cb.onchange();
 await confirm({disabled:false});assert(closed);assert.equal(shows.length,1);assert.equal(shows[0].parts[0].headers.length,1);assert(shows[0].parts[0].headers[0].includes('الأجر الشامل'));assert.deepEqual(Array.from(shows[0].parts[0].rows,r=>Array.from(r)),[['12345.67'],['12345.67']]);assert(!errors.length);
 console.log('PASS: actual picker preview prints only the chosen salary column and two filtered drivers');
 console.log('EMPLOYEE REPORT PRINT TESTS PASSED');
})().catch(e=>{console.error(e);process.exitCode=1;});
