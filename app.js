// Lacto Misr HR Portal v6.2 - Strict Language Isolation & Full Stability

function excelDateToJSDate(serial) {
    if (!serial || typeof serial !== 'number') return serial || '--';
    const utc_days = Math.floor(serial - 25569);
    const utc_value = utc_days * 86400 * 1000;
    const date_info = new Date(utc_value);
    if (isNaN(date_info.getTime())) return serial;
    const year = date_info.getUTCFullYear();
    const month = String(date_info.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date_info.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function updatePasswordEyeIcon() {
    const input = document.getElementById('login-password');
    const icon = document.getElementById('eye-icon');
    const button = document.getElementById('password-toggle');
    if (!input || !icon) return;
    const visible = input.type === 'text';
    icon.innerHTML = visible
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10.9 10.9 0 0 1 12 4.9c5.1 0 8.8 3.6 10 7.1-.4 1.3-1.3 2.6-2.4 3.7M6.2 6.2C4.2 7.6 2.8 9.4 2 12c1.2 3.6 4.9 7.1 10 7.1 1.2 0 2.3-.2 3.3-.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.7" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
    if (button) {
        button.setAttribute('aria-label', visible ? (currentLang === 'ar' ? 'إخفاء كلمة المرور' : 'Hide password') : (currentLang === 'ar' ? 'إظهار كلمة المرور' : 'Show password'));
        button.title = button.getAttribute('aria-label');
    }
}
function togglePasswordVisibility() {
    const input = document.getElementById('login-password');
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    updatePasswordEyeIcon();
}

const firebaseConfig = {
    apiKey: "AIzaSyA-ywy51h3TM6YF_n0bNj1D5lAMJ7uMnO4",
    authDomain: "lm-hr-portal.firebaseapp.com",
    databaseURL: "https://lm-hr-portal-default-rtdb.firebaseio.com",
    projectId: "lm-hr-portal",
    storageBucket: "lm-hr-portal.firebasestorage.app",
    messagingSenderId: "1008702496104",
    appId: "1:1008702496104:web:930dfe68388ef5a640cadd",
    measurementId: "G-Z6K3VG2SJ6"
};

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
    try { firebase.analytics(); } catch (e) {}
}
const db = firebase.database();
const portalAuth = firebase.auth();
const PORTAL_ADMIN_CODE = '778';
const PORTAL_ADMIN_EMAIL = 'mostafa.mohamed21@gmail.com';
const PORTAL_ADMIN_UID = 'iwiAJHISsqaMAVtT3NG3SNqaQ7m2';
function portalIsAdmin() { return !!portalAuth.currentUser && portalAuth.currentUser.uid === PORTAL_ADMIN_UID; }
const PORTAL_SECURITY_CODES = Object.freeze(['155','358','157']);
const LM_DIRECTOR_ROLE = 'commercial_technical_director';
// Firebase account permissions, not employee codes, are the source of authorization.
function lmPortalIsDirector(access){return access?.status==='Active'&&access.role===LM_DIRECTOR_ROLE;}
function lmPortalWorkspaceRole(access){return access?.role==='staff'||access?.role===LM_DIRECTOR_ROLE;}
function lmPortalHasPermission(access,module,action='view'){
 return lmPortalWorkspaceRole(access)&&access.status==='Active'&&access.permissions?.[module]?.view===true&&access.permissions?.[module]?.[action]===true;
}
function lmPortalDirectorAllows(access,module,action){return lmPortalHasPermission(access,module,action);}
function lmPortalDirectorPermissions(){return {};} // never auto-grant a role permission
function lmDirectorPermissionAllowed(module,action){return LM_PORTAL_PERMISSION_MODULES.some(m=>m[0]===module)&&LM_PORTAL_PERMISSION_ACTIONS.some(a=>a[0]===action);}
async function lmPortalReadScope(access){
 const scope=(await db.ref('portal_scope_drafts/'+access.code).once('value')).val();
 // Existing independent accounts had company scope; preserve that until Admin saves a scope.
 return scope||(access.role===LM_DIRECTOR_ROLE?{mode:'all',legacy:true}:null);
}
const LM_PORTAL_IDENTITY_FIELDS=['اسم الموظف ','اسم الموظف','name_ar','emp_name _en','employee_name_en','name_en','الوظيفة','الوظيفة ','job title ','job title','الإدارة ','الإدارة','department ','department','photoUrl','photo','الصورة','رابط الصورة'];
async function lmPortalReadIdentity(code){
 const result={code:String(code)},ref=db.ref('employees_v2/'+code);
 await Promise.all(LM_PORTAL_IDENTITY_FIELDS.map(async key=>{try{const v=(await ref.child(key).once('value')).val();if(typeof v==='string'&&v.trim())result[key]=v;}catch(e){}}));
 return result;
}
async function lmPortalPublishDirectory(){
 if(!portalIsAdmin()||!allEmployees.length)return;
 const rows={};for(const emp of allEmployees){const code=String(getEmployeeCode(emp)||'');if(!/^\d+$/.test(code))continue;
 const fields=LM_PORTAL_IDENTITY_FIELDS.filter(k=>!['photoUrl','photo','الصورة','رابط الصورة'].includes(k));const row={code,portalActive:!lm23IsArchived(emp)};
 for(const key of fields)if(typeof emp[key]==='string'&&emp[key].trim())row[key]=emp[key];rows[code]=row;}
 if(Object.keys(rows).length)await db.ref('portal_scope_directory').set(rows);
}
async function lmPortalScopedRecords(access,full=false){
 const scope=await lmPortalReadScope(access);if(!scope)throw Error(hrText('لم يحدد الأدمن نطاق البيانات لهذا الحساب بعد','Administrator has not configured data scope'));
 const ref=db.ref(full?'employees_v2':'portal_scope_directory'),rows={};
 const merge=snap=>Object.assign(rows,snap.val()||{});
 if(scope.mode==='all')merge(await ref.once('value'));
 else if(scope.mode==='own_department'){
  const own=await lmPortalReadIdentity(access.code),key=['الإدارة ','الإدارة'].find(k=>own[k]?.trim());if(!key)throw Error('SCOPE_DEPARTMENT_MISSING');
  merge(await ref.orderByChild(key).equalTo(own[key]).once('value'));
 }else if(scope.mode==='departments'){
  const targets=Object.keys(scope.targetMap||{}).filter(k=>scope.targetMap[k]===true);if(!targets.length)throw Error(hrText('أعد حفظ نطاق الإدارات من حساب الأدمن','Save selected departments again'));
  for(const target of targets)for(const key of ['الإدارة ','الإدارة'])merge(await ref.orderByChild(key).equalTo(target).once('value'));
 }else if(scope.mode==='employees'){
  const targets=Object.keys(scope.targetMap||{}).filter(k=>scope.targetMap[k]===true);
  if(!targets.length)throw Error(hrText('أعد حفظ نطاق الموظفين من حساب الأدمن','Save selected employees again'));
  for(const code of targets){const snap=await ref.child(code).once('value');if(snap.exists())rows[code]=snap.val();}
 }else throw Error('SCOPE_NOT_ENABLED');
 if(portalAuth.currentUser?.uid!==access.uid)throw Error('ACCESS_DENIED');
 return rows;
}
let lmPortalDashboardRows=null,lmPortalScopeSnapshot=null;
function lmPortalCompanyScope(){return lmPortalScopeSnapshot?.mode==='all';}
async function lmPortalScopeStaff(access){return lmPortalScopedRecords(access,lmPortalHasPermission(lmPortalNavigationAccess,'employees','view'));}

function lmPortalStaffEmail(code){return 'portal-'+String(code)+'@staff.lactomisr.invalid';}
async function lmPortalStaffRole(code,user){
 if(!user||!/^\d+$/.test(String(code)))return null;
 const role=(await db.ref('portal_access/'+user.uid).once('value')).val();
 if(!role||String(role.code)!==String(code)||role.status!=='Active')return null;
 return role;
}
// Central authorization helper: always resolve the current authenticated account.
async function lmPortalRequirePermission(module,action){
 const user=portalAuth.currentUser;
 if(!user)throw Error('ACCESS_DENIED');
 if(portalIsAdmin())return {uid:user.uid,role:'admin',code:PORTAL_ADMIN_CODE};
 if(!LM_PORTAL_PERMISSION_MODULES.some(m=>m[0]===module)||!LM_PORTAL_PERMISSION_ACTIONS.some(a=>a[0]===action))throw Error('ACCESS_DENIED');
 const access=(await db.ref('portal_access/'+user.uid).once('value')).val();
 if(portalAuth.currentUser?.uid!==user.uid||access?.status!=='Active')throw Error('ACCESS_DENIED');
 if(!(['milk-bonus','payroll-cycle'].includes(module)?lmWorkflowPermission(access,module,action):lmPortalHasPermission(access,module,action)))throw Error('ACCESS_DENIED');
 return {uid:user.uid,role:access.role,code:String(access.code)};
}
let lmPortalNavigationAccess=null;
async function lmPortalEnterOriginalWorkspace(code,user){
 const ref=db.ref('portal_access/'+user.uid);
 const pages=['dashboard','employees','payroll','notifications','attendance','leave-balances','appraisal','permissions','bradford','service-center','recruitment','missions','clinic','complaints','chat','reports','administrative-decisions','disciplinary','forms-library'];
 const initial=(await ref.once('value')).val();
 if(portalAuth.currentUser?.uid!==user.uid)throw Error('ACCESS_DENIED');
 if(!initial||String(initial.code)!==code||!pages.some(p=>lmPortalCanOpenPage(p,initial)))throw Error('ACCESS_DENIED');
 lmPortalNavigationAccess=initial;
 allEmployees=[];lmPortalDashboardRows=null;
 currentUserData={code,name:code};
 portalInitialized=true;
 const applyNav=access=>{
  document.querySelectorAll('.hr-nav').forEach(el=>{const visible=lmPortalCanOpenPage(el.dataset.page,access);el.hidden=!visible;if(!visible)el.style.setProperty('display','none','important');else el.style.removeProperty('display');});
 };
 function invalidate(access){
  applyNav(access);allEmployees=[];lmPortalDashboardRows=null;activeEmployeeCode=null;
  for(const p of pages){const el=document.getElementById('hr-'+p+'-view');if(el)el.replaceChildren();}
  for(const id of ['employees-list-view','employee-profile-view']){const el=document.getElementById(id);if(el){el.classList.add('hidden');el.style.display='none';}}
  for(const d of document.querySelectorAll('dialog[open]'))try{d.close();}catch(e){}
  document.body.classList.remove('portal-signed-in');portalInitialized=false;
 }
 applyNav(initial);
 let initialScope=null;try{initialScope=await lmPortalReadScope({code,role:initial.role});}catch(e){}
 lmPortalScopeSnapshot=initialScope;
 currentUserData=await lmPortalReadIdentity(code);
 if(portalAuth.currentUser?.uid!==user.uid)throw Error('ACCESS_DENIED');
 const label=document.getElementById('current-user-label');if(label){label.removeAttribute('data-translate');label.textContent=getEmployeeJob(currentUserData)!=='--'?getEmployeeJob(currentUserData):hrText('حساب البورتال','Portal account');label.classList.remove('hidden');}
 const badge=document.getElementById('lm-header-badge');if(badge){badge.hidden=true;badge.style.setProperty('display','none','important');}
 lmUpdateHeaderIdentity();
 document.querySelectorAll('button[onclick="lmOpenMassHiring()"],button[onclick="openAddEmployeeModal()"]').forEach(el=>{const allowed=false;el.hidden=!allowed;if(!allowed)el.style.setProperty('display','none','important');});
 if(lmPortalCanOpenPage('employees',initial))await loadEmployeesFromFirebase();
 else if(lmPortalCanOpenPage('dashboard',initial))try{lmPortalDashboardRows=Object.values(await lmPortalScopeStaff({uid:user.uid,code,role:initial.role}));}catch(e){lmPortalDashboardRows=null;}
 const savedPage=sessionStorage.getItem('lacto_active_code')===code?sessionStorage.getItem('lm_active_page'):null;
 const first=pages.includes(savedPage)&&lmPortalCanOpenPage(savedPage,initial)?savedPage:pages.find(p=>lmPortalCanOpenPage(p,initial));
 sessionStorage.setItem('lacto_active_code',code);showHRPage(first);
 document.body.classList.add('portal-signed-in');hideLogin();document.documentElement.classList.remove('lm-auth-pending');
 let invalidated=false;
 function refreshAccess(access,reason){
  if(invalidated||portalAuth.currentUser?.uid!==user.uid)return;
  invalidated=true;lmPortalNavigationAccess=access;invalidate(access);
  if(!access||String(access.code)!==code||access.status!=='Active'||!pages.some(p=>lmPortalCanOpenPage(p,access))){lmPortalNavigationAccess=null;portalAuth.signOut().finally(()=>location.reload());}
  else {sessionStorage.setItem('lacto_active_code',code);location.reload();}
 }
 ref.on('value',snap=>{const access=snap.val();if(JSON.stringify(access)!==JSON.stringify(initial))refreshAccess(access,'permissions');},()=>refreshAccess(null,'denied'));
 const scopeRef=db.ref('portal_scope_drafts/'+code);scopeRef.on('value',snap=>{const v=snap.val()||(initial.role===LM_DIRECTOR_ROLE?{mode:'all',legacy:true}:null);if(JSON.stringify(v)!==JSON.stringify(initialScope))refreshAccess(lmPortalNavigationAccess,'scope');},()=>refreshAccess(null,'scope denied'));
}

async function lmPortalStaffLogin(code,pass){
 await portalAuth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
 try{
  const {user}=await portalAuth.signInWithEmailAndPassword(lmPortalStaffEmail(code),pass);
  const role=await lmPortalStaffRole(code,user);
  if(!role)throw Error('UNAUTHORIZED_STAFF');
  if(role.role==='security'||(role.role==='staff'&&['security','visitors','security_reports'].some(k=>role.permissions?.[k]?.view===true)&&!Object.entries(role.permissions||{}).some(([k,p])=>!['security','visitors','security_reports'].includes(k)&&p?.view===true))){
   sessionStorage.setItem('lm_security_code',code);
   window.location.assign('security-gate.html');
   return;
  }
  if(!lmPortalWorkspaceRole(role))throw Error('UNAUTHORIZED_STAFF');
  await lmPortalEnterOriginalWorkspace(code,user);
 }catch(e){sessionStorage.removeItem('lm_security_code');await portalAuth.signOut().catch(()=>{});throw e;}
}



let allEmployees = [];
let lmCustomFieldDefinitions = {};
async function lmLoadCustomFieldDefinitions(){const s=await db.ref('employee_field_definitions').once('value');lmCustomFieldDefinitions=s.val()||{};}

let currentLang = localStorage.getItem('lacto_lang') || 'ar';
let activeEmployeeCode = null;
let currentUserData = null;
let portalInitialized = false;

const translations = {
    ar: {
        admin: "مسؤول النظام", control_panel: "غرفة التحكم", nav_home: "الرئيسية والموظفين", nav_depts: "الإدارات والأقسام",
        nav_attendance: "الحضور والإنصراف", nav_reports: "التقارير والإحصائيات", total_emp: "إجمالي العاملين", active_depts: "الإدارات النشطة",
        system_status: "حالة النظام", connected: "مستقر", emp_list: "قائمة العاملين بالقاعدة", search_placeholder: "بحث بالاسم أو الكود...",
        th_code: "الكود", th_name: "اسم الموظف", th_dept: "الإدارة", th_job: "الوظيفة", th_hire: "تاريخ التعيين", th_actions: "الإجراءات",
        loading: "جاري جلب البيانات من القاعدة...", no_results: "لا توجد نتائج مطابقة للبحث", action_btn: "عرض الملف", back_btn: "← العودة للقائمة",
        profile_title: "الملف الوظيفي الشامل", edit_btn: "تعديل البيانات", save_btn: "حفظ", yes_btn: "نعم", cancel_btn: "إلغاء",
        confirm_title: "هل ترغب في حفظ التعديلات؟", change_photo: "تعديل الصورة", sec_job: "البيانات الوظيفية", manager_label: "المدير المباشر",
        service_years: "سنوات الخدمة", sec_qual: "المؤهل العلمي", qual_label: "المؤهل", qual_auth: "جهة المؤهل", sec_personal: "البيانات الشخصية",
        dob_label: "تاريخ الميلاد", age_label: "السن حتى تاريخه", insurance_label: "الحالة التأمينية", pob_label: "مكان الميلاد",
        toast_success: "تم حفظ التعديلات بنجاح وتحديث بيانات البورتال", login_title: "تسجيل الدخول", login_subtitle: "أدخل كود الموظف وكلمة المرور",
        code_placeholder: "كود الموظف", pass_placeholder: "كلمة المرور", remember_me: "تذكرني", forgot_pass: "نسيت كلمة المرور؟", login_btn: "دخول للنظام",
        logout_btn: "تسجيل الخروج", login_required: "يرجى إدخال كود الموظف وكلمة المرور", login_not_found: "كود الموظف غير مسجل!",
        login_wrong_pass: "كلمة المرور غير صحيحة!", setup_password_title: "الموظف مسجل لكن لا توجد كلمة مرور. أنشئ كلمة مرور للمتابعة.", confirm_password_placeholder: "تأكيد كلمة المرور", create_password_btn: "إنشاء كلمة المرور والدخول", password_mismatch: "كلمتا المرور غير متطابقتين.", password_too_short: "كلمة المرور يجب أن تكون 6 أحرف على الأقل.", password_saved: "تم إنشاء كلمة المرور وحفظها. جاري تسجيل الدخول...", login_error: "حدث خطأ أثناء الاتصال، حاول مرة أخرى.", logged_out: "تم تسجيل الخروج بنجاح",
        add_employee_btn: "+ إضافة موظف", add_employee_title: "إضافة موظف جديد", add_employee_hint: "سيتم إنشاء السجل مباشرة في قاعدة بيانات البورتال.", save_employee_btn: "حفظ الموظف",
        employee_exists: "هذا الكود موجود بالفعل.", employee_saved: "تمت إضافة الموظف بنجاح إلى Firebase.", required_code: "كود الموظف مطلوب.",
        firebase_fields_title: "حقول سجل الموظف", firebase_fields_hint: "كل الحقول المسجلة للموظف تظهر هنا ويمكن تعديلها.",
        add_custom_field_btn: "+ إضافة خانة إضافية", custom_field_title: "إضافة خانة إضافية", field_name_label: "اسم الخانة", field_value_label: "القيمة",
        custom_field_saved: "تمت إضافة الخانة وتحديث Firebase فوراً.", custom_field_invalid: "اسم الخانة غير صالح. تجنب . # $ [ ] /",
        forgot_title: "استعادة كلمة المرور", forgot_hint: "سيتم إرسال رابط إعادة تعيين كلمة المرور إلى بريد الإدارة.", forgot_code_placeholder: "كود الموظف",
        forgot_email_placeholder: "البريد الإلكتروني (يُطلب فقط إذا لم يكن مسجلاً)", verification_placeholder: "رمز التحقق", new_password_placeholder: "كلمة المرور الجديدة",
        send_code_btn: "إرسال رابط إعادة التعيين", verify_reset_btn: "تحقق وتغيير كلمة المرور", forgot_email_note: "يجب تفعيل خدمة البريد في Firebase (Trigger Email/Cloud Function) لكي يصل الرمز فعلياً إلى البريد.",
        email_required: "أدخل البريد الإلكتروني.", code_sent: "تم إنشاء رمز التحقق وتجهيزه للإرسال إلى البريد.", code_sent_no_email: "تم تجهيز الرمز، لكن خدمة البريد غير مفعلة في Firebase بعد.",
        invalid_code: "رمز التحقق غير صحيح أو منتهي.", password_changed: "تم تغيير كلمة المرور بنجاح.", new_password_required: "أدخل كلمة المرور الجديدة.",
        code_expired: "انتهت صلاحية رمز التحقق، اطلب رمزاً جديداً.", employee_email_found: "تم العثور على البريد المسجل.", employee_email_missing: "لا يوجد بريد مسجل، أدخل بريد الموظف.",
        schema_loading: "جاري تجهيز حقول سجل الموظف...",
        header_brand: "لاكتو مصر - شؤون العاملين", powered_by: "برمجة وتطوير إدارة الموارد البشرية", portal_version: "بورتال الموظفين v5.2 - النسخة الاحترافية"
    },
    en: {
        admin: "System Admin", control_panel: "Control Room", nav_home: "Home & Employees", nav_depts: "Departments",
        nav_attendance: "Attendance & Departure", nav_reports: "Reports & Analytics", total_emp: "Total Employees", active_depts: "Active Departments",
        system_status: "System Status", connected: "Stable", emp_list: "Database Employees List", search_placeholder: "Search by name or code...",
        th_code: "CODE", th_name: "EMPLOYEE NAME", th_dept: "DEPARTMENT", th_job: "JOB TITLE", th_hire: "HIRE DATE", th_actions: "ACTIONS",
        loading: "Fetching data from database...", no_results: "No matching results found", action_btn: "View Profile", back_btn: "← Back to List",
        profile_title: "Comprehensive Employee Profile", edit_btn: "Edit Data", save_btn: "Save", yes_btn: "Yes", cancel_btn: "Cancel",
        confirm_title: "Do you want to save changes?", change_photo: "Change Photo", sec_job: "Job Details", manager_label: "Direct Manager",
        service_years: "Years of Service", sec_qual: "Education Qualification", qual_label: "Qualification", qual_auth: "Issuing Authority", sec_personal: "Personal Data",
        dob_label: "Date of Birth", age_label: "Age to Date", insurance_label: "Insurance Status", pob_label: "Place of Birth",
        toast_success: "Changes saved successfully in the Portal", login_title: "Sign in", login_subtitle: "Enter employee code and password",
        code_placeholder: "Employee Code", pass_placeholder: "Password", remember_me: "Remember Me", forgot_pass: "Forgot password?", login_btn: "Sign in",
        logout_btn: "Sign out", login_required: "Please enter employee code and password", login_not_found: "Employee code not found!",
        login_wrong_pass: "Incorrect password!", setup_password_title: "Your employee record exists but has no password. Create one to continue.", confirm_password_placeholder: "Confirm password", create_password_btn: "Create Password & Sign In", password_mismatch: "The passwords do not match.", password_too_short: "Password must be at least 6 characters.", password_saved: "Password created and saved. Signing in...", login_error: "Connection error. Please try again.", logged_out: "Signed out successfully",
        add_employee_btn: "+ Add Employee", add_employee_title: "Add New Employee", add_employee_hint: "The record will be created in the Portal database.", save_employee_btn: "Save Employee",
        employee_exists: "This employee code already exists.", employee_saved: "Employee added successfully to Firebase.", required_code: "Employee code is required.",
        firebase_fields_title: "Employee Record Fields", firebase_fields_hint: "All stored employee fields appear here and can be edited.",
        add_custom_field_btn: "+ Add Extra Field", custom_field_title: "Add Extra Field", field_name_label: "Field Name", field_value_label: "Value",
        custom_field_saved: "Field added and Firebase updated immediately.", custom_field_invalid: "Invalid field name. Avoid . # $ [ ] /",
        forgot_title: "Password Recovery", forgot_hint: "A password reset link will be sent to the admin email.", forgot_code_placeholder: "Employee Code",
        forgot_email_placeholder: "Email (only required if not registered)", verification_placeholder: "Verification Code", new_password_placeholder: "New Password",
        send_code_btn: "Send Reset Link", verify_reset_btn: "Verify & Change Password", forgot_email_note: "Firebase email delivery (Trigger Email/Cloud Function) must be enabled for the code to reach the mailbox.",
        email_required: "Enter an email address.", code_sent: "Verification code created and queued for email delivery.", code_sent_no_email: "Code prepared, but Firebase email delivery is not enabled yet.",
        invalid_code: "Invalid or expired verification code.", password_changed: "Password changed successfully.", new_password_required: "Enter the new password.",
        code_expired: "The verification code has expired. Request a new one.", employee_email_found: "Registered email found.", employee_email_missing: "No registered email found. Enter the employee email.",
        schema_loading: "Preparing Firebase fields...",
        header_brand: "Lacto Misr HR", powered_by: "Powered by HR Department", portal_version: "Portal v5.2 - Pro Edition"
    }
};

// دوال جلب البيانات الصارمة للفصل بين اللغات (بدون أي تداخل عربي مع إنجليزي)
function getEmployeeName(emp) {
    if (!emp) return '--';
    if (currentLang === 'ar') {
        return getField(emp, 'اسم الموظف ', 'اسم الموظف', 'name_ar') || '--';
    } else {
        return getField(emp, 'emp_name _en', 'employee_name_en', 'name_en') || '--';
    }
}

function getEmployeeDept(emp) {
    if (!emp) return '--';
    if (currentLang === 'ar') {
        return getField(emp, 'الإدارة ', 'الإدارة') || '--';
    } else {
        return getField(emp, 'department ', 'department', 'dept') || '--';
    }
}

function getEmployeeJob(emp) {
    if (!emp) return '--';
    if (currentLang === 'ar') {
        return getField(emp, 'الوظيفة', 'الوظيفة ') || '--';
    } else {
        return getField(emp, 'job title ', 'job title') || '--';
    }
}

const fieldLabels = {
    code: ['الكود', 'CODE'], name: ['اسم الموظف', 'EMPLOYEE NAME'], department: ['الإدارة', 'DEPARTMENT'], jobTitle: ['الوظيفة', 'JOB TITLE'],
    directManager: ['المدير المباشر', 'DIRECT MANAGER'], hireDate: ['تاريخ التعيين', 'HIRE DATE'], yearsService: ['سنوات الخدمة', 'YEARS OF SERVICE'],
    qualification: ['المؤهل', 'QUALIFICATION'], qualAuth: ['جهة المؤهل', 'QUALIFICATION AUTHORITY'], dob: ['تاريخ الميلاد', 'DATE OF BIRTH'],
    age: ['السن حتى تاريخه', 'AGE TO DATE'], insuranceStatus: ['الحالة التأمينية', 'INSURANCE STATUS'], pob: ['مكان الميلاد', 'PLACE OF BIRTH'],
    photoUrl: ['رابط الصورة', 'PHOTO URL'], email: ['البريد الإلكتروني', 'EMAIL'], password: ['كلمة المرور', 'PASSWORD']
};

function tr(key) { return translations[currentLang][key] || key; }
// Read-only key normalization: never rename Firebase keys or overwrite their values.
function lmNormalizeFieldKey(key) { return String(key ?? '').normalize('NFKC').replace(/\s+/g,' ').trim().toLocaleLowerCase(); }
function getField(emp, ...keys) {
    if (!emp || typeof emp !== 'object') return '';
    for (const key of keys) {
        if (Object.prototype.hasOwnProperty.call(emp,key) && emp[key] != null && String(emp[key]).trim() !== '') return emp[key];
    }
    const normalized = new Map(Object.keys(emp).map(key=>[lmNormalizeFieldKey(key),key]));
    for (const key of keys) {
        const realKey=normalized.get(lmNormalizeFieldKey(key));
        if (realKey !== undefined && emp[realKey] != null && String(emp[realKey]).trim() !== '') return emp[realKey];
    }
    return '';
}
function getEmployeeCode(emp) { return String(getField(emp, 'الكود', 'code', 'employeeCode', 'empCode', 'EmployeeCode', 'employee_code', 'ID', 'id') || '').trim(); }

function existingKey(obj, keys, fallback) {
    for (const key of keys) if (Object.prototype.hasOwnProperty.call(obj || {}, key)) return key;
    const normalized=new Map(Object.keys(obj||{}).map(key=>[lmNormalizeFieldKey(key),key]));
    for (const key of keys) {const found=normalized.get(lmNormalizeFieldKey(key));if(found!==undefined)return found;}
    return fallback || keys[0];
}
function putMapped(obj, source, keys, value, fallback) {
    const key = existingKey(source, keys, fallback);
    obj[key] = value;
}
// Paired fields must never cross-write the opposite language during profile editing.
const LM_PROFILE_LANGUAGE_KEYS = {
 'prof-name':{ar:['اسم الموظف ','اسم الموظف','name_ar'],en:['emp_name _en','employee_name_en','name_en']},
 'prof-dept':{ar:['الإدارة ','الإدارة'],en:['department ','department']},
 'prof-job':{ar:['الوظيفة','الوظيفة '],en:['job title ','job title']},
 'prof-manager':{ar:['المدير المباشر ','المدير المباشر'],en:['direct manager ','direct manager']},
 'prof-qual':{ar:['المؤهل'],en:['qualification']},
 'prof-qual-auth':{ar:['جهة المؤهل ','جهة المؤهل'],en:['qulification issuing authority','qualification issuing authority']},
 'prof-insurance':{ar:['الحالة التأمينية ','الحالة التأمينية'],en:['insurance status ','insurance status']},
 'prof-pob':{ar:['مكان الميلاد'],en:['pob']}
};
function lmPutProfileLanguageField(updated, employee, inputId) {
 const keys=LM_PROFILE_LANGUAGE_KEYS[inputId][currentLang];
 const normalized=new Set(keys.map(lmNormalizeFieldKey));
 const actual=Object.keys(employee).find(k=>normalized.has(lmNormalizeFieldKey(k)));
 // Do not create a new language field silently when a record has no matching key.
 if(actual) updated[actual]=document.getElementById(inputId).value;
}
function displayKey(key) {
    if (fieldLabels[key]) return fieldLabels[key][currentLang==='ar'?0:1];
    const cleaned = String(key).replace(/_/g,' ').trim();
    return currentLang==='ar' ? cleaned : cleaned.toUpperCase();
}
function isValidFirebaseKey(key) { return key && !/[.#$\[\]\/]/.test(key) && key !== '.priority'; }

function toggleLoginLangMenu(event) {
    if (event) event.stopPropagation();
    document.getElementById('login-lang-menu')?.classList.toggle('show');
}
function toggleLangDropdown(event) {
    if (event) event.stopPropagation();
    document.getElementById('lang-dropdown')?.classList.toggle('show');
}

function setLanguage(lang) {
    if(typeof fahdHasUnsavedChanges==='function' && fahdHasUnsavedChanges() && !window.fahdNavigationApproved){fahdGuardNavigation(()=>setLanguage(lang));return;}
    currentLang = lang === 'en' ? 'en' : 'ar';
    if(typeof fahdEditing!=='undefined' && fahdEditing?.code && typeof allEmployees!=='undefined'){const current=allEmployees.find(e=>String(getEmployeeCode(e))===String(fahdEditing.code));if(current && document.getElementById('fahd1-native')?.offsetParent!==null)queueMicrotask(()=>fahdRender(current));}
    localStorage.setItem('lacto_lang', currentLang);
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    const hrBrand=document.getElementById('hr-header-brand');if(hrBrand)hrBrand.textContent=hrBrand.dataset[currentLang];

    const short = document.getElementById('login-lang-short');
    if (short) short.innerText = currentLang.toUpperCase();
    const code = document.getElementById('lang-code');
    if (code) code.innerText = currentLang.toUpperCase();

    document.querySelectorAll('[data-translate]').forEach(el => {
        const key = el.getAttribute('data-translate');
        if (translations[currentLang][key]) el.innerText = translations[currentLang][key];
    });
    document.querySelectorAll('[data-translate-placeholder]').forEach(el => {
        const key = el.getAttribute('data-translate-placeholder');
        if (translations[currentLang][key]) el.placeholder = translations[currentLang][key];
    });

    const subtitle = document.getElementById('introSubtitle');
    if (subtitle) subtitle.innerText = subtitle.getAttribute(`data-${currentLang}`) || '';
    const copyright = document.getElementById('copyrightText');
    if (copyright) copyright.innerText = copyright.getAttribute(`data-${currentLang}`) || '';
    const slogan = document.getElementById('login-brand-slogan');
    if (slogan) slogan.innerText = currentLang === 'ar' ? 'شركاء في رحلة نمو طفلك' : "Partners in your child's growth journey";
    const brandName = document.getElementById('login-brand-name');
    if (brandName) brandName.innerText = currentLang === 'ar' ? 'لاكتو مصر' : 'Lacto Misr';

    document.getElementById('login-lang-menu')?.classList.remove('show');
    document.getElementById('lang-dropdown')?.classList.remove('show');
    updatePasswordEyeIcon();
    const confirmPass = document.getElementById('confirm-new-password');
    if (confirmPass) confirmPass.placeholder = tr('confirm_password_placeholder');
    const setupNote = document.getElementById('first-password-note');
    if (setupNote) setupNote.innerText = tr('setup_password_title');
    const createBtn = document.getElementById('create-password-btn');
    if (createBtn) createBtn.innerText = tr('create_password_btn');
    lmPopulateEmployeeFilters();
    filterEmployees();
    if (typeof renderHRWorkspace === 'function') renderHRWorkspace();
    if (activeEmployeeCode !== null && hrActivePage === 'employees') viewEmployee(activeEmployeeCode);
    document.querySelectorAll("[data-ar][data-en]:not(.hr-nav [data-ar])").forEach(el=>{el.textContent=el.getAttribute("data-"+currentLang);});
    if (document.getElementById('add-employee-modal') && !document.getElementById('add-employee-modal').classList.contains('hidden')) buildAddEmployeeForm();
    if(typeof lmUpdateHeaderIdentity==='function') lmUpdateHeaderIdentity();
    if(typeof lmV54RefreshAttendanceLanguage==='function') lmV54RefreshAttendanceLanguage();

}

function showLoginMessage(message, type='error') {
    const el = document.getElementById('login-error');
    if (!el) return;
    el.style.color = type === 'success' ? '#67e8f9' : '#f87171';
    el.innerText = message || '';
}

function hideLogin() {
    const modal = document.getElementById('login-modal');
    if (!modal) return;
    modal.style.opacity = '0';
    modal.style.pointerEvents = 'none';
    setTimeout(() => modal.style.display='none', 350);
}

// PORTAL V2 (2026-10-25): read/write canonical employee records by employee CODE.
// Legacy numeric root records are intentionally untouched and no longer read.
// The pilot employee 950 remains in its original path until separately migrated.
const PORTAL_EMPLOYEE_COLLECTION = 'employees_v2';
// employees_v2 is the sole employee data source; legacy roots are never read.
function portalSafeRecord(data, code, path) {
    const safeData = {...data};
    for (const field of Object.keys(safeData)) {
        if (/^(password|pass|passwordhash|كلمة المرور)$/i.test(field)) delete safeData[field];
    }
    return {...safeData, code: String(code), _firebasePath: path, _firebaseKey: String(code)};
}
async function readEmployeeSources() {
    await lmPortalRequirePermission('employees','view');
    // Fail closed: a denied /employees_v2 read must not silently show stale records.
    const ref=db.ref(PORTAL_EMPLOYEE_COLLECTION);
    let scopedRecords={};
    if(portalIsAdmin()){
      const snap=await ref.once('value');if(!snap.exists())throw Error('EMPLOYEES_V2_MISSING');scopedRecords=snap.val()||{};
    }else{
      const access=await lmPortalRequirePermission('employees','view');
      scopedRecords=await lmPortalScopedRecords(access,true);
    }
    const records = [];
    const byCode = new Set();
    Object.entries(scopedRecords).forEach(([key, data]) => {
        if (!data || typeof data !== 'object' || Array.isArray(data)) return;
        const embedded = String(getField(data,'code','الكود','employeeCode') || '').trim();
        if (!/^\d+$/.test(key) || embedded !== key) {
            console.warn('Skipped employee record with mismatched key/code', key);
            return;
        }
        if (byCode.has(key)) return;
        byCode.add(key);
        records.push(portalSafeRecord(data, key, PORTAL_EMPLOYEE_COLLECTION + '/' + key));
    });
    records.sort((a,b)=>Number(a.code)-Number(b.code));
    return records;
}

async function findEmployeeRecord(code) {
    const records = await readEmployeeSources();
    const match = records.find(record => String(getEmployeeCode(record)).trim() === String(code).trim());
    if (!match) return null;
    return {
        key: match._firebaseKey || String(code),
        data: match,
        path: match._firebasePath || `${PORTAL_EMPLOYEE_COLLECTION}/${match._firebaseKey || code}`
    };
}

function showFirstPasswordSetup(code, employeeRecord) {
    const panel = document.getElementById('first-password-setup');
    if (!panel) return;
    panel.dataset.employeeCode = code;
    panel.dataset.employeePath = employeeRecord ? employeeRecord.path : '';
    panel.classList.remove('hidden');
    const note = document.getElementById('first-password-note');
    if (note) note.innerText = tr('setup_password_title');
    const password = document.getElementById('login-password');
    if (password) { password.value = ''; password.placeholder = currentLang === 'ar' ? 'أنشئ كلمة مرور جديدة' : 'Create a new password'; password.setAttribute('autocomplete', 'new-password'); }
    const confirm = document.getElementById('confirm-new-password');
    if (confirm) { confirm.value = ''; confirm.placeholder = tr('confirm_password_placeholder'); confirm.focus(); }
    const create = document.getElementById('create-password-btn');
    if (create) create.innerText = tr('create_password_btn');
    showLoginMessage('', 'success');
}

async function handleLogin() {
    const code = String(document.getElementById('login-emp-code')?.value || '').trim();
    const pass = String(document.getElementById('login-password')?.value || '');
    const remember = !!document.getElementById('remember-me')?.checked;
    if (!code || !pass) { showLoginMessage(tr('login_required')); return; }
    if (code !== PORTAL_ADMIN_CODE && /^\d+$/.test(code)) {
        showLoginMessage(currentLang==='ar'?'جاري التحقق من الحساب والصلاحيات...':'Verifying account and permissions...','success');
        try{await lmPortalStaffLogin(code,pass);}catch(e){showLoginMessage(currentLang==='ar'?'تعذر الدخول أو الحساب غير مصرح به.':'Sign-in failed or access denied.');}
        return;
    }
    if (code !== PORTAL_ADMIN_CODE) { showLoginMessage(currentLang === 'ar' ? 'هذا الإصدار التجريبي مخصص لحساب الإدارة فقط.' : 'This test build is restricted to the admin account.'); return; }
    showLoginMessage(currentLang === 'ar' ? 'جاري التحقق من بيانات الدخول...' : 'Verifying credentials...', 'success');
    try {
        await portalAuth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
        const credential = await portalAuth.signInWithEmailAndPassword(PORTAL_ADMIN_EMAIL, pass);
        if (credential.user.uid !== PORTAL_ADMIN_UID) {
            await portalAuth.signOut();
            throw new Error('ADMIN_UID_MISMATCH');
        }
        await completeLogin(code, null, remember, {code, name: currentLang === 'ar' ? 'مسؤول النظام' : 'System Admin'});
    } catch (error) {
        console.error('Portal auth failed:', error.code || error.message);
        showLoginMessage(error.message === 'ADMIN_UID_MISMATCH'
            ? (currentLang === 'ar' ? 'الحساب لا يطابق UID المسؤول المحدد.' : 'Admin UID mismatch.')
            : (currentLang === 'ar' ? 'تعذر تسجيل الدخول. تأكد من كلمة المرور وإعدادات الاتصال.' : 'Sign-in failed. Check your password and connection settings.'));
    }
}

// First-time password creation must be done through Firebase Authentication, never the database.
let lmPortalActivationBusy=false;
function lmPortalOpenActivation(){
 const panel=document.getElementById('first-password-setup');
 if(!panel)return;
 panel.classList.toggle('hidden');
}
async function createFirstPassword(){
 if(lmPortalActivationBusy)return;
 const code=String(document.getElementById('login-emp-code')?.value||'').trim(),token=String(document.getElementById('lm-portal-activation-token')?.value||'').trim().toLowerCase(),pass=String(document.getElementById('login-password')?.value||''),confirm=String(document.getElementById('confirm-new-password')?.value||'');
 if(!/^\d+$/.test(code)||code===PORTAL_ADMIN_CODE||! /^[a-hj-km-np-z2-9]{8}$/.test(token)||pass.length<8||pass!==confirm){showLoginMessage(hrText('راجع الكود وكود التفعيل وكلمة المرور وتأكيدها (8 أحرف على الأقل)','Check employee code, activation code and matching password (8 characters minimum)'));return;}
 lmPortalActivationBusy=true;
 let created=null,committed=false;
 try{
 const proof=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
 await portalAuth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
 created=(await portalAuth.createUserWithEmailAndPassword(lmPortalStaffEmail(code),pass)).user;
 await db.ref('portal_activation_claims/'+code).set({authUid:created.uid,proof,createdAt:firebase.database.ServerValue.TIMESTAMP});
 committed=true;
 const permissions=(await db.ref('portal_activation/'+code+'/permissions').once('value')).val();
 if(!permissions||!Object.values(permissions).some(p=>p&&p.view===true))throw Error('NO_ISSUED_PERMISSIONS');
 let role='staff';
 try{role=(await db.ref('portal_activation/'+code+'/role').once('value')).val()||'staff';}catch(e){if(!/permission.denied/i.test(String(e.code||e.message)))throw e;}
 if(!['staff',LM_DIRECTOR_ROLE].includes(role))throw Error('INVALID_ISSUED_ROLE');
 await db.ref('portal_access/'+created.uid).set({code,role,status:'Active',permissions});
 await portalAuth.signOut();
 showLoginMessage(hrText('تم تفعيل الحساب بنجاح.','Account activated successfully.'),'success');
 document.getElementById('first-password-setup')?.classList.add('hidden');
 }catch(e){
 if(created&&!committed)await created.delete().catch(()=>{});
 await portalAuth.signOut().catch(()=>{});
 showLoginMessage(committed?hrText('تم تسجيل طلب التفعيل ولكن تعذر إنشاء الصلاحيات. تواصل مع الإدارة.','Activation claim saved but account permissions could not be created. Contact administration.'):hrText('تعذر التفعيل. راجع كود التفعيل أو تواصل مع الإدارة.','Activation failed. Check your code or contact administration.'));
 }finally{lmPortalActivationBusy=false;}
}
async function completeLogin(code, pass, remember, user, initialPage='dashboard') {
    if (!portalIsAdmin()) throw new Error('UNAUTHORIZED_ADMIN');
    currentUserData = { ...(user || {}), code };
    localStorage.removeItem('lacto_saved_pass');
    localStorage.setItem('lacto_saved_code', remember ? code : '');
    sessionStorage.setItem('lacto_active_code', code);
    const passwordInput = document.getElementById('login-password');
    if (passwordInput) passwordInput.value = '';
    const label = document.getElementById('current-user-label');
    if (label) { label.classList.remove('hidden'); label.innerText = currentLang === 'ar' ? 'مسؤول النظام' : 'System Admin'; }
    document.body.classList.add('lm-page-restoring');
    portalInitialized = true;
    showHRPage(initialPage);
    await loadEmployeesFromFirebase();
    lmUpdateHeaderIdentity();
    showHRPage(initialPage);
    document.body.classList.add('portal-signed-in');
    document.body.classList.remove('lm-page-restoring');
    hideLogin();
    document.documentElement.classList.remove('lm-auth-pending');
}
async function handleLogout() {
    lmAttReadCache=null;
    localStorage.removeItem('lacto_saved_pass');
    localStorage.removeItem('lacto_saved_code');
    sessionStorage.removeItem('lacto_active_code');
    sessionStorage.removeItem('lm_active_page');
    document.body.classList.remove('portal-signed-in');
    await portalAuth.signOut();
    window.location.reload();
}

async function lmPublishSecurityDirectory(){
 if(!portalIsAdmin())return;
 const directory={};
 for(const emp of lm27ActiveEmployees()){
 const code=String(getEmployeeCode(emp)||'').trim();
 if(!/^\d+$/.test(code))continue;
 const photo=String(getField(emp,'photoUrl','photo','الصورة','رابط الصورة')||'');
 directory[code]={code,name:String(getField(emp,'اسم الموظف ','اسم الموظف','name_ar')||code),job:String(getField(emp,'الوظيفة','الوظيفة ')||''),department:String(getField(emp,'الإدارة ','الإدارة')||''),photo:/^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(photo)?photo:''};
 }
 await db.ref('security_directory').set(directory);
}
async function loadEmployeesFromFirebase() {
    const tableBody = document.getElementById('employees-table-body');
    if (tableBody) tableBody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-slate-400">${tr('loading')}</td></tr>`;
    try {
        allEmployees = await readEmployeeSources();
        if(portalIsAdmin()){lmPublishSecurityDirectory().catch(e=>console.warn('Security directory sync failed',e));lmPortalPublishDirectory().catch(e=>console.warn('Portal directory sync failed',e));}
        await lmLoadCustomFieldDefinitions();
        queueMicrotask(lmUpdateHeaderIdentity);
        lmPopulateEmployeeFilters();
        filterEmployees();
        updateDashboardStats();
        if(hrActivePage==='dashboard') renderHRWorkspace();
        if (typeof renderHRWorkspace === 'function') renderHRWorkspace();
        const status = document.getElementById('connection-status');
        if (status) status.textContent = currentLang === 'ar'
            ? `متصل بالبورتال — ${lm27ActiveEmployees().length} موظف على رأس العمل`
            : `Connected to Portal — ${lm27ActiveEmployees().length} active employees`;
    } catch (error) {
        if (tableBody) tableBody.innerHTML = `<tr><td colspan="6" class="p-6 text-center text-red-300">${tr('login_error')}</td></tr>`;
        showToast(tr('login_error'), true);
    }
}

// Employee filtering uses the current Firebase employee snapshot; never modifies records.
let lmLastFilteredEmployees=[];
let lmAppliedSearchQuery='';
function lmCommitEmployeeSearch(){lmAppliedSearchQuery=String(document.getElementById('search-input')?.value||'').trim();filterEmployees();}
function lmEmployeeSearchInputChanged(input){if(!String(input?.value||'').trim()){lmAppliedSearchQuery='';filterEmployees();}}

const lmFilterSpecs=[
 ['dept',e=>getEmployeeDept(e),'الإدارة','Department'],
 ['job',e=>getEmployeeJob(e),'الوظيفة','Job title'],
 ['qual',e=>currentLang==='ar'?getField(e,'المؤهل','المؤهل ','qualification'):getField(e,'qualification','المؤهل','المؤهل '),'المؤهل','Qualification'],
 ['gender',e=>currentLang==='ar'?getField(e,'النوع','الجنس','gender','Gender'):getField(e,'gender','Gender','النوع','الجنس'),'النوع','Gender'],
 ['gov',e=>currentLang==='ar'?getField(e,'المحافظة ','المحافظة','محافظة','governorate','governorate '):getField(e,'governorate','governorate ','المحافظة ','المحافظة','محافظة'),'المحافظة','Governorate'],
 ['marital',e=>currentLang==='ar'?getField(e,'الحالة الإجتماعية ','الحالة الإجتماعية','الحالة الاجتماعية ','الحالة الاجتماعية','marital status ','marital status','maritalStatus'):getField(e,'marital status ','marital status','maritalStatus','الحالة الإجتماعية ','الحالة الإجتماعية','الحالة الاجتماعية ','الحالة الاجتماعية'),'الحالة الاجتماعية','Marital status']
];
function lmFilterValue(e,fn){const v=fn(e);return String(v??'').trim().replace(/\s+/g,' ');}
function lmPopulateEmployeeFilters(){
 for(const [id,fn,ar,en] of lmFilterSpecs){
  const select=document.getElementById('lm-filter-'+id);if(!select)continue;
  const prior=[...select.selectedOptions].map(o=>o.value);
  // Jobs reflect the chosen departments; other choices remain available.
  const departments=[...document.getElementById('lm-filter-dept')?.selectedOptions||[]].map(o=>o.value);
  const source=id==='job'&&departments.length?allEmployees.filter(e=>departments.includes(lmFilterValue(e,lmFilterSpecs[0][1]))):allEmployees;
  const values=[...new Set(source.map(e=>lmFilterValue(e,fn)).filter(v=>v&&v!=='--'))].sort((a,b)=>a.localeCompare(b,currentLang==='ar'?'ar':'en',{numeric:true}));
  select.replaceChildren();
  for(const value of values){const o=document.createElement('option');o.value=value;o.textContent=value;o.selected=prior.includes(value);select.append(o)}
 }
 document.querySelectorAll('#lm-employee-filters [data-ar][data-en]').forEach(el=>el.textContent=el.dataset[currentLang]);
}
function lmHireISO(emp){const raw=getHireDate(emp);if(/^\d{4}-\d{2}-\d{2}$/.test(String(raw)))return raw;const m=String(raw).match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:''}
let lm23ShowArchive=false;
function lm23ArchiveToggle(){
 lm23ShowArchive=!lm23ShowArchive;filterEmployees();
}
function lmFilteredEmployeeRows(records){
 const query=String(lmAppliedSearchQuery||'').trim().toLocaleLowerCase();
 // A selected job matches ANY selected job; other filter dimensions combine with AND.
 const selected=lmFilterSpecs.map(([id,fn])=>({values:[...document.getElementById('lm-filter-'+id)?.selectedOptions||[]].map(o=>o.value),fn}));
 const from=document.getElementById('lm-filter-hire-from')?.value||'',to=document.getElementById('lm-filter-hire-to')?.value||'';
 return records.filter(emp=>{
  if(lm23IsArchived(emp)!==lm23ShowArchive)return false;
  if(query){if(/^\d+$/.test(query)){if(String(getEmployeeCode(emp)).trim()!==query)return false;}else{const text=[getEmployeeName(emp),getField(emp,'اسم الموظف ','اسم الموظف'),getField(emp,'emp_name _en','employee_name_en')].join(' ').toLocaleLowerCase();if(!text.includes(query))return false;}}
  if(selected.some(s=>s.values.length && !s.values.includes(lmFilterValue(emp,s.fn))))return false;
  if(from||to){const hire=lmHireISO(emp);if(!hire||(from&&hire<from)||(to&&hire>to))return false;}
  return true;
 });
}
function filterEmployees(){
 const counter=document.getElementById('lm-filter-count');
 if(counter&&!document.getElementById('lm23-archive-toggle')){
  const b=document.createElement('button');b.id='lm23-archive-toggle';b.type='button';b.className='portal-ghost-btn';b.style.cssText='margin-inline-start:12px;padding:7px 12px;border-radius:9px';
  b.onclick=lm23ArchiveToggle;counter.insertAdjacentElement('afterend',b);
 }
 const archiveButton=document.getElementById('lm23-archive-toggle');
 if(archiveButton)archiveButton.textContent=lm23ShowArchive?(currentLang==='ar'?'عرض العاملين':'Show active employees'):(currentLang==='ar'?'أرشيف المنتهية خدمتهم':'Ended-service archive');
 lmLastFilteredEmployees=lmFilteredEmployeeRows(allEmployees);
 renderTable(lmLastFilteredEmployees);
 const count=document.getElementById('lm-filter-count');if(count)count.textContent=currentLang==='ar'?`${lmLastFilteredEmployees.length} موظف`:`${lmLastFilteredEmployees.length} employees`;
}
function lmClearEmployeeFilters(){const q=document.getElementById('search-input');if(q)q.value='';lmAppliedSearchQuery='';document.querySelectorAll('#lm-employee-filters select,#lm-employee-filters input').forEach(el=>{if(el.multiple)[...el.options].forEach(o=>o.selected=false);else el.value='';});lmPopulateEmployeeFilters();filterEmployees()}
// Full employee export: union of actual database columns, not just visible table columns.
// Never export credentials, auth tokens, internal metadata, or unbounded image payloads.
function lmExportSafeField(key){
 const k=String(key).trim().toLowerCase().replace(/[\s_-]+/g,'');
 return !String(key).startsWith('_') && !/(password|passwd|pwd|passhash|passwordhash|authtoken|refreshtoken|accesstoken|idtoken|secret|apikey|privatekey|credential|sessiontoken|كلمةالمرور|كلمهالمرور|الرقمالسري)/i.test(k)
  && !/(selfiedata|photo(base64|data)|imagedata|faceembedding|biometrictemplate)/i.test(k);
}
function lmExportCell(value){
 if(value===null||value===undefined)return '';
 const str=typeof value==='object'?JSON.stringify(value):String(value);
 // Prevent Excel interpreting untrusted cell text as a formula.
 return /^[\s\u0000-\u001f]*[=+@-]/.test(str)?"'"+str:str;
}
function lmExportFilteredEmployees(){
 // Re-evaluate active filters immediately before export to avoid stale/all-company snapshots.
 filterEmployees();
 const employees=lmLastFilteredEmployees;
 if(!employees.length){showToast(currentLang==='ar'?'لا توجد نتائج للتصدير':'No matching employees to export',true);return;}
 const keys=[...new Set(employees.flatMap(e=>Object.keys(e||{}).filter(lmExportSafeField)))];
 keys.sort((a,b)=>a.localeCompare(b,currentLang==='ar'?'ar':'en',{numeric:true}));
 const codeKey='Employee Code';
 const rows=[[codeKey,...keys],...employees.map(e=>[getEmployeeCode(e),...keys.map(k=>lmExportCell(e[k]))])];
 const csv='\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='LactoMisr_Employees_FullData_'+new Date().toISOString().slice(0,10)+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}

/* Employee reports: preview-only, fresh scoped employee data, no Firebase writes. */
function lmPrintView(access,module){return access?.role==='admin'||lmPortalHasPermission(access,module,'view');}
async function lmPrintAccess(){
 const a=await lmPortalRequirePermission('employees','view');
 if(portalIsAdmin())return {...a,role:'admin',scope:'all'};
 const access=(await db.ref('portal_access/'+a.uid).once('value')).val();
 if(portalAuth.currentUser?.uid!==a.uid||!lmPortalHasPermission(access,'employees','view'))throw Error('ACCESS_DENIED');
 const scope=await lmPortalReadScope(a);if(!scope)throw Error('SCOPE_NOT_ENABLED');
 return {...access,uid:a.uid,scope};
}
function lmPrintSameAccess(before,after){return before?.uid===after?.uid&&String(before.code)===String(after.code)&&JSON.stringify(before.scope)===JSON.stringify(after.scope)&&JSON.stringify(before.permissions||{})===JSON.stringify(after.permissions||{})&&before.role===after.role;}
function lmPrintFieldAllowed(key,access){
 const k=String(key).trim().toLowerCase().replace(/[\s_-]+/g,'');
 if(!lmExportSafeField(key)||/^(code|employeecode|empcode|id|الكود|authuid|uid|activation.*|firebase.*|photo.*|image.*|picture.*|الصورة|رابطالصورة|biometric.*|pass)$/.test(k))return false;
 if((lmIsSalaryKey(key)||/^(insurancewage|insuredwage|gross|net|overtime|bonus|allowance|tax|deductions)$/.test(k))&&!lmPrintView(access,'payroll'))return false;
 if(/(?:رصيدالاجاز|رصيدالإجاز|annualleavebalance|leavebalance)/i.test(k)&&!lmPrintView(access,'leave'))return false;
 if(/(?:سلف|loan|advance)/i.test(k)&&!lmPrintView(access,'service-center')&&!lmPrintView(access,'payroll'))return false;
 return true;
}
function lmPrintScalar(v){
 if(v===null||v===undefined||typeof v==='object'||String(v).trim()===''||/^data:(?:image|application|audio|video)\//i.test(String(v)))return '—';
 return String(v);
}
// Report-only formatting: preserve the original monetary precision in Firebase and CSV.
function lmPrintMoney(v){
 const raw=lmPrintScalar(v),n=raw.replace(/[\s,،٬]/g,'').replace(/٫/g,'.').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
 return /^[+-]?\d+(?:\.\d+)?$/.test(n)&&Number.isFinite(Number(n))?Number(n).toLocaleString('en-US',{useGrouping:false,minimumFractionDigits:2,maximumFractionDigits:2}):raw;
}
function lmPrintMoneyKey(key){
 return lmIsSalaryKey(key)||/^(gross|net|overtime|bonus|allowance|tax|deductions?|insurancewage|insuredwage|insurancecontributionwage|insuranceemployee|employerinsurance|transport|glasses|meal|earning|earnings|loan|installment|remainingamount|amount|penalty|medical|absence|lateness|martyrs|other)$/i.test(String(key).replace(/[\s_-]/g,''))||/(حافز|بدل|استحقاقات|استقطاعات|مبلغ|قسط|صافي|الصافى|ضريبة)/.test(key);
}
function lmPrintKeyId(k){return lmNormalizeFieldKey(k).replace(/[\s_-]+/g,'');}
function lmPrintLabel(k){return fahdProfileKeyLabel(k).replace(/\s*\((?:AR|EN)\)\s*$/i,'').trim();}
function lmPrintPairs(){
 // Explicit Arabic/English Firebase schema pairs. Shared numerical/date/identifier data
 // may use either alias; descriptive text must come from the chosen language.
 return [
 ['name','اسم الموظف','Employee name',['اسم الموظف','name_ar'],['emp_name _en','employee_name_en','name_en']],
 ['dept','الإدارة','Department',['الإدارة'],['department','dept']],
 ['job','الوظيفة','Job title',['الوظيفة'],['job title','jobTitle']],
 ['hire','تاريخ التعيين','Hire date',['تاريخ التعيين'],['date_of_hiring','hireDate'],'shared'],
 ['manager','المدير المباشر','Direct manager',['المدير المباشر'],['direct manager','directManager']],
 ['qualification','المؤهل','Qualification',['المؤهل'],['qualification']],
 ['qualification-authority','جهة المؤهل','Qualification authority',['جهة المؤهل'],['qulification issuing authority','qualification issuing authority','qualAuth']],
 ['qualification-date','تاريخ الحصول على المؤهل','Qualification date',['تاريخ الحصول على المؤهل'],['qualification date'],'shared'],
 ['dob','تاريخ الميلاد','Date of birth',['تاريخ الميلاد'],['dob','date of birth'],'shared'],
 ['age','السن حتى تاريخه','Age',['السن حتى تاريخه'],['age to date','age'],'age'],
 ['gender','النوع','Gender',['النوع','الجنس'],['gender']],
 ['marital','الحالة الاجتماعية','Marital status',['الحالة الإجتماعية','الحالة الاجتماعية'],['marital status','maritalStatus']],
 ['insurance-status','الحالة التأمينية','Insurance status',['الحالة التأمينية'],['insurance status','insuranceStatus']],
 ['insurance-number','الرقم التأميني','Insurance number',['الرقم التأمينى','الرقم التأميني'],['insurance number'],'shared'],
 ['national-id','الرقم القومي','National ID',['الرقم القومى','الرقم القومي'],['n_id','national_id','national id'],'shared'],
 ['service-years','سنوات الخدمة','Years of service',['سنوات الخدمة'],['years of service'],'shared'],
 ['gross','الأجر الشامل','Comprehensive salary',['الأجر الشامل','الاجر الشامل','الشامل','المرتب الشامل','الراتب الشامل'],['comprehensiveSalary','gross salary','grossSalary','total salary'],'money'],
 ['insured','أجر الاشتراك التأميني','Insurance contribution wage',['أجر الاشتراك التأميني','اجر الاشتراك التأميني','أجر الاشتراك'],['insuranceContributionWage','insuranceWage','insuredWage'],'money'],
 ['leave-balance','رصيد الإجازات','Annual leave balance',['رصيد الاجازات','رصيد الإجازات'],['annual leave balance','leaveBalance'],'shared'],
 ['address','العنوان','Address',['العنوان'],['address']],
 ['governorate','المحافظة','Governorate',['المحافظة','محافظة'],['governorate']],
 ['birthplace','مكان الميلاد','Birthplace',['مكان الميلاد'],['pob','birthplace']],
 ['phone','الهاتف','Phone',['الهاتف','رقم الهاتف'],['phone','mobile'],'shared'],
 ['email','البريد الإلكتروني','Email',['البريد الإلكتروني','البريد الالكتروني'],['email'],'shared'],
 ['emergency-phone','رقم الطوارئ','Emergency contact',['رقم الطوارئ'],['emergency_contact'],'shared']
 ];
}
function lmPrintReadAliases(emp,aliases){
 for(const alias of aliases){const matches=Object.keys(emp||{}).filter(k=>lmPrintKeyId(k)===lmPrintKeyId(alias));
  for(const k of matches){const v=emp[k];if(lmPrintScalar(v)!=='—')return v;}
 }
 return null;
}
function lmPrintPairColumn(pair,access,lang=currentLang,prefix='field:'){
 const [id,ar,en,arKeys,enKeys,kind]=pair,keys=lang==='ar'?arKeys:enKeys,other=lang==='ar'?enKeys:arKeys;
 if(![...keys,...other].every(k=>lmPrintFieldAllowed(k,access)))return null;
 if(kind==='money'&&!lmPrintView(access,'payroll'))return null;
 if(id==='leave-balance'&&!lmPrintView(access,'leave'))return null;
 return {id:prefix+id,label:lang==='ar'?ar:en,read:e=>{
  if(kind==='age')return fahdAge(fahdEmployeeBirth(e))||'—';
  let v=lmPrintReadAliases(e,keys);
  if(v==null&&['money','shared'].includes(kind))v=lmPrintReadAliases(e,other);
  return kind==='money'?lmPrintMoney(v):lmPrintScalar(v);
 }};
}
function lmPrintFinancialFields(records,access,lang=currentLang){
 if(!lmPrintView(access,'payroll'))return [];
 const fields=new Map();for(const e of records)for(const [k,v] of Object.entries(e.financial||{}))if((v==null||typeof v!=='object')&&lmPrintFieldAllowed(k,access))fields.set(lmPrintKeyId(k),k);
 const pairs=[...lmPrintPairs().filter(p=>p[5]==='money'),...[
 ['gross-total','إجمالي الأجر','Gross',['الشامل','الإجمالي'],['gross'],'money'],
 ['net','الصافي','Net',['الصافي','الصافى'],['net'],'money'],
 ['overtime','الإضافي','Overtime',['الإضافي','الاضافي'],['overtime'],'money'],
 ['bonus','الحافز','Bonus',['الحافز','حافز'],['bonus'],'money'],
 ['transport','بدل الانتقال','Transport allowance',['بدل الانتقال','انتقال'],['transport'],'money'],
 ['phone-allowance','بدل الاتصال','Phone allowance',['بدل الاتصال'],['phone'],'money'],
 ['meal','الوجبة','Meal',['الوجبة'],['meal'],'money'],
 ['deductions','الاستقطاعات','Deductions',['الاستقطاعات','استقطاعات'],['deductions'],'money'],
 ['tax','الضريبة','Tax',['الضريبة'],['tax'],'money'],
 ['loan','قسط السلفة','Loan deduction',['قسط السلفة'],['loan','installment'],'money'],
 ['penalty','الجزاء','Penalty',['الجزاء'],['penalty'],'money'],
 ['allowance','البدل','Allowance',['البدل'],['allowance'],'money']
 ]],used=new Set(),cols=[];
 for(const pair of pairs){
  const aliases=[...pair[3],...pair[4]].map(lmPrintKeyId);
  if(!aliases.some(k=>fields.has(k)&&!used.has(k)))continue;
  const col=lmPrintPairColumn(pair,access,lang,'financial:');if(!col)continue;
  aliases.forEach(k=>used.add(k));const read=col.read;col.read=e=>read(e.financial||{});cols.push(col);
 }
 for(const [norm,key] of fields)if(!used.has(norm)&&fahdProfileLanguage(key)===lang)cols.push({id:'financial:raw:'+norm,label:lmPrintLabel(key),read:e=>{const v=lmPrintReadAliases(e.financial||{},[key]);return lmPrintMoneyKey(key)?lmPrintMoney(v):lmPrintScalar(v);}});
 return cols;
}
function lmPrintColumns(records,access,lang=currentLang){
 const t=(a,b)=>lang==='ar'?a:b,cols=[
  {id:'code',label:t('الكود','Code'),read:e=>getEmployeeCode(e)},
  {id:'name',label:t('اسم الموظف','Employee name'),read:e=>getEmployeeName(e)},
  {id:'dept',label:t('الإدارة','Department'),read:e=>getEmployeeDept(e)},
  {id:'job',label:t('الوظيفة','Job title'),read:e=>getEmployeeJob(e)},
  {id:'hire',label:t('تاريخ التعيين','Hire date'),read:e=>{const ar=['تاريخ التعيين'],en=['date_of_hiring','hireDate'],v=lmPrintReadAliases(e,lang==='ar'?[...ar,...en]:[...en,...ar]);return typeof v==='number'?excelDateToJSDate(v):lmPrintScalar(v);}},
  {id:'status',label:t('الحالة الوظيفية','Employment status'),read:e=>lm23IsArchived(e)?t('منتهي الخدمة','Service ended'):t('على رأس العمل','Active')},
  {id:'renew-start',label:t('بداية آخر تجديد','Last renewal start'),read:e=>lmPrintScalar(lm22Lifecycle(e).renewalStart)},
  {id:'renew-end',label:t('نهاية آخر تجديد','Last renewal end'),read:e=>lmPrintScalar(lm22Lifecycle(e).renewalEnd)},
  {id:'service-end',label:t('تاريخ انتهاء الخدمة','Service end date'),read:e=>lm23IsArchived(e)?lmPrintScalar(lm22Lifecycle(e).endDate):'—'},
  {id:'end-reason',label:t('سبب انتهاء الخدمة','Service end reason'),read:e=>lm23IsArchived(e)?LM23_REASONS[lm22Lifecycle(e).reason]?.[lang==='ar'?0:1]||'—':'—'}
 ];
 const keys=new Map(),custom=new Map(),used=new Set();
 for(const e of records){
  for(const [k,v] of Object.entries(e||{}))if((v==null||typeof v!=='object')&&lmPrintFieldAllowed(k,access)&&!keys.has(lmPrintKeyId(k)))keys.set(lmPrintKeyId(k),k);
  for(const [k,v] of Object.entries(e.hr_custom_fields||{}))if(/^cf_[a-z0-9_]{1,50}$/.test(k)&&v&&typeof v==='object'&&lmPrintFieldAllowed(k,access))custom.set(k,k);
 }
 for(const pair of lmPrintPairs()){
  const aliases=[...pair[3],...pair[4]].map(lmPrintKeyId);aliases.forEach(k=>used.add(k));
  if(['name','dept','job','hire'].includes(pair[0])||!aliases.some(k=>keys.has(k)))continue;
  const col=lmPrintPairColumn(pair,access,lang);if(col)cols.push(col);
 }
 for(const [norm,key] of [...keys.entries()].sort(([,a],[,b])=>a.localeCompare(b,lang,{numeric:true}))){
  if(used.has(norm)||fahdProfileLanguage(key)!==lang)continue;
  cols.push({id:'raw:'+norm,label:lmPrintLabel(key),read:e=>{const v=lmPrintReadAliases(e,[key]);return lmPrintMoneyKey(key)?lmPrintMoney(v):lmPrintScalar(v);}});
 }
 for(const key of custom.keys()){
  const def=lmCustomFieldDefinitions?.[key]||{},label=lang==='ar'?def.labelAr:def.labelEn;
  if(!label||![def.labelAr,def.labelEn].filter(Boolean).every(k=>lmPrintFieldAllowed(k,access)))continue;
  cols.push({id:'custom:'+key,label:lmPrintLabel(label),read:e=>{const v=e.hr_custom_fields?.[key]?.[lang==='ar'?'valueAr':'valueEn'];return lmPrintMoneyKey(label)?lmPrintMoney(v):lmPrintScalar(v);}});
 }
 for(const col of lmPrintFinancialFields(records,access,lang))cols.push({...col,label:t('مالي: ','Financial: ')+col.label});
 return cols;
}
function lmPrintColumnGroups(cols,max=8){
 if(cols.length<=max)return [cols];
 const anchors=cols.filter(c=>['code','name'].includes(c.id)),rest=cols.filter(c=>!anchors.includes(c)),groups=[];
 for(let i=0;i<rest.length;i+=max-anchors.length)groups.push([...anchors,...rest.slice(i,i+max-anchors.length)]);
 return groups;
}
function lmPrintActor(access,now=new Date(),lang=currentLang){
 const code=String(access.code||currentUserData?.code||''),name=document.getElementById('lm-header-name')?.textContent?.trim()||hrText('مستخدم البورتال','Portal user');
 const locale=lang==='ar'?'ar-EG':'en-GB',opts={timeZone:'Africa/Cairo'};
 return {name,code,date:new Intl.DateTimeFormat(locale,{...opts,day:'2-digit',month:'2-digit',year:'numeric'}).format(now),time:new Intl.DateTimeFormat(locale,{...opts,hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(now)};
}
function lmPrintMarkup(title,parts,actor,logo,landscape=false){
 const t=hrText,esc=v=>escapeHtml(lmPrintScalar(v));
 const header=(cols,subtitle)=>'<tr><td colspan="'+cols+'" class="company"><div class="company-head"><img class="logo" src="'+escapeHtml(logo)+'" alt="Lacto Misr"><div><strong>'+esc(t('شركة لاكتو مصر لإنتاج الألبان وأغذية الأطفال (ش.م.م.)','Lacto Misr for Milk and Baby Food Production'))+'</strong><p>'+esc(t('المنطقة الصناعية 6أ، قطعة رقم 131، العاشر من رمضان','Industrial Zone 6A, Plot 131, 10th of Ramadan City'))+'</p><p>'+esc(t('إدارة الموارد البشرية','Human Resources Department'))+'</p></div></div><h1>'+esc(title)+'</h1>'+(subtitle?'<p class="subtitle">'+esc(subtitle)+'</p>':'')+'</td></tr>';
 const footer=cols=>'<tfoot><tr><td colspan="'+cols+'" class="footer"><div><span>'+esc(t('اسم المستخدم','Printed by'))+': '+esc(actor.name)+(actor.code?' (#'+esc(actor.code)+')':'')+'</span><span data-lm-print-clock>'+esc(t('تاريخ الطباعة','Print date'))+': '+esc(actor.date)+' | '+esc(t('الوقت','Time'))+': '+esc(actor.time)+'</span></div></td></tr></tfoot>';
 const sheets=parts.map(part=>{
  const n=part.headers?.length||2,heads=part.headers?'<tr>'+part.headers.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr>':'';
  const rows=part.rows.map(row=>row.section?'<tr class="section"><th colspan="'+n+'">'+esc(row.section)+'</th></tr>':'<tr>'+row.map((v,i)=>part.status&&i===0?'<th scope="row">'+esc(v)+'</th>':'<td>'+esc(v)+'</td>').join('')+'</tr>').join('');
  return '<table class="sheet '+(part.status?'status':'listing')+'">'+(part.status?'<colgroup><col style="width:37%"><col style="width:63%"></colgroup>':'')+'<thead>'+header(n,part.subtitle)+heads+'</thead><tbody>'+rows+'</tbody>'+footer(n)+'</table>';
 }).join('');
 return '<!doctype html><html lang="'+(currentLang==='ar'?'ar':'en')+'" dir="'+(currentLang==='ar'?'rtl':'ltr')+'"><head><meta charset="utf-8"><title>'+esc(title)+'</title><style>@page{size:A4 '+(landscape?'landscape':'portrait')+';margin:13mm 12mm}*{box-sizing:border-box}body{font:11pt Arial,sans-serif;color:#162333;background:#edf2f7;margin:20px}nav{display:flex;justify-content:center;margin:0 0 16px}button{border:0;border-radius:8px;background:#176f9e;color:white;padding:10px 24px;font:700 13pt Arial;cursor:pointer}.sheet{border-collapse:collapse;width:100%;table-layout:fixed;background:white;margin:0 auto 18px;max-width:'+(landscape?'273mm':'186mm')+'}.sheet td,.sheet th{border:1px solid #bfcbd4;padding:6px 8px;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere;text-align:start}.sheet thead th,.section th{background:#e8f1f7;color:#12394f}.status tbody th{width:37%;background:#f0f4f7}.company{border:0!important;border-bottom:2px solid #176f9e!important;padding:10px 4px!important}.company-head{display:flex;align-items:center;justify-content:flex-start;gap:16px;text-align:start}.company-head>div{flex:1;min-width:0;text-align:start;overflow-wrap:anywhere}.company-head strong{font-size:14pt}.company-head p,.subtitle{margin:4px 0;font-size:10pt}.logo{width:64px;height:64px;object-fit:contain;flex-shrink:0}h1{font-size:17pt;text-align:center;margin:14px 0 4px}.subtitle{text-align:center;color:#40546a}.footer{border:0!important;border-top:2px solid #176f9e!important;font-size:9pt;color:#3b4d5b;padding:10px 4px!important}.footer div{display:flex;justify-content:space-between;gap:10px}thead{display:table-header-group}tfoot{display:table-footer-group}tr{break-inside:avoid;page-break-inside:avoid}.listing td,.listing th{font-size:10pt}.section th{font-size:12pt;padding:8px}@media print{body{background:white;margin:0}nav{display:none}.sheet{max-width:none;margin:0;break-after:page;page-break-after:always}.sheet:last-child{break-after:auto;page-break-after:auto}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><nav><button id="lm-report-print" type="button">'+esc(t('طباعة / حفظ PDF','Print / Save PDF'))+'</button></nav>'+sheets+'</body></html>';
}
function lmPrintOpen(){
 const w=window.open('','_blank','width=1100,height=850');if(!w){void lmDialog(hrText('اسمح بالنوافذ المنبثقة للمعاينة والطباعة','Allow popups for print preview'));return null;}
 w.opener=null;w.document.title=hrText('معاينة التقرير','Report preview');w.document.body.textContent=hrText('جاري تجهيز التقرير من البيانات المحفوظة...','Preparing report from saved data...');return w;
}
function lmPrintShow(w,title,parts,access,landscape=false){
 if(w.closed)return false;
 const logo=new URL('logo.png',document.baseURI).href;
 w.document.open();w.document.write(lmPrintMarkup(title,parts,lmPrintActor(access),logo,landscape));w.document.close();
 const lang=currentLang,t=(a,b)=>lang==='ar'?a:b;const updateClock=()=>{const stamp=lmPrintActor(access,new Date(),lang);for(const el of w.document.querySelectorAll('[data-lm-print-clock]'))el.textContent=t('تاريخ الطباعة','Print date')+': '+stamp.date+' | '+t('الوقت','Time')+': '+stamp.time;};
 w.addEventListener('beforeprint',updateClock);
 const button=w.document.getElementById('lm-report-print');if(button)button.onclick=async()=>{await Promise.all(Array.from(w.document.images).map(img=>typeof img.decode==='function'?img.decode().catch(()=>{}):Promise.resolve()));updateClock();w.focus();w.print();};return true;
}
function lmPrintError(w,error){if(!w||w.closed)return;w.document.body.replaceChildren();w.document.body.textContent=hrText('تعذر تجهيز التقرير: ','Unable to prepare report: ')+(error?.message||error);}
function lmPrintStatusOptions(emp,access,lang=currentLang){
 const t=(a,b)=>lang==='ar'?a:b,fields=lmPrintColumns([emp],access,lang);
 if(emp.hr_five_percent&&typeof emp.hr_five_percent==='object'){
  fields.push({id:'five-percent',label:t('ضمن نسبة 5%','5% category'),read:e=>e.hr_five_percent?.enabled===true?t('نعم','Yes'):t('لا','No')});
  if(emp.hr_five_percent.enabled===true)fields.push({id:'five-status',label:t('حالة العمل','Work status'),read:e=>e.hr_five_percent?.workStatus==='outside'?t('خارج قوة العمل','Outside workforce'):e.hr_five_percent?.workStatus==='working'?t('يعمل','Working'):'—'});
 }
 if(emp.hr_extra_insurance?.enabled===true)fields.push({id:'insurance-years',label:t('المدة التأمينية الإضافية (سنة)','Additional insured service (years)'),read:e=>lmPrintScalar(e.hr_extra_insurance?.years)},{id:'insurance-submitted',label:t('تاريخ تقديم المدة التأمينية','Submitted date'),read:e=>lmPrintScalar(e.hr_extra_insurance?.submittedAt)});
 const labels={financial:t('المالية','Financial'),attendance:t('الحضور والانصراف','Attendance'),leaves:t('الإجازات','Leaves'),performance:t('تقييم الأداء','Performance'),disciplinary:t('الجزاءات','Disciplinary'),loans:t('السلف المالية','Financial advances')};
 for(const [key,module] of Object.entries(LM_PROFILE_SECTIONS))if(lmPrintView(access,module))fields.push({id:'section:'+key,label:labels[key]+' — '+t('ملخص السجل','Record summary'),section:key});
 return fields;
}
async function lmPrintStatusRows(emp,access,selectedIds,lang=currentLang){
 const t=(a,b)=>lang==='ar'?a:b,options=lmPrintStatusOptions(emp,access,lang),ids=selectedIds||options.map(o=>o.id);
 const chosen=ids.map(id=>options.find(o=>o.id===id));if(chosen.some(o=>!o))throw Error(t('تغيرت الحقول المتاحة؛ أعد اختيار التقرير','Available fields changed; reopen the report'));
 const rows=[],fields=chosen.filter(o=>!o.section),sections=chosen.filter(o=>o.section);
 if(fields.length){rows.push({section:t('البيانات المسجلة في الملف الوظيفي','Recorded personnel data')});for(const col of fields)rows.push([col.label,col.read(emp)]);}
 const code=String(getEmployeeCode(emp)),read=async path=>(await db.ref(path).once('value')).val();
 const summary=await Promise.allSettled(sections.map(async opt=>lmProfileModel(opt.section,emp,await lmProfileRead(opt.section,code,read,opt.section==='financial'&&lmPrintView(access,'payroll-cycle')))));
 for(let i=0;i<sections.length;i++){
  const {section:key,label}=sections[i],result=summary[i];rows.push({section:label});
  if(result.status!=='fulfilled'){rows.push([t('حالة القراءة','Read status'),t('تعذر تحميل نتائج هذا القسم','Section results could not be loaded')]);continue;}
  const m=result.value;
  // The profile's nested financial cards use whole-unit UI formatting; print from raw
  // bilingual financial fields instead, while keeping the published cycle model intact.
  for(const [label,v] of m.cards){if(key==='financial'&&/^(الملف: |Profile: )/.test(label))continue;rows.push([label,lmPrintScalar(v)]);}
  if(key==='financial')for(const col of lmPrintFinancialFields([emp],access,lang))rows.push([col.label,col.read(emp)]);
  rows.push([t('عدد السجلات المتاحة','Available records'),m.rows.length]);
  if(m.rows.length){const latest=m.rows[0];rows.push({section:t('آخر سجل متاح','Latest available record')});m.headers.forEach((h,j)=>rows.push([h,lmPrintScalar(latest.cells[j])]));}
  if(m.note)rows.push([t('ملاحظة المصدر','Source note'),m.note]);
 }
 return rows;
}
function lmPrintPicker(title,note,options,defaults,onConfirm){
 const selected=new Set(defaults);
 lm24Modal(title,(card,close)=>{
  card.style.width='min(900px,95vw)';card.style.maxHeight='85vh';card.style.overflowY='auto';
  card.append(lm24El('p','lm24-note',note));
  const search=lm24El('input','hr-feature-input w-full');search.type='search';search.placeholder=hrText('بحث عن حقل','Search fields');card.append(search);
  const bar=lm24El('div','flex flex-wrap items-center gap-3 my-3'),all=lm24El('button','portal-ghost-btn px-3 py-2',hrText('تحديد الكل','Select all')),none=lm24El('button','portal-ghost-btn px-3 py-2',hrText('إلغاء التحديد','Clear selection')),count=lm24El('span','text-sky-200 text-sm'),grid=lm24El('div','grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2');
  all.type=none.type='button';bar.append(all,none,count);card.append(bar,grid);
  const sync=()=>{count.textContent=hrText('الحقول المختارة: ','Selected fields: ')+selected.size;};
  const draw=()=>{grid.replaceChildren();const q=search.value.trim().toLowerCase();for(const opt of options.filter(o=>!q||o.label.toLowerCase().includes(q))){const label=lm24El('label','flex gap-2 items-center p-2 rounded-lg bg-slate-800/60'),cb=lm24El('input');cb.type='checkbox';cb.checked=selected.has(opt.id);cb.onchange=()=>{if(cb.checked)selected.add(opt.id);else selected.delete(opt.id);sync();};label.append(cb,lm24El('span','text-sm',opt.label));grid.append(label);}sync();};
  search.oninput=draw;all.onclick=()=>{options.forEach(o=>selected.add(o.id));draw();};none.onclick=()=>{selected.clear();draw();};draw();
  lm24Actions(card,close,async save=>{
   if(save.disabled)return;
   if(!selected.size){await lmDialog(hrText('اختر حقلًا واحدًا على الأقل','Select at least one field'));return;}
   const ids=options.filter(o=>selected.has(o.id)).map(o=>o.id);
   await onConfirm(ids,save,close);
  },hrText('معاينة للطباعة','Print preview'));
 });
}
function lmPrintEmployeeStatus(emp){
 const binding=fahdEditing;if(!fahdCurrentBinding(binding)||String(getEmployeeCode(emp))!==String(binding.code))return;
 const code=String(binding.code),uid=portalAuth.currentUser?.uid,lang=currentLang;if(!/^\d+$/.test(code))return;
 const access=portalIsAdmin()?{role:'admin'}:lmPortalNavigationAccess;if(!lmPrintView(access,'employees'))return;
 const options=lmPrintStatusOptions(emp,access,lang);
 lmPrintPicker(hrText('طباعة بيان الحالة الوظيفية','Print employment status statement'),hrText('اختر الحقول وملخصات الأقسام المطلوبة لهذا الموظف.','Select fields and section summaries for this employee.'),options,options.map(o=>o.id),async(ids,save,close)=>{
  if(!fahdCurrentBinding(binding)||portalAuth.currentUser?.uid!==uid||currentLang!==lang){await lmDialog(hrText('تغير الموظف أو اللغة أو الحساب؛ أعد فتح التقرير','Employee, language or account changed; reopen the report'));return;}
  const w=lmPrintOpen();if(!w)return;save.disabled=true;
  try{
   const before=await lmPrintAccess(),path=PORTAL_EMPLOYEE_COLLECTION+'/'+code;
   const raw=(await db.ref(path).once('value')).val();
   if(!raw||String(getEmployeeCode(raw))!==code)throw Error('EMPLOYEE_RECORD_MISMATCH');
   if(currentLang!==lang)throw Error('LANGUAGE_CHANGED');
   const fresh=portalSafeRecord(raw,code,path),rows=await lmPrintStatusRows(fresh,before,ids,lang),after=await lmPrintAccess();
   if(!fahdCurrentBinding(binding)||!lmPrintSameAccess(before,after)||currentLang!==lang||portalAuth.currentUser?.uid!==uid)throw Error('ACCESS_OR_PROFILE_CHANGED');
   lmPrintShow(w,hrText('بيان الحالة الوظيفية','Employment status statement'),[{status:true,subtitle:code+' — '+getEmployeeName(fresh),rows}],after);close();
  }catch(e){lmPrintError(w,e);save.disabled=false;}
 });
}
function lmOpenEmployeeReportPicker(){
 const initial=lmFilteredEmployeeRows(allEmployees);if(!initial.length){void lmDialog(hrText('لا توجد نتائج مطابقة للطباعة','No matching employees to print'));return;}
 const current=portalIsAdmin()?{role:'admin'}:lmPortalNavigationAccess;
 if(!lmPrintView(current,'employees'))return;
 const lang=currentLang,options=lmPrintColumns(initial,current,lang),uid=portalAuth.currentUser?.uid,codes=new Set(initial.map(e=>String(getEmployeeCode(e))));
 lmPrintPicker(hrText('طباعة تقرير الموظفين','Print employee report'),hrText('اختر الأعمدة المراد طباعتها من نتائج الفلتر الحالية. عدد الموظفين: ','Select columns to print from the current filtered results. Employees: ')+initial.length,options,options.slice(0,5).map(c=>c.id),async(ids,save,close)=>{
  if(portalAuth.currentUser?.uid!==uid||currentLang!==lang){await lmDialog(hrText('تغيرت اللغة أو الحساب؛ أعد فتح التقرير','Language or account changed; reopen the report'));return;}
  const w=lmPrintOpen();if(!w)return;save.disabled=true;
  try{
   const before=await lmPrintAccess(),fresh=lmFilteredEmployeeRows(await readEmployeeSources()).filter(e=>codes.has(String(getEmployeeCode(e))));
   if(!fresh.length)throw Error(hrText('لم تعد هناك نتائج متاحة ضمن الفلتر والنطاق الحالي','No available records in the current filter and scope'));
   const latest=lmPrintColumns(fresh,before,lang),cols=ids.map(id=>latest.find(o=>o.id===id));
   if(cols.some(x=>!x))throw Error(hrText('تغير نطاق البيانات أو الحقول المتاحة؛ أعد اختيار التقرير','Available fields or scope changed; reopen the report'));
   const after=await lmPrintAccess();if(!lmPrintSameAccess(before,after)||portalAuth.currentUser?.uid!==uid||currentLang!==lang)throw Error('ACCESS_CHANGED');
   const groups=lmPrintColumnGroups(cols),parts=groups.map((g,i)=>({headers:g.map(c=>c.label),subtitle:hrText('عدد الموظفين: ','Employees: ')+fresh.length+(groups.length>1?' — '+hrText('مجموعة الأعمدة ','Column group ')+(i+1)+' / '+groups.length:''),rows:fresh.map(e=>g.map(c=>c.read(e)))}));
   lmPrintShow(w,hrText('تقرير الموظفين','Employee report'),parts,after,cols.length>4);close();
  }catch(e){lmPrintError(w,e);save.disabled=false;}
 });
}

function renderTable(dataList) {
    const tableBody=document.getElementById('employees-table-body'); if(!tableBody) return;
    tableBody.innerHTML='';
    if(!dataList.length){ tableBody.innerHTML=`<tr><td colspan="6" class="p-6 text-center text-slate-400">${tr('no_results')}</td></tr>`; return; }
    dataList.forEach(emp=>{
        const code=getEmployeeCode(emp)||'--';
        const name=getEmployeeName(emp);
        const dept=getEmployeeDept(emp);
        const job=getEmployeeJob(emp);
        const hire=getHireDate(emp);
        const row=document.createElement('tr'); row.className='hover:bg-slate-800/40 transition text-slate-300';
        row.innerHTML=`<td class="p-3.5 font-mono text-sky-400">${escapeHtml(code)}</td><td class="p-3.5 font-semibold text-white">${escapeHtml(String(name).trim())}</td><td class="p-3.5">${escapeHtml(String(dept).trim())}</td><td class="p-3.5">${escapeHtml(String(job).trim())}</td><td class="p-3.5 font-mono text-xs">${escapeHtml(String(hire))}</td><td class="p-3.5 text-center"><button data-employee-open="${escapeHtml(code)}" type="button" class="px-3.5 py-1.5 bg-sky-600/30 hover:bg-sky-600 text-sky-200 rounded-lg text-xs border border-sky-400/30 transition shadow-lg">${tr('action_btn')}</button></td>`;
        tableBody.appendChild(row);
    });
}

// A profile opens only from a real, bounded View button click (never from a row or whitespace).
document.addEventListener('click',function lmEmployeeOpenClick(event){
 const button=event.target.closest?.('#employees-table-body button[data-employee-open]');
 if(!button || !event.isTrusted || button.disabled)return;
 if(event.detail!==0){const r=button.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)return;}
 event.preventDefault();event.stopPropagation();viewEmployee(button.dataset.employeeOpen);
},true);

function getHireDate(emp) { const v=getField(emp,'تاريخ التعيين ','تاريخ التعيين','hireDate','date_of_hiring '); return typeof v==='number'?excelDateToJSDate(v):v||'--'; }

function escapeHtml(value){return String(value).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
function escapeAttr(value){return String(value).replace(/\\/g,'\\\\').replace(/'/g,"\\'");}

function viewEmployee(code) {
    if(fahdHasUnsavedChanges()&&!window.fahdNavigationApproved){fahdGuardNavigation(()=>viewEmployee(code));return;}

    if (typeof showHRPage === 'function' && hrActivePage !== 'employees') showHRPage('employees');
    const emp=allEmployees.find(e=>String(getEmployeeCode(e))===String(code)); if(!emp){showToast(hrText('تعذر تحديد سجل الموظف','Employee record unavailable'),true);return;}
    activeEmployeeCode=code;
    const listView = document.getElementById('employees-list-view');
    const profileView = document.getElementById('employee-profile-view');
    if (listView) { listView.classList.add('hidden'); listView.style.display='none'; }
    if (profileView) { profileView.classList.remove('hidden'); profileView.style.display='block'; }
    setFieldVal('prof-code',code);
    setFieldVal('prof-name', getEmployeeName(emp));
    setFieldVal('prof-dept', getEmployeeDept(emp));
    setFieldVal('prof-job', getEmployeeJob(emp));
    setFieldVal('prof-manager', currentLang === 'ar' ? (getField(emp, 'المدير المباشر ', 'المدير المباشر', 'directManager') || '--') : (getField(emp, 'direct manager ', 'directManager') || '--'));
    setFieldVal('prof-hire',getHireDate(emp));
    setFieldVal('prof-service',getField(emp,'سنوات الخدمة ','سنوات الخدمة','yearsService','years service'));
    setFieldVal('prof-qual', currentLang === 'ar' ? (getField(emp, 'المؤهل', 'qualification') || '--') : (getField(emp, 'qualification') || '--'));
    setFieldVal('prof-qual-auth', currentLang === 'ar' ? (getField(emp, 'جهة المؤهل ', 'جهة المؤهل', 'qualAuth') || '--') : (getField(emp, 'qulification issuing authority', 'qualAuth', 'issuer') || '--'));
    setFieldVal('prof-dob',excelDateToJSDate(fahdEmployeeBirth(emp)));
    setFieldVal('prof-age',fahdAge(fahdEmployeeBirth(emp))||'—');
    setFieldVal('prof-insurance', currentLang === 'ar' ? (getField(emp, 'الحالة التأمينية ', 'الحالة التأمينية', 'insuranceStatus') || '--') : (getField(emp, 'insurance status ', 'insuranceStatus') || '--'));
    setFieldVal('prof-pob', currentLang === 'ar' ? (getField(emp, 'مكان الميلاد', 'pob') || '--') : (getField(emp, 'pob') || '--'));
    document.getElementById('profile-img').src=getField(emp,'photoUrl','photo','رابط الصورة') || 'default-avatar.png';
    document.getElementById('btn-save')?.classList.add('hidden'); document.getElementById('btn-edit')?.classList.remove('hidden'); document.getElementById('btn-photo')?.classList.add('hidden');
    setFieldsEditable(true);
    renderExtraEmployeeFields();
    fahdRender(emp);
}
function setFieldVal(id,val){const el=document.getElementById(id);if(el)el.value=val??'';}
function enableEditing(){setFieldsEditable(false);document.getElementById('btn-edit')?.classList.add('hidden');document.getElementById('btn-save')?.classList.remove('hidden');document.getElementById('btn-photo')?.classList.remove('hidden');}
function setFieldsEditable(isDisabled){['prof-name','prof-dept','prof-job','prof-manager','prof-hire','prof-service','prof-qual','prof-qual-auth','prof-dob','prof-age','prof-insurance','prof-pob'].forEach(id=>{const el=document.getElementById(id);if(!el)return;el.disabled=isDisabled;el.classList.toggle('bg-slate-900/50',isDisabled);el.classList.toggle('border-slate-700',isDisabled);el.classList.toggle('bg-slate-900/90',!isDisabled);el.classList.toggle('border-sky-500/50',!isDisabled);});}
function backToEmployeesList(){if(fahdHasUnsavedChanges()&&!window.fahdNavigationApproved){fahdGuardNavigation(()=>backToEmployeesList());return;}if (typeof showHRPage === 'function' && hrActivePage !== 'employees') showHRPage('employees');activeEmployeeCode=null;const profile=document.getElementById('employee-profile-view');const list=document.getElementById('employees-list-view');if(profile){profile.classList.add('hidden');profile.style.display='none';}if(list){list.classList.remove('hidden');list.style.display='block';}}

function renderDynamicFields(){
    const container=document.getElementById('dynamic-fields-container'); if(!container)return; container.remove(); return; // Technical fields are intentionally hidden
    const emp=allEmployees.find(e=>String(getEmployeeCode(e))===String(activeEmployeeCode)); if(!emp)return;
    container.innerHTML='';
    Object.keys(emp).sort().forEach(key=>{
        if(['code','_firebasePath','_firebaseKey'].includes(key) || ['الكود'].includes(key)) return;
        const value=emp[key];
        if(value && typeof value==='object') return;
        const card=document.createElement('div'); card.className='dynamic-field-card';
        const inputType=/date|dob|تاريخ/i.test(key)?'date':'text';
        card.innerHTML=`<div class="flex items-center justify-between gap-2 mb-1"><label class="text-xs text-slate-400">${escapeHtml(displayKey(key))}</label><span class="firebase-key-badge">${escapeHtml(key)}</span></div><input data-firebase-key="${escapeAttr(key)}" type="${inputType}" value="${escapeHtml(value??'')}" ${key==='password'?'autocomplete="new-password"':''} class="w-full px-3 py-2 bg-slate-900/50 border border-slate-700 rounded-xl text-slate-200 text-sm" disabled>`;
        container.appendChild(card);
    });
}

function confirmSave(){const modal=document.getElementById('confirm-modal');if(modal){document.getElementById('confirm-title').innerText=tr('confirm_title');modal.classList.remove('hidden');}}
function closeConfirmModal(){document.getElementById('confirm-modal')?.classList.add('hidden');}

async function executeSave(){
    closeConfirmModal();
    try{await lmPortalRequirePermission('employees','edit');}catch(e){showToast(hrText('ليس لديك صلاحية تعديل الموظفين','Employee edit permission required'),true);return;} if(activeEmployeeCode===null)return;
    const emp=allEmployees.find(e=>String(getEmployeeCode(e))===String(activeEmployeeCode)); if(!emp)return;
    const updatedData={};
    putMapped(updatedData, emp, ['الكود','code','employeeCode','empCode'], activeEmployeeCode, 'code');
    lmPutProfileLanguageField(updatedData,emp,'prof-name');
    lmPutProfileLanguageField(updatedData,emp,'prof-dept');
    lmPutProfileLanguageField(updatedData,emp,'prof-job');
    lmPutProfileLanguageField(updatedData,emp,'prof-manager');
    putMapped(updatedData, emp, ['تاريخ التعيين ','تاريخ التعيين','hireDate','date_of_hiring '], document.getElementById('prof-hire').value, 'hireDate');
    putMapped(updatedData, emp, ['سنوات الخدمة ','سنوات الخدمة','yearsService','years service'], document.getElementById('prof-service').value, 'yearsService');
    lmPutProfileLanguageField(updatedData,emp,'prof-qual');
    lmPutProfileLanguageField(updatedData,emp,'prof-qual-auth');
    putMapped(updatedData, emp, ['تاريخ الميلاد','dob'], document.getElementById('prof-dob').value, 'dob');
    putMapped(updatedData, emp, ['السن حتى تاريخه ','السن حتى تاريخه','age','age to date'], fahdAge(document.getElementById('prof-dob').value)||document.getElementById('prof-age').value, 'age');
    lmPutProfileLanguageField(updatedData,emp,'prof-insurance');
    lmPutProfileLanguageField(updatedData,emp,'prof-pob');
    putMapped(updatedData, emp, ['photoUrl','photo','رابط الصورة'], document.getElementById('profile-img').src, 'photoUrl');
    document.querySelectorAll('#dynamic-fields-container [data-firebase-key]').forEach(input=>{
        const key=input.getAttribute('data-firebase-key'); if(isValidFirebaseKey(key) && !/password|pass|كلمة المرور/i.test(key)) updatedData[key]=input.value;
    });
    try{
        const savePath = emp._firebasePath || `${PORTAL_EMPLOYEE_COLLECTION}/${activeEmployeeCode}`;
        await lmPortalRequirePermission('employees','edit');
        await db.ref(savePath).update(updatedData);
        Object.assign(emp,updatedData); showToast(); setFieldsEditable(true); document.getElementById('btn-save')?.classList.add('hidden'); document.getElementById('btn-edit')?.classList.remove('hidden'); document.getElementById('btn-photo')?.classList.add('hidden'); renderTable(allEmployees);
    }catch(error){showToast(tr('login_error'),true);}
}

function uploadEmployeePhoto(event){const file=event.target.files?.[0];if(!file||activeEmployeeCode===null)return;const reader=new FileReader();reader.onload=async e=>{const base64=e.target.result;document.getElementById('profile-img').src=base64;try{const emp=allEmployees.find(x=>String(getEmployeeCode(x))===String(activeEmployeeCode));const savePath=emp?emp._firebasePath:`${PORTAL_EMPLOYEE_COLLECTION}/${activeEmployeeCode}`;await lmPortalRequirePermission('employees','edit');await db.ref(savePath).update({photoUrl:base64});if(emp)emp.photoUrl=base64;showToast();}catch(err){}};reader.readAsDataURL(file);}

function showToast(message=null,isError=false){const toast=document.getElementById('toast-notification');const msg=document.getElementById('toast-message');if(!toast||!msg)return;msg.innerText=message||tr('toast_success');msg.classList.toggle('text-red-300',isError);msg.classList.toggle('text-white',!isError);toast.classList.remove('translate-y-32','opacity-0');setTimeout(()=>toast.classList.add('translate-y-32','opacity-0'),3200);}
function lm27ActiveEmployees(){return (allEmployees||[]).filter(e=>!lm23IsArchived(e));}
function updateDashboardStats(){const employees=lm27ActiveEmployees();const el=document.getElementById('total-employees-count');if(el)el.innerText=employees.length;const dept=document.querySelector('[data-translate="active_depts"]')?.nextElementSibling;if(dept)dept.textContent=new Set(employees.map(e=>String(getField(e,'الإدارة ','الإدارة','department ','department')||'').trim()).filter(Boolean)).size;}

function getFirebaseSchema(){
    const keys=new Set();
    allEmployees.forEach(emp=>Object.keys(emp||{}).filter(k=>!k.startsWith('_')).forEach(k=>keys.add(k)));
    if(!keys.size) ['code','name','department','jobTitle','directManager','hireDate','yearsService','qualification','qualAuth','dob','age','insuranceStatus','pob','photoUrl','email'].forEach(k=>keys.add(k));
    const codeKey=allEmployees.length ? existingKey(allEmployees[0], ['الكود','code','employeeCode','empCode'], 'code') : 'code';
    keys.delete(codeKey); keys.delete('code'); keys.delete('الكود'); keys.delete('employeeCode'); keys.delete('empCode');
    const businessOrder=['اسم الموظف ','emp_name _en','الإدارة ','department ','الوظيفة','job title ','المدير المباشر ','direct manager ','تاريخ التعيين ','date_of_hiring ','سنوات الخدمة ','years of service','المؤهل','qualification','جهة المؤهل ','qulification issuing authority','تاريخ الميلاد','dob','السن حتى تاريخه ','age to date','الحالة التأمينية ','insurance status ','مكان الميلاد','pob','phone','address','governorate','الرقم التأمينى','insurance number','الأجر الشامل','comprehensiveSalary','أجر الاشتراك التأميني','insuranceContributionWage','رصيد الاجازات ','annual leave balance'];
    const priority = new Map(businessOrder.map((k,i)=>[k,i]));
    return [codeKey,...Array.from(keys).sort((a,b)=>(priority.get(a)??999)-(priority.get(b)??999)||a.localeCompare(b,'ar'))];
}
let lmAutoCodeReady=false;
function lmNextEmployeeCode(records){
 const codes=records.map(e=>String(getEmployeeCode(e)||'').trim()).filter(v=>/^\d{1,12}$/.test(v)).map(Number);
 const max=Math.max(0,...codes);if(max>=999999999999)throw Error('Employee code range exhausted');
 return String(max+1);
}
async function openAddEmployeeModal(){
 if(!portalIsAdmin())return;
 const modal=document.getElementById('add-employee-modal');modal?.classList.remove('hidden');
 lmAutoCodeReady=false;buildAddEmployeeForm();fahdCreateTab('personal',document.querySelector('.fahd-create-tabs button'));
 const input=modal?.querySelector('[data-add-key="code"]');const err=document.getElementById('add-employee-error');
 const save=modal?.querySelector('[data-save-new]');if(save)save.disabled=true;
 if(input){input.value='…';input.readOnly=true;input.setAttribute('aria-readonly','true');input.title=fahdLang('يُولّد تلقائيًا ولا يمكن تعديله','Generated automatically; cannot be edited');}
 try{
  const snapshot=await db.ref(PORTAL_EMPLOYEE_COLLECTION).once('value');
  if(modal?.classList.contains('hidden'))return;
  const existing=snapshot.val()||{};
  const codes=Object.keys(existing).filter(k=>/^\d{1,12}$/.test(k)).map(Number);
  for(const e of allEmployees){const c=String(getEmployeeCode(e)||'').trim();if(/^\d{1,12}$/.test(c))codes.push(Number(c));}
  const max=Math.max(0,...codes);if(max>=999999999999)throw Error('Employee code range exhausted');
  if(input)input.value=String(max+1);
  lmAutoCodeReady=true;if(save)save.disabled=false;
 }catch(error){if(err)err.textContent=fahdLang('تعذر توليد كود الموظف. تحقق من الاتصال وأعد فتح النموذج.','Unable to generate code. Check connection and reopen the form.');console.error('Employee code allocation',error);}
}
function closeAddEmployeeModal(){document.getElementById('add-employee-modal')?.classList.add('hidden');}
function fahdCreateTab(tab,button){document.querySelectorAll('.fahd-create-pane').forEach(el=>el.hidden=el.id!=='fahd-create-'+tab);document.querySelectorAll('.fahd-create-tabs button').forEach(el=>el.classList.toggle('selected',el===button));}
/* Phase 20: calendar-exact age, with supported Firebase/Excel date formats.
   Never use a stale stored age as a substitute for a missing/invalid DOB. */
function fahdParseBirthDate(raw){
 if(raw===null||raw===undefined||raw==='')return null;
 let y,m,day;
 if(typeof raw==='number'&&Number.isFinite(raw)&&raw>1000&&raw<100000){
  const d=new Date(Date.UTC(1899,11,30)+Math.floor(raw)*86400000);
  y=d.getUTCFullYear();m=d.getUTCMonth()+1;day=d.getUTCDate();
 }else{
  const t=String(raw).trim();let match;
  if((match=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/))){[,y,m,day]=match;}
  else if((match=t.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/))){[,day,m,y]=match;}
  else return null;
 }
 y=Number(y);m=Number(m);day=Number(day);
 const d=new Date(y,m-1,day);
 if(d.getFullYear()!==y||d.getMonth()!==m-1||d.getDate()!==day||d>new Date())return null;
 return d;
}
function fahdAgeAt(raw,asOf){
 const dob=fahdParseBirthDate(raw);if(!dob)return '';
 const now=asOf instanceof Date?asOf:new Date();
 let age=now.getFullYear()-dob.getFullYear();
 if(now.getMonth()<dob.getMonth()||(now.getMonth()===dob.getMonth()&&now.getDate()<dob.getDate()))age--;
 return age>=0?String(age):'';
}
function fahdAge(raw){return fahdAgeAt(raw,new Date());}
function fahdEmployeeBirth(emp){
 const entries=Object.entries(emp||{});
 for(const key of ['تاريخ الميلاد','dob','date of birth','birthDate','Date of Birth']){
  const found=entries.find(([k,v])=>k.trim().toLocaleLowerCase()===key.toLocaleLowerCase()&&v!==null&&v!==undefined&&String(v).trim()!=='');
  if(found&&fahdParseBirthDate(found[1]))return found[1];
 }
 return null;
}
/* v11: bilingual employee creation uses explicit Firebase schema pairs. */
const FAHD_PAIRS=[
 ['name','الاسم','Name','اسم الموظف ','emp_name _en'],
 ['department','الإدارة','Department','الإدارة ','department '],
 ['jobTitle','الوظيفة','Job title','الوظيفة','job title '],
 ['directManager','المدير المباشر','Direct manager','المدير المباشر ','direct manager '],
 ['qualification','المؤهل','Qualification','المؤهل','qualification'],
 ['qualificationAuthority','جهة المؤهل','Qualification authority','جهة المؤهل ','qulification issuing authority'],
 ['insuranceStatus','الحالة التأمينية','Insurance status','الحالة التأمينية ','insurance status '],
 ['pob','مكان الميلاد','Birthplace','مكان الميلاد','pob']
];
const FAHD_COMMON=[
 ['hireDate','تاريخ التعيين','Hire date','تاريخ التعيين ','date_of_hiring ','date'],
 ['dob','تاريخ الميلاد','Date of birth','تاريخ الميلاد','dob','date'],
 ['qualificationDate','تاريخ المؤهل','Qualification date','تاريخ الحصول على المؤهل ','qualification date ','text'],
 ['phone','الهاتف','Phone','phone','phone','tel'],
 ['address','العنوان','Address','العنوان ','address','text'],
 ['governorate','المحافظة','Governorate','المحافظة ','governorate','text']
];
function fahdLang(ar,en){return currentLang==='ar'?ar:en;}
function fahdISO(value){const d=fahdParseBirthDate(value);if(!d)return '';return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function fahdStoredDate(iso){if(!iso)return '';const [y,m,d]=iso.split('-');return Number(d)+'/'+Number(m)+'/'+y;}
function fahdInput(label,key,value='',type='text',extra={}){
 const wrap=document.createElement('div');wrap.className='fahd-entry';const lab=document.createElement('label');lab.textContent=label;wrap.append(lab);
 const input=document.createElement('input');input.type=type;input.value=type==='date'?fahdISO(value):String(value??'');input.dataset.addKey=key;input.maxLength=1000;
 if(extra.readonlyCode){input.readOnly=true;input.setAttribute('aria-readonly','true');}
 if(extra.readonly){input.readOnly=true;input.dataset.computedAge='true';delete input.dataset.addKey;}
 if(extra.required)input.required=true;
 if(extra.onchange)input.addEventListener('change',extra.onchange);
 wrap.append(input);return wrap;
}
function fahdAddSection(title,subtitle){const section=document.createElement('section');section.className='fahd-add-section';const heading=document.createElement('h3');heading.textContent=title;section.append(heading);if(subtitle){const small=document.createElement('p');small.textContent=subtitle;section.append(small);}const grid=document.createElement('div');grid.className='fahd-add-grid';section.append(grid);document.getElementById('add-employee-fields').append(section);return grid;}
function buildAddEmployeeForm(){
 const container=document.getElementById('add-employee-fields');if(!container)return;container.replaceChildren();
 const base=fahdAddSection(fahdLang('البيانات الأساسية','Core identity'),fahdLang('كود الموظف والبيانات باللغتين','Employee code and both languages'));
 base.append(fahdInput(fahdLang('الكود (تلقائي)','Employee code (automatic)'),'code','', 'text',{required:true,readonlyCode:true}));
 for(const [id,ar,en,arKey,enKey] of FAHD_PAIRS){base.append(fahdInput(ar+' (AR)',arKey));base.append(fahdInput(en+' (EN)',enKey));}
 const details=fahdAddSection(fahdLang('البيانات الوظيفية والشخصية','Job & personal details'),fahdLang('التواريخ والعمر المحسوب','Dates and calculated age'));
 for(const [id,ar,en,arKey,enKey,type] of FAHD_COMMON){
  if(arKey===enKey)details.append(fahdInput(fahdLang(ar,en),arKey,'',type,type==='date'?{onchange:fahdUpdateNewAge}:{}));
  else if(type==='date'){
   const dateInput=fahdInput(fahdLang(ar,en),arKey,'','date',{onchange:fahdUpdateNewAge});dateInput.querySelector('input').dataset.mirrorKey=enKey;details.append(dateInput);
  }else{details.append(fahdInput(ar+' (AR)',arKey));details.append(fahdInput(en+' (EN)',enKey));}
 }
 details.append(fahdInput(fahdLang('العمر — تلقائي','Age — calculated'),'','', 'text',{readonly:true}));
 details.insertAdjacentHTML('beforeend',lmFiveUI(false));
 const extra=fahdAddSection(fahdLang('بيانات إضافية','Additional fields'),fahdLang('بيانات اختيارية','Optional information'));
 extra.insertAdjacentHTML('beforeend','<div class="fahd-entry"><label>'+fahdLang('صورة الموظف','Employee photo')+'</label><img id="fahd-create-photo-preview" class="fahd-photo" alt=""><button type="button" class="fahd-photo-button" onclick="fahdPickPhoto(true)">'+fahdLang('اختيار صورة من الملفات','Choose photo file')+'</button></div><div id="fahd-new-custom"></div>');
 const err=document.getElementById('add-employee-error');if(err)err.textContent='';fahdUpdateNewAge();fahdEnableDropdowns();fahdTranslateUI();
}
function fahdUpdateNewAge(){const birth=document.querySelector('#add-employee-fields [data-add-key="تاريخ الميلاد"]');const age=fahdAge(birth?.value);document.querySelectorAll('#add-employee-fields [data-computed-age]').forEach(el=>el.value=age?age+' '+fahdLang('سنة','years'):'—');}
async function saveNewEmployee(){
 if(!lmAutoCodeReady){const el=document.getElementById('add-employee-error');if(el)el.textContent=fahdLang('انتظر توليد الكود تلقائيًا','Wait for automatic code generation');return;}
 const data={};document.querySelectorAll('#add-employee-fields [data-add-key]').forEach(input=>{
  const key=input.dataset.addKey;let value=input.value.trim();if(input.type==='date')value=fahdStoredDate(value);
  if(value){data[key]=value;if(input.dataset.mirrorKey)data[input.dataset.mirrorKey]=value;}
 });
 const code=String(data.code||'').trim(),err=document.getElementById('add-employee-error');
 if(!/^\d{1,12}$/.test(code)){err.textContent=fahdLang('أدخل كود موظف رقمي صحيح','Enter a valid numeric employee code');return;}
 if(allEmployees.some(e=>String(getEmployeeCode(e))===code)){err.textContent=tr('employee_exists');return;}
 if(!data['اسم الموظف ']||!data['emp_name _en']){err.textContent=fahdLang('أدخل الاسم بالعربي والإنجليزي','Enter both Arabic and English names');return;}
 const age=fahdAge(data['تاريخ الميلاد']);if(age){data['السن حتى تاريخه ']=age;data['age to date']=age;}
 data.hr_five_percent=lmReadFiveUI('#add-employee-fields');
 data['الكود']=code;if(window.fahdNewPhoto)data.photoUrl=window.fahdNewPhoto;
 for(const key of Object.keys(lmCustomFieldDefinitions)){if(/^cf_[a-z0-9_]{1,50}$/.test(key)){data.hr_custom_fields??={};data.hr_custom_fields[key]={valueAr:'',valueEn:''};}}

 const saveButton=document.querySelector('#add-employee-modal [data-save-new]');if(saveButton)saveButton.disabled=true;
 try{const ref=db.ref(PORTAL_EMPLOYEE_COLLECTION+'/'+code);const result=await ref.transaction(current=>current===null?data:undefined,undefined,false);if(!result.committed){err.textContent=fahdLang('الكود اتستخدم بالفعل بواسطة موظف آخر. أغلق النموذج وافتحه لتوليد كود جديد.','Code already assigned. Reopen the form to generate a new code.');return;}
  allEmployees.push({...data,_firebasePath:PORTAL_EMPLOYEE_COLLECTION+'/'+code,_firebaseKey:code});closeAddEmployeeModal();window.fahdNewPhoto=null;filterEmployees();updateDashboardStats();showToast(tr('employee_saved'));viewEmployee(code);
 }catch(error){err.textContent=(error?.message||tr('login_error'));}finally{if(saveButton)saveButton.disabled=false;}
}

function openAddCustomFieldModal(){if(activeEmployeeCode===null){showToast(currentLang==='ar'?'افتح ملف موظف أولاً':'Open an employee profile first',true);return;}document.getElementById('custom-field-modal')?.classList.remove('hidden');document.getElementById('custom-field-name').value='';document.getElementById('custom-field-value').value='';document.getElementById('custom-field-error').innerText='';}
function closeAddCustomFieldModal(){document.getElementById('custom-field-modal')?.classList.add('hidden');}
const HR_FIELD_LABELS={address:['العنوان','Address'],governorate:['المحافظة','Governorate'],phone:['رقم الهاتف','Phone'],emergency_contact:['رقم الطوارئ','Emergency contact'],national_id:['الرقم القومي','National ID']};
const HR_PROTECTED_KEYS=new Set(['password','pass','photoUrl','photo','code','_firebasePath','_firebaseKey','employeeCode','id','role','permissions']);
function getHRCustomKeys(){try{return JSON.parse(localStorage.getItem("lacto_custom_keys")||"[]")}catch{return []}}
function renderExtraEmployeeFields(){
 const box=document.getElementById('hr-custom-fields');if(!box)return;
 const emp=allEmployees.find(e=>String(getEmployeeCode(e))===String(activeEmployeeCode));if(!emp){box.innerHTML='';return;}
 const keys=Object.keys(emp).filter(k=>(Object.prototype.hasOwnProperty.call(HR_FIELD_LABELS,k)||Boolean(emp.hr_custom_fields?.[k])) && emp[k]!==undefined && emp[k]!==null && String(emp[k]).trim()!=='');
 box.innerHTML=`<h3 class="text-sky-300 font-bold mb-3">${currentLang==='ar'?'بيانات إضافية':'Additional details'}</h3>`+(keys.length?`<div class="grid grid-cols-1 md:grid-cols-2 gap-3">${keys.map(k=>`<div class="hr-custom-field"><p class="text-xs text-slate-400">${escapeHtml((HR_FIELD_LABELS[k]||[k.replace(/_/g," "),k.replace(/_/g," ")])[currentLang==='ar'?0:1])}</p><p class="text-sm text-slate-100 mt-1">${escapeHtml(String(emp[k]))}</p></div>`).join('')}</div>`:`<p class="text-sm text-slate-400">${currentLang==='ar'?'لا توجد بيانات إضافية بعد':'No additional fields yet'}</p>`);
}
async function saveCustomField(){
 const key=document.getElementById('custom-field-name').value.trim();
 const value=document.getElementById('custom-field-value').value.trim();
 const err=document.getElementById('custom-field-error');
 const normalized=key.toLowerCase();
 if(!/^[a-z][a-z0-9_]{1,49}$/.test(key)||HR_PROTECTED_KEYS.has(key)||normalized.includes('password')){err.textContent=currentLang==='ar'?'استخدم مفتاح إنجليزي آمن مثل address أو governorate':'Use a safe English key such as address or governorate';return;}
 if(!value){err.textContent=currentLang==='ar'?'أدخل القيمة':'Enter a value';return;}
 const emp=allEmployees.find(e=>String(getEmployeeCode(e))===String(activeEmployeeCode));
 if(!emp||!emp._firebasePath){err.textContent=currentLang==='ar'?'تعذر تحديد سجل الموظف':'Employee record path not found';return;}
 if(Object.prototype.hasOwnProperty.call(emp,key)&&!Object.prototype.hasOwnProperty.call(HR_FIELD_LABELS,key)) {err.textContent=currentLang==='ar'?'الحقل موجود بالفعل؛ لا يمكن استبداله من هنا':'Existing field cannot be overwritten here';return;}
 try{
   await db.ref(emp._firebasePath).update({[key]:value,[`hr_custom_fields/${key}`]:true});
   emp[key]=value;emp.hr_custom_fields={...(emp.hr_custom_fields||{}),[key]:true};
   if(!HR_FIELD_LABELS[key]){const keys=getHRCustomKeys();if(!keys.includes(key)){keys.push(key);localStorage.setItem("lacto_custom_keys",JSON.stringify(keys));}}
   if(!HR_FIELD_LABELS[key])HR_FIELD_LABELS[key]=[key.replace(/_/g,' '),key.replace(/_/g,' ')];
   closeAddCustomFieldModal();renderExtraEmployeeFields();showToast(tr('custom_field_saved'));
 }catch(error){console.error('Field save failed',error);err.textContent=tr('login_error');}
}

async function sendPasswordVerificationCode() {
    const code = document.getElementById('forgot-emp-code')?.value.trim();
    const msg = document.getElementById('forgot-message');
    if (code !== PORTAL_ADMIN_CODE) { if(msg) msg.textContent = currentLang === 'ar' ? 'هذه النسخة مخصصة لكود الإدارة 778.' : 'This build is for admin code 778.'; return; }
    try {
        await portalAuth.sendPasswordResetEmail(PORTAL_ADMIN_EMAIL);
        if(msg) { msg.style.color = '#67e8f9'; msg.textContent = currentLang === 'ar' ? 'تم طلب إرسال رابط إعادة تعيين كلمة المرور إلى بريد حساب الإدارة.' : 'A password reset link was requested for the admin email.'; }
    } catch (e) { console.error(e); if(msg) msg.textContent = tr('login_error'); }
}
function verifyAndResetPassword() { /* Legacy database password reset intentionally disabled. */ }
function openForgotPassModal() {
    document.getElementById('forgot-pass-modal')?.classList.remove('hidden');
    document.getElementById('forgot-emp-code').value = document.getElementById('login-emp-code')?.value || '';
    document.getElementById('forgot-message').innerText = '';
}
function closeForgotPassModal() { document.getElementById('forgot-pass-modal')?.classList.add('hidden'); }

function runPortalIntro(){
    const intro=document.getElementById('intro-screen');const container=document.getElementById('introTitle');const subtitle=document.getElementById('introSubtitle');
    if(!intro||!container||!window.gsap){ intro?.classList.add("fade-out"); revealLoginAfterIntro(); return; }
    container.innerHTML='';const chars=[];const text='LACTO MISR S.A.E';
    for(const ch of text){if(ch===' '){const sp=document.createElement('span');sp.className='intro-space';container.appendChild(sp);}else{const el=document.createElement('span');el.className='intro-char';el.innerText=ch;container.appendChild(el);chars.push(el);}}
    chars.forEach(el=>gsap.set(el,{y:-250,x:(Math.random()-.5)*400,rotation:(Math.random()-.5)*720,opacity:0,scale:.8}));
    gsap.set(subtitle,{opacity:0,y:20});gsap.set('#introFooter',{opacity:0,bottom:'-20vh'});
    const dirs=[{x:-900,y:-700},{x:0,y:-900},{x:900,y:-700},{x:900,y:0},{x:900,y:700},{x:0,y:900},{x:-900,y:700},{x:-900,y:0}];
    const tl=gsap.timeline({onComplete:()=>{intro.classList.add('fade-out');setTimeout(revealLoginAfterIntro,500);}});
    tl.to(chars,{duration:2.5,x:0,y:0,rotation:360,opacity:1,scale:1,stagger:.1,ease:'power2.out'},'start');
    tl.to(subtitle,{duration:1.5,opacity:1,y:0,ease:'power2.out'},'start+=1');
    tl.to('#introFooter',{duration:1.5,bottom:'12%',opacity:1,ease:'power2.out'},'start+=1.5');
    tl.to([subtitle,'#introFooter'],{duration:1.2,opacity:0,y:20,ease:'power1.in'},'start+=6');
    chars.forEach((el,index)=>tl.to(el,{duration:1.6,x:dirs[index%dirs.length].x,y:dirs[index%dirs.length].y,opacity:0,scale:.5,ease:'power1.inOut'},'start+=7'));
}
function revealLoginAfterIntro(){
    const brand=document.getElementById('login-brand');const panel=document.getElementById('login-panel');
    if(brand){brand.classList.add('intro-ready');setTimeout(()=>brand.classList.add('compact'),1050);}
    if(panel){setTimeout(()=>panel.classList.add('visible','compact-mode'),2250);}
}

function prepareRememberedLogin(){
    localStorage.removeItem('lacto_saved_pass');
    const code = localStorage.getItem('lacto_saved_code');
    if (code === PORTAL_ADMIN_CODE) {
        document.getElementById('login-emp-code').value = code;
        document.getElementById('remember-me').checked = true;
    }
}

window.addEventListener('click',(e)=>{
    if(!e.target.closest('#login-lang-switcher')) document.getElementById('login-lang-menu')?.classList.remove('show');
    if(!e.target.closest('#lang-dropdown') && !e.target.closest('button[onclick*="toggleLangDropdown"]')) document.getElementById('lang-dropdown')?.classList.remove('show');
});

window.addEventListener('DOMContentLoaded',async()=>{
    setLanguage(currentLang);
    prepareRememberedLogin();
    if(performance.getEntriesByType('navigation')[0]?.type==='reload'&&sessionStorage.getItem('lacto_active_code')===PORTAL_ADMIN_CODE){document.getElementById('intro-screen')?.classList.add('fade-out');revealLoginAfterIntro();return;}
    try { runPortalIntro(); } catch (err) { console.error("Intro error", err); document.getElementById("intro-screen")?.classList.add("fade-out"); revealLoginAfterIntro(); }
});


// HR workspace: presentation-only demo data until ESS integration is configured.
let hrActivePage='dashboard';
const hrText=(ar,en)=>currentLang==='ar'?ar:en;
// Original portal navigation authorization; account administration remains admin-only.
function lmPortalPagePermission(page){
 if(page==='accounts')return null;
 return ({'leave-balances':'leave','administrative-decisions':'decisions'})[page]||page;
}
function lmPortalCanOpenPage(page,access){
 const key=lmPortalPagePermission(page);return !!key&&lmPortalHasPermission(access,key,'view');
}
function showHRPage(page){
    if(!portalAuth.currentUser&&page!=='dashboard')return;
    if(portalAuth.currentUser&&!portalIsAdmin()){
      const access=lmPortalNavigationAccess;
      if(!lmPortalCanOpenPage(page,access))return;
    }
    if(page!=='employees' && fahdHasUnsavedChanges()&&!window.fahdNavigationApproved){fahdGuardNavigation(()=>showHRPage(page));return;}

    if(!['dashboard','employees','payroll','notifications','attendance','leave-balances','appraisal','permissions','bradford','service-center','accounts','recruitment','missions','clinic','complaints','chat','reports','administrative-decisions','disciplinary','forms-library'].includes(page))return;
    hrActivePage=page;
    if(portalInitialized&&portalAuth.currentUser)sessionStorage.setItem('lm_active_page',page);
    ['dashboard','payroll','notifications','attendance','leave-balances','appraisal','permissions','bradford','service-center','accounts','recruitment','missions','clinic','complaints','chat','reports','administrative-decisions','disciplinary','forms-library'].forEach(p=>document.getElementById('hr-'+p+'-view')?.classList.toggle('hidden',p!==page));
    const list=document.getElementById('employees-list-view'),profile=document.getElementById('employee-profile-view');
    if(page==='employees'){if(activeEmployeeCode!==null){if(profile){profile.classList.remove('hidden');profile.style.display='block';}if(list){list.classList.add('hidden');list.style.display='none';}}else{if(list){list.classList.remove('hidden');list.style.display='block';}if(profile){profile.classList.add('hidden');profile.style.display='none';}}}
    else {if(list){list.classList.add('hidden');list.style.display='none';}if(profile){profile.classList.add('hidden');profile.style.display='none';}}
    document.querySelectorAll('.hr-nav').forEach(el=>el.classList.toggle('active',el.dataset.page===page));
    renderHRWorkspace();
}
function hrCard(label,value,foot=''){return `<div class="hr-kpi"><p class="text-xs text-slate-400">${escapeHtml(label)}</p><div class="text-3xl text-sky-300 font-bold mt-2">${escapeHtml(value)}</div><p class="text-xs text-slate-500 mt-2">${escapeHtml(foot)}</p></div>`}
function renderHRWorkspace(){
    document.querySelectorAll('.hr-nav [data-ar]').forEach(el=>{el.textContent=el.closest('[data-page="dashboard"]')&&portalAuth.currentUser&&!portalIsAdmin()?hrText('الرئيسية','Home'):el.dataset[currentLang]});
    if(hrActivePage==='reports')lmReportsCenter();
    if(hrActivePage==='administrative-decisions')lmDecisionPage();
    if(hrActivePage==='disciplinary')lmDisciplinaryPage();
    if(hrActivePage==='dashboard'){renderRichDashboard();}
    if(hrActivePage==='service-center') lm29ServiceCenter();
    if(hrActivePage==='accounts') lmAccountsPage();
    if(hrActivePage==='forms-library')lmFormsLibrary();
    if(['clinic','complaints','chat'].includes(hrActivePage)) lmPhase2Standalone(hrActivePage);
    if(hrActivePage==='missions') lmMissionPage();
    if(hrActivePage==='recruitment') lm29Recruitment();
    if(hrActivePage==='appraisal') lm8Appraisal();
    else if(['attendance','leave-balances','permissions','bradford'].includes(hrActivePage)) renderHRFeature(hrActivePage);
    if(hrActivePage==='payroll'){ if(portalIsAdmin())lmAnnualRaisePreview();else lmDirectorPayrollView(); }
    if(hrActivePage==='notifications'){
        const d=document.getElementById('hr-notifications-view');if(!d)return;
        d.innerHTML=`<h1 class="text-2xl font-extrabold mb-5">${hrText('الإشعارات والطلبات','Notifications & Requests')}</h1><div class="glass-card rounded-2xl p-6 mb-5"><h2 class="font-bold text-sky-300 mb-3">${hrText('تنبيهات طلبات ESS','ESS request alerts')}</h2><div id="ess-request-panel" class="text-slate-300 text-sm">${hrText('جاري فحص اتصال ESS...','Checking ESS connection...')}</div></div><div class="glass-card rounded-2xl p-6"><h2 class="font-bold text-sky-300 mb-3">${hrText('إنشاء إشعار إداري','Compose HR notification')}</h2><label class="block text-sm mb-1">${hrText('العنوان','Title')}</label><input id="hr-notify-title" maxlength="120" class="w-full p-3 rounded-xl bg-slate-900 border border-sky-500/30 mb-3" placeholder="${hrText('عنوان الإشعار','Notification title')}"><label class="block text-sm mb-1">${hrText('الرسالة','Message')}</label><textarea id="hr-notify-body" maxlength="1000" class="w-full p-3 rounded-xl bg-slate-900 border border-sky-500/30 mb-3" placeholder="${hrText('نص الرسالة','Message body')}"></textarea><label class="block text-sm mb-1">${hrText('إرسال إلى','Audience')}</label><select id="hr-notify-target" onchange="hrNotificationAudienceChanged()" class="w-full p-3 rounded-xl bg-slate-900 border border-sky-500/30 mb-3"><option value="all">${hrText('الشركة بالكامل','Entire company')}</option><option value="department">${hrText('إدارة كاملة','Department')}</option><option value="employees">${hrText('موظفون محددون','Selected employees')}</option></select><div id="hr-notify-target-fields" class="mb-3"></div><label class="flex items-center gap-3 mb-4 text-sm"><input id="hr-notify-ack" type="checkbox" class="w-5 h-5 accent-sky-500">${hrText('هذا الإشعار يتطلب إقرار الموظف بالاطلاع','Employee acknowledgement required')}</label><button type="button" onclick="hrPreviewNotification()" class="portal-action-btn px-5 py-3 rounded-xl">${hrText('معاينة المستلمين','Preview recipients')}</button> <button type="button" id="hr-notify-send" onclick="hrSendNotification()" class="portal-action-btn px-5 py-3 rounded-xl ml-2" style="background:#0878ad">${hrText('إرسال الإشعار','Send notification')}</button><div id="hr-notify-preview" class="mt-4 text-sm text-slate-300" aria-live="polite"></div><p class="text-xs text-amber-300 mt-3">${hrText('الإشعارات الداخلية تعمل من قاعدة Portal المشتركة؛ لا يلزم حساب ESS إداري منفصل.','Internal notifications use the shared Portal database; no separate ESS admin account is needed.')}</p></div>`;
        hrNotificationAudienceChanged();
        setTimeout(()=>{essRenderRequestPanel();essPilotSweep().catch(e=>console.warn('Pilot sweep',e));},0);
    }
}
document.addEventListener('DOMContentLoaded',()=>{
 const nav=performance.getEntriesByType('navigation')[0];
 const savedCode=sessionStorage.getItem('lacto_active_code');
 const restore=nav?.type==='reload'&&savedCode===PORTAL_ADMIN_CODE;
 const page=restore?sessionStorage.getItem('lm_active_page'):null;
 let unsub=()=>{};
 unsub=portalAuth.onAuthStateChanged(async user=>{
  unsub();
  if(restore&&user?.uid===PORTAL_ADMIN_UID){
   try{
    document.getElementById('intro-screen')?.classList.add('fade-out');
    await completeLogin(PORTAL_ADMIN_CODE,null,localStorage.getItem('lacto_saved_code')===PORTAL_ADMIN_CODE,{code:PORTAL_ADMIN_CODE},page||'dashboard');
   }catch(e){console.warn('Session restore failed',e);portalInitialized=false;document.body.classList.remove('portal-signed-in','lm-page-restoring');sessionStorage.removeItem('lacto_active_code');sessionStorage.removeItem('lm_active_page');try{await portalAuth.signOut()}finally{document.documentElement.classList.remove('lm-auth-pending');revealLoginAfterIntro();}}
  }else if(nav?.type==='reload'&&user&&user.uid!==PORTAL_ADMIN_UID&&/^\d+$/.test(savedCode||'')){
   try{await lmPortalEnterOriginalWorkspace(savedCode,user);document.getElementById('intro-screen')?.classList.add('fade-out');}
   catch(e){portalInitialized=false;sessionStorage.removeItem('lacto_active_code');sessionStorage.removeItem('lm_active_page');await portalAuth.signOut().catch(()=>{});document.body.classList.remove('portal-signed-in');document.documentElement.classList.remove('lm-auth-pending');revealLoginAfterIntro();}
  }else{
   sessionStorage.removeItem('lm_active_page');
   sessionStorage.removeItem('lacto_active_code');
   if(user&&!portalInitialized)await portalAuth.signOut();
   if(!portalInitialized)showHRPage('dashboard');
   document.documentElement.classList.remove('lm-auth-pending');
  }
 });
});


// Dashboard uses employee records only. Geographic dots are schematic, not official boundaries.
const hrGovernorates=[
 ['Cairo','القاهرة',30.044,31.236],['Giza','الجيزة',30.01,31.12],['Alexandria','الإسكندرية',31.20,29.92],['Qalyubia','القليوبية',30.33,31.22],['Sharqia','الشرقية',30.59,31.50],['Dakahlia','الدقهلية',31.05,31.38],['Gharbia','الغربية',30.87,31.03],['Monufia','المنوفية',30.60,30.98],['Beheira','البحيرة',30.85,30.34],['Kafr El Sheikh','كفر الشيخ',31.11,30.94],['Damietta','دمياط',31.42,31.81],['Port Said','بورسعيد',31.26,32.29],['Ismailia','الإسماعيلية',30.60,32.27],['Suez','السويس',29.97,32.55],['North Sinai','شمال سيناء',30.56,33.80],['South Sinai','جنوب سيناء',28.25,33.80],['Fayoum','الفيوم',29.31,30.84],['Beni Suef','بني سويف',29.07,31.10],['Minya','المنيا',28.10,30.75],['Assiut','أسيوط',27.18,31.18],['Sohag','سوهاج',26.56,31.69],['Qena','قنا',26.16,32.72],['Luxor','الأقصر',25.69,32.64],['Aswan','أسوان',24.09,32.90],['Red Sea','البحر الأحمر',26.75,33.94],['New Valley','الوادي الجديد',25.44,30.55],['Matrouh','مطروح',31.35,27.23]
];
function hrNormalize(s){return String(s||'').trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[\u064b-\u065f]/g,'').replace(/[_-]/g,' ').replace(/\s+/g,' ')}
function hrGovIndex(value){const s=hrNormalize(value);if(!s)return -1;const aliases={'sharkia':4,'sharqia':4,'ash sharqiyah':4,'el sharkia':4,'qalyubiya':3,'qalubia':3,'kalyoubia':3,'dakahlieh':5,'dakahlia':5,'menoufia':7,'monufia':7,'menofia':7,'beheira':8,'behira':8,'kafr el sheikh':9,'kafr elsheikh':9,'bani suef':17,'assiout':19,'asiyut':19,'red sea':24,'el minya':18,'minia':18,'الشرقيه':4};if(Object.prototype.hasOwnProperty.call(aliases,s))return aliases[s];return hrGovernorates.findIndex(([en,ar])=>s===hrNormalize(en)||s===hrNormalize(ar)||s.includes(hrNormalize(ar))||s.includes(hrNormalize(en)))}
function hrGeoField(emp){const direct=getField(emp,'المحافظة ','المحافظة','محافظة','محافظة السكن','محافظة الإقامة','governorate ','governorate','Governorate','governorate_name','province');if(direct)return direct;return getField(emp,'محل الإقامة','العنوان ','العنوان','address','residence','city')}
function hrPercent(a,b){return b?Math.round(a/b*100):0}
function hrSvgIcon(kind,extra=''){const paths={users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 6a3 3 0 0 1 0 6M19 15a5 5 0 0 1 2 4"/>',building:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h2m3 0h2M9 11h2m3 0h2M10 21v-5h4v5"/>',briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12a20 20 0 0 0 18 0"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'};return `<svg class="${extra||'hr-stat-icon'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[kind]||paths.users}</svg>`} 
let hrStatIconCounter=0;
function hrStat(label,value,foot){const icon=['users','building','briefcase','clock','calendar','map'][(hrStatIconCounter++)%6];return `<div class="hr-panel">${hrSvgIcon(icon)}<div class="hr-stat-label">${escapeHtml(label)}</div><div class="hr-stat-value">${escapeHtml(String(value))}</div><div class="text-xs text-slate-500 mt-2">${escapeHtml(foot||'')}</div></div>`}
function hrPanel(title,content){return `<section class="hr-panel"><h2 class="font-bold text-sky-200 mb-5">${escapeHtml(title)}</h2>${content}</section>`}
function hrBars(rows,total,maxItems=9){const top=rows.slice(0,maxItems);return top.map(([name,count])=>`<div class="mb-3"><div class="flex justify-between gap-3 text-xs mb-1"><span class="truncate">${escapeHtml(name)}</span><span class="text-sky-300">${count} · ${hrPercent(count,total)}%</span></div><div class="hr-mini-track"><div class="hr-mini-fill" style="width:${hrPercent(count,total)}%"></div></div></div>`).join('')||`<p class="text-slate-400 text-sm">${hrText('لا توجد بيانات متاحة','No available data')}</p>`}
function hrToggleEgypt(open){const stage=document.getElementById('hr-map-stage');if(stage)stage.classList.toggle('is-zoomed',!!open)}
function hrDonut(rows,total){const palette=['#38bdf8','#a78bfa','#34d399','#fbbf24','#fb7185','#22d3ee'];let offset=0;const top=rows.slice(0,5);const segments=top.map(([name,n],i)=>{const p=total?n/total*100:0;const a=offset;offset+=p;return `${palette[i]} ${a}% ${offset}%`});if(offset<100)segments.push(`#243650 ${offset}% 100%`);return `<div class="hr-donut-layout"><div class="hr-donut" style="background:conic-gradient(${segments.join(',')||'#243650 0 100%'})"><div><b>${total}</b><small>${hrText('موظف','employees')}</small></div></div><div class="hr-donut-legend">${top.map(([name,n],i)=>`<div><i style="background:${palette[i]}"></i><span>${escapeHtml(name)}</span><b>${n}</b></div>`).join('')}</div></div>`}
function hrHorizontalBars(rows,total,limit=8){const max=Math.max(1,...rows.map(r=>r[1]));return rows.slice(0,limit).map(([name,n],i)=>`<div class="hr-hbar-row"><span title="${escapeHtml(name)}">${escapeHtml(name)}</span><div><i style="width:${Math.max(3,n/max*100)}%;background:${['#38bdf8','#a78bfa','#34d399','#fbbf24'][i%4]}"></i></div><b>${n}</b></div>`).join('')||hrText('لا توجد بيانات','No data')}
// Geographic boundaries from Natural Earth administrative level 1, via the
// publicly licensed Egypt governorates TopoJSON example (MIT).
// No employee information is transmitted to this map data source.
const HR_EGYPT_TOPO_URL='https://gist.githubusercontent.com/mohdali/662bf79127f6e068ed6815c06f92bfb5/raw/03faa83169183c357bd07da775ffc65561a4a808/egypt.json';
let hrEgyptGeoCache=null;
function hrEgyptGeoPath(geometry,project){
 const lines=[];
 function ring(points){if(!Array.isArray(points)||!points.length)return;const xy=points.map(project);lines.push('M'+xy.map(p=>p[0].toFixed(2)+','+p[1].toFixed(2)).join('L')+'Z')}
 if(geometry.type==='Polygon')geometry.coordinates.forEach(ring);
 else if(geometry.type==='MultiPolygon')geometry.coordinates.forEach(poly=>poly.forEach(ring));
 return lines.join('');
}
function hrEgyptEnglishName(name){
 const n=hrNormalize(name);
 const aliases={
 'al qahirah':'Cairo','cairo':'Cairo','al jizah':'Giza','giza':'Giza','alexandria':'Alexandria','al iskandariyah':'Alexandria',
 'al qalyubiyah':'Qalyubia','qalyubia':'Qalyubia','ash sharqiyah':'Sharqia','sharqia':'Sharqia',
 'ad daqahliyah':'Dakahlia','dakahlia':'Dakahlia','al buhayrah':'Beheira','beheira':'Beheira',
 'al gharbiyah':'Gharbia','gharbia':'Gharbia','al minufiyah':'Monufia','monufia':'Monufia',
 'kafr ash shaykh':'Kafr El Sheikh','kafr el sheikh':'Kafr El Sheikh','dumyat':'Damietta','damietta':'Damietta',
 'bur said':'Port Said','port said':'Port Said','as suways':'Suez','suez':'Suez',
 'al ismailiyah':'Ismailia','ismailia':'Ismailia','matruh':'Matrouh','al fayyum':'Fayoum','fayoum':'Fayoum',
 'bani suwayf':'Beni Suef','beni suef':'Beni Suef','al minya':'Minya','minya':'Minya',
 'asyut':'Assiut','assiut':'Assiut','suhaj':'Sohag','sohag':'Sohag',
 'qina':'Qena','qena':'Qena','al uqsur':'Luxor','luxor':'Luxor','aswan':'Aswan',
 'al bahr al ahmar':'Red Sea','red sea':'Red Sea','al wadi al jadid':'New Valley','new valley':'New Valley',
 'shamal sina':'North Sinai','north sinai':'North Sinai','janub sina':'South Sinai','south sinai':'South Sinai'};
 return aliases[n]||name;
}
function hrShowTransport(governorate){
 const panel=document.getElementById('cc-transport-details');if(!panel)return;
 const list=new Map();let known=0;
 allEmployees.forEach(e=>{
  const geo=hrGeoField(e);if(hrGovIndex(geo)!==hrGovIndex(governorate)||hrGovIndex(geo)<0)return;
  const line=String(getField(e,'transportLine','transport_line','busLine','bus_line','routeName','transport route','خط النقل','خط السير','خط الأتوبيس','خط الاتوبيس')||'').trim();
  if(!line)return;known++;list.set(line,(list.get(line)||0)+1);
 });
 const rows=[...list].sort((a,b)=>b[1]-a[1]);
 panel.replaceChildren();const title=document.createElement('strong');title.textContent=governorate+' · '+(currentLang==='ar'?'خطوط النقل':'Transport routes');panel.append(title);
 if(!rows.length){const empty=document.createElement('p');empty.textContent=currentLang==='ar'?'لا توجد بيانات خطوط نقل لهذه المحافظة بعد':'No transport-route data for this governorate yet';panel.append(empty);return;}
 rows.forEach(([name,count])=>{const row=document.createElement('div');row.className='cc-transport-row';const a=document.createElement('span');a.textContent=name;const b=document.createElement('b');b.textContent=count+' '+(currentLang==='ar'?'موظف':'employees');row.append(a,b);panel.append(row)});
}
async function hrRenderGeographicEgypt(counts){
 const svg=document.getElementById('hr-real-egypt-map');if(!svg)return;
 const current=svg;
 try{
  if(!window.topojson?.feature)throw Error('TopoJSON unavailable');
  if(!hrEgyptGeoCache){const response=await fetch(HR_EGYPT_TOPO_URL);if(!response.ok)throw Error('Map HTTP '+response.status);hrEgyptGeoCache=await response.json()}
  if(!current.isConnected)return;
  const topo=hrEgyptGeoCache;const obj=topo.objects.governate||topo.objects.governorate||Object.values(topo.objects)[0];
  const fc=window.topojson.feature(topo,obj);const features=fc.features||[];
  if(features.length<20)throw Error('Incomplete governorate boundaries');
  const project=([lon,lat])=>[28+(lon-24.2)/(37.2-24.2)*480,20+(32.2-lat)/(32.2-21.5)*455];
  const paths=features.map((f,i)=>{
   const raw=String(f.properties?.name||f.properties?.NAME_1||f.properties?.name_en||'');
   const normalized=hrEgyptEnglishName(raw);
   const idx=hrGovIndex(normalized);const count=idx<0?0:counts[idx];
   const label=idx<0?raw:(currentLang==='ar'?hrGovernorates[idx][1]:hrGovernorates[idx][0]);
   const max=Math.max(1,...counts);const intensity=count/max;
   const fill=count?'hsl(194 95% '+(37+intensity*23)+'%)':'#18334d';
   const d=hrEgyptGeoPath(f.geometry,project);
   return `<path class="hr-egypt-region" tabindex="0" role="img" aria-label="${escapeHtml(label+': '+count)}" data-geo-name="${escapeHtml(label)}" data-geo-count="${count}" d="${d}" fill="${fill}" fill-rule="evenodd"><title>${escapeHtml(label)}: ${count}</title></path>`;
  }).join('');
  current.setAttribute('viewBox','0 0 540 500');current.innerHTML=`<defs><radialGradient id="hrEgyptWater"><stop stop-color="#102e50"/><stop offset="1" stop-color="#081729"/></radialGradient></defs><rect width="540" height="500" fill="url(#hrEgyptWater)" rx="12"/>${paths}`;
  current.querySelectorAll('.hr-egypt-region').forEach(node=>{
   const update=()=>{const t=document.getElementById('hr-geo-tooltip');if(t)t.textContent=node.dataset.geoName+' — '+node.dataset.geoCount+' '+hrText('موظف','employees');hrShowTransport(node.dataset.geoName)};
   node.addEventListener('mouseenter',update);node.addEventListener('focus',update);node.addEventListener('click',update);
  });
 }catch(err){
  if(!current.isConnected)return;
  // Honest fallback: never present schematic shapes as real governorate borders.
  current.innerHTML=`<text x="270" y="220" text-anchor="middle" fill="#7dd3fc" font-size="15">${hrText('تعذر تحميل حدود المحافظات','Could not load governorate boundaries')}</text><text x="270" y="255" text-anchor="middle" fill="#94a3b8" font-size="11">${hrText('تأكد من الاتصال بالإنترنت','Check internet connection')}</text>`;
  console.warn('Egypt geographic map:',err);
 }
}


// ESS phase 1: clearly-labelled read-only scaffolding; no invented employee balances or attendance.
function hrFeatureShell(title,subtitle,body){return `<h1 class="text-2xl font-extrabold text-sky-100 mb-2">${title}</h1><p class="text-sm text-slate-400 mb-5">${subtitle}</p>${body}`}
function hrFeatureNotice(ar,en){return `<div class="hr-panel border-amber-500/30 text-amber-200 text-sm mb-5">${hrText(ar,en)}</div>`}
function renderHRFeature(page){
 const d=document.getElementById('hr-'+page+'-view');if(!d)return;
 const pending=hrFeatureNotice('بانتظار ربط ESS الآمن ومراجعة صلاحيات الوصول. لا توجد بيانات حضور أو إجازات فعلية معروضة حاليًا.','Awaiting secure ESS integration and access review. No actual attendance or leave data is displayed yet.');
 if(page==='attendance') d.innerHTML=hrFeatureShell(hrText('الحضور والانصراف','Attendance & departure'),hrText('استيراد السجلات الفعلية من Excel / CSV','Import real attendance records from Excel / CSV'),hrImportUI('attendance'));
 if(page==='leave-balances')d.innerHTML=hrFeatureShell(hrText('أرصدة الإجازات','Leave balances'),hrText('استيراد أرصدة الإجازات الفعلية من Excel / CSV','Import actual leave balances from Excel / CSV'),hrImportUI('leave-balances'));
 if(page==='permissions'){d.innerHTML=hrPermissionPage();hrPermissionInitDate();hrPermissionWatch();}

 if(page==='bradford')d.innerHTML=hrFeatureShell('Bradford Factor',hrText('مؤشر تكرار الغياب: B = S² × D — أداة مراجعة وليست قرارًا تأديبيًا آليًا','Absence frequency indicator: B = S² × D — a review aid, not an automated disciplinary decision'),`<div class="hr-panel mb-5"><p class="text-sm text-slate-300 mb-4">${hrText('حاسبة تجريبية: أدخل عدد فترات الغياب المنفصلة وإجمالي أيام الغياب خلال فترة موحدة (مثل آخر 52 أسبوعًا). لا تُحفظ المدخلات.','Local preview calculator: enter separate absence spells and total absent days for a consistent period (e.g. 52 weeks). Inputs are not saved.')}</p><div class="grid grid-cols-1 md:grid-cols-2 gap-4"><label class="text-sm">${hrText('فترات الغياب (S)','Absence spells (S)')}<input id="bradford-spells" type="number" min="0" step="1" class="hr-feature-input mt-2" placeholder="0" oninput="calculateBradford()"></label><label class="text-sm">${hrText('إجمالي أيام الغياب (D)','Total absent days (D)')}<input id="bradford-days" type="number" min="0" step="1" class="hr-feature-input mt-2" placeholder="0" oninput="calculateBradford()"></label></div><div id="bradford-result" class="mt-5 text-sky-300 font-bold" aria-live="polite">—</div></div>`+hrFeatureNotice('Clear / Action required لا يمكن تحديدهما بمصداقية قبل اعتماد سياسة الشركة وحدود المؤشر، وتصنيف الإجازات المستثناة ومراجعة الحالات الفردية.','Clear / Action required statuses require an approved company policy, thresholds, absence exclusions and individual review.')+pending);
}
function calculateBradford(){
 const s=document.getElementById('bradford-spells'),d=document.getElementById('bradford-days'),out=document.getElementById('bradford-result');if(!s||!d||!out)return;
 if(s.value===''||d.value===''){out.textContent='—';return}
 const spells=Number(s.value),days=Number(d.value);
 if(!Number.isInteger(spells)||!Number.isInteger(days)||spells<0||days<0||(spells===0)!==(days===0)||spells>days){out.textContent=hrText('تحقق من الأرقام: عدد الفترات لا يزيد عن عدد الأيام، والصفر يجب أن يكون في الخانتين.','Check inputs: spells cannot exceed days, and zero must appear in both fields.');return}
 out.textContent=`Bradford Factor = ${spells*spells*days}  (${spells}² × ${days})`;
}

// HR import engine: staging, validation, explicit commit, separate namespace (never alters employee records).
const hrImportState={};
const hrImportColumns={
 'attendance':{code:['code','employee code','employee_code','emp code','employee id','كود الموظف','كود','رقم الموظف','رقم البصمه','رقم البصمة'],date:['date','التاريخ','تاريخ'],time:['time','الوقت','الساعة'],type:['type','movement','direction','الحركة','نوع الحركة','نوع الحركه','الحالة'],timestamp:['timestamp','datetime','date time','التاريخ والوقت','التاريخ والوقت '],source:['source','device','المصدر','الجهاز','الإداره','الإدارة']},
 'leave-balances':{code:['code','employee code','employee_code','emp code','employee id','كود الموظف','كود','رقم الموظف'],entitled:['entitled','total','allowance','الاستحقاق','المستحق','الرصيد الكلي'],used:['used','taken','المستخدم','المستهلك'],remaining:['remaining','balance','المتبقي','الرصيد المتبقي'],year:['year','السنة','العام']}
};
function hrImportUI(type){const isA=type==='attendance';return `<div class="hr-panel mb-5"><h2 class="font-bold text-sky-300 mb-2">${hrText('محرك استيراد Excel','Excel Import Engine')}</h2><p class="text-sm text-slate-300 mb-3">${isA?hrText('الأعمدة المطلوبة: كود الموظف، التاريخ والوقت (أو Timestamp). اختياري: نوع الحركة والمصدر.','Required: employee code, date and time (or timestamp). Optional: type and source.'):hrText('الأعمدة المطلوبة: كود الموظف، الاستحقاق، المستخدم، المتبقي. اختياري: السنة.','Required: employee code, entitled, used, remaining. Optional: year.')}</p><input type="file" id="hr-import-file-${type}" accept=".xlsx,.xls,.csv" class="hr-feature-input" onchange="hrReadImport('${type}',this)"><p class="text-xs text-amber-200 mt-3">${hrText('الملف يمر بمراجعة قبل الحفظ. لن تتغير سجلات الموظفين الأصلية أو أرصدة ESS تلقائيًا.','Review before saving. Original employee records and ESS balances are never modified automatically.')}</p><div id="hr-import-preview-${type}" class="mt-4 text-sm text-slate-300">${hrText('اختر ملفًا لعرض المعاينة','Choose a file to preview')}</div></div><div id="hr-import-saved-${type}" class="hr-panel text-sm text-slate-300">${hrText('تحميل آخر دفعة محفوظة...','Loading latest saved batch...')}</div>`}
function hrNorm(x){return String(x??'').trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[_\-]+/g,' ').replace(/\s+/g,' ')}
function hrEscape(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function hrNum(x){let n=Number(String(x??'').replace(/,/g,''));return Number.isFinite(n)?n:NaN}
function hrDate(x){if(typeof x==='number'&&window.XLSX){let d=XLSX.SSF.parse_date_code(x);return d?`${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`:String(x)}return String(x??'').trim()}
function hrImportRows(type,rows){const aliases=hrImportColumns[type], keys=Object.keys(rows[0]||{}), mapped={};for(let field in aliases){let match=keys.find(k=>aliases[field].some(a=>hrNorm(a)===hrNorm(k)));if(match)mapped[field]=match}
 const missing=(type==='attendance'?['code']:['code','entitled','used','remaining']).filter(k=>!mapped[k]);if(type==='attendance'&&!mapped.timestamp&&!(mapped.date&&mapped.time))missing.push('timestamp OR date+time');if(missing.length)throw Error('Missing columns: '+missing.join(', '));
 let result=[],errors=[];rows.forEach((r,i)=>{let rec={};for(let k in mapped)rec[k]=r[mapped[k]];rec.code=String(rec.code??'').trim();if(type==='attendance' && mapped.code && /بصم/.test(mapped.code)){rec.biometricId=rec.code;}let err='';if(!rec.code)err='Missing employee code';if(type==='attendance'&&!err&&Array.isArray(allEmployees)&&allEmployees.length&&!allEmployees.some(e=>getEmployeeCode(e)===rec.code))err='Employee code '+rec.code+' not found in Portal employee records';if(type==='attendance'){rec.timestamp=String(rec.timestamp??`${hrDate(rec.date)} ${rec.time??''}`).trim();if(!rec.timestamp||rec.timestamp==='undefined')err='Missing date/time';rec.source=String(rec.source||'Excel import');rec.type=String(rec.type||'Unspecified')}else{for(let k of ['entitled','used','remaining'])rec[k]=hrNum(rec[k]);if(['entitled','used','remaining'].some(k=>!Number.isFinite(rec[k])||rec[k]<0))err='Invalid balance';if(!err&&Math.abs(rec.entitled-rec.used-rec.remaining)>0.02)err='Balance mismatch';rec.year=String(rec.year||new Date().getFullYear())}if(err)errors.push(`Row ${i+2}: ${err}`);else result.push(rec)});return {result,errors,mapped};}
async function hrReadImport(type,input){let box=document.getElementById('hr-import-preview-'+type);if(!input.files?.[0])return;let file=input.files[0];if(file.size>5*1024*1024){box.textContent='File exceeds 5 MB';return}if(!window.XLSX){box.textContent='Excel parser unavailable. Check internet connection.';return}try{const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:false});const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''});if(!rows.length)throw Error('Sheet is empty');if(rows.length>3000)throw Error('Maximum 3000 rows per batch');const parsed=hrImportRows(type,rows);hrImportState[type]={records:parsed.result,errors:parsed.errors,filename:file.name};let sample=parsed.result.slice(0,8);box.innerHTML=`<p class="mb-2">${hrText('سجلات صحيحة','Valid rows')}: <b>${parsed.result.length}</b> · ${hrText('أخطاء','Errors')}: <b>${parsed.errors.length}</b></p>${parsed.errors.length?`<div class="text-rose-300 mb-3">${parsed.errors.slice(0,12).map(hrEscape).join('<br>')}</div>`:''}<div style="overflow-x:auto"><table class="hr-feature-table"><thead><tr>${Object.keys(sample[0]||{}).map(k=>`<th>${hrEscape(k)}</th>`).join('')}</tr></thead><tbody>${sample.map(r=>`<tr>${Object.values(r).map(v=>`<td>${hrEscape(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${parsed.result.length&&!parsed.errors.length?`<button class="portal-ghost-btn px-5 py-3 rounded-xl mt-4" onclick="hrCommitImport('${type}')">${hrText('حفظ الدفعة في البورتال بعد التأكيد','Save batch to Portal after confirmation')}</button>`:'<p class="text-amber-200 mt-3">Fix errors before saving.</p>'}`;}catch(e){hrImportState[type]=null;box.textContent='Import error: '+e.message}}
async function hrCommitImport(type){const state=hrImportState[type];if(!state?.records.length||state.errors.length)return;const ok=await lmDialog(hrText('تأكيد حفظ البيانات المستوردة في قاعدة البورتال؟ لن يتم تحديث ESS تلقائيًا.','Save imported data in the Portal? ESS will not be updated automatically.'),true);if(!ok)return;const batch=db.ref('hr_imports/'+type).push();try{await batch.set({filename:state.filename,createdAt:firebase.database.ServerValue.TIMESTAMP,recordCount:state.records.length,records:state.records});await lmDialog(hrText('تم حفظ الدفعة بنجاح','Batch saved successfully'));hrLoadImport(type)}catch(e){await lmDialog('Portal save failed: '+e.message)}}
async function hrLoadImport(type){const box=document.getElementById('hr-import-saved-'+type);if(!box)return;try{let snap=await db.ref('hr_imports/'+type).limitToLast(1).once('value'),items=snap.val();if(!items){box.textContent=hrText('لا توجد دفعات محفوظة بعد','No saved batches yet');return}let batch=Object.values(items)[0];box.innerHTML=`<b>${hrText('آخر دفعة محفوظة','Latest saved batch')}</b><p>${hrEscape(batch.filename)} — ${Number(batch.recordCount)||0} ${hrText('سجل','records')}</p><p class="text-xs text-slate-400">${new Date(batch.createdAt||Date.now()).toLocaleString()}</p>`}catch(e){box.textContent=hrText('تعذر قراءة البيانات: راجع صلاحيات البورتال','Cannot read saved data: check Portal permissions')}}

// Real-data phase: read-only batch inspection and deterministic settlement schedule.
function hrSettlementSchedule(hireDate, asOfYear=new Date().getFullYear()) {
 const m=String(hireDate||'').match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
 if(!m)return null;
 const year=Number(m[1]),month=Number(m[2]),day=Number(m[3]);
 const date=new Date(year,month-1,day);
 if(date.getFullYear()!==year||date.getMonth()!==month-1||date.getDate()!==day)return null;
 const cycle=Math.max(1,Math.floor((asOfYear-year)/3)+1);
 return {hireYear:year,firstSettlement:year+3,lastCompletedSettlement:year+3*Math.max(0,Math.floor((asOfYear-year)/3)),nextSettlement:year+3*cycle,cycleStart:year+3*(cycle-1),cycleEnd:year+3*cycle-1};
}
function hrExtraTools(type){
 if(type==='attendance')return `<div class="hr-panel mb-5"><h2 class="font-bold text-sky-300 mb-2">${hrText('مراجعة سجلات البصمة','Biometric import review')}</h2><p class="text-sm text-slate-300">${hrText('رقم البصمة يساوي كود الموظف في النظام. رقم جهاز البصمة (1–4) هو معرّف الجهاز وليس كود موظف. لا يتم حساب الغياب أو التأخير قبل اعتماد قواعد الشيفتات.','Biometric number equals the employee code. Device number (1–4) identifies the machine, not the employee. Absence and lateness require approved shift rules.')}</p><div id="hr-attendance-summary" class="mt-3 text-sm text-slate-300"></div></div>`;
 return `<div class="hr-panel mb-5"><h2 class="font-bold text-sky-300 mb-3">${hrText('معاينة دورة التسوية الثلاثية','Three-year settlement schedule preview')}</h2><div class="grid grid-cols-1 md:grid-cols-2 gap-3"><label>${hrText('تاريخ التعيين (YYYY-MM-DD)','Hire date (YYYY-MM-DD)')}<input id="hr-settlement-hire" class="hr-feature-input mt-2" type="date" onchange="hrShowSettlement()"></label><label>${hrText('الأجر الشامل (اختياري)','Gross wage (optional)')}<input id="hr-settlement-wage" class="hr-feature-input mt-2" type="number" min="0" step="0.01" oninput="hrShowSettlement()"></label></div><p id="hr-settlement-result" class="mt-3 text-sm text-slate-200">${hrText('أدخل تاريخ التعيين لعرض دورة التسوية. هذه معاينة للمواعيد وليست اعتمادًا لرصيد أو مستحق مالي.','Enter a hire date to preview the schedule. This does not approve balances or payments.')}</p></div>`;
}
function hrShowSettlement(){
 const out=document.getElementById('hr-settlement-result');if(!out)return;
 const x=hrSettlementSchedule(document.getElementById('hr-settlement-hire')?.value);
 if(!x){out.textContent=hrText('اختر تاريخ تعيين صحيحًا','Choose a valid hire date');return}
 out.textContent=hrText(`سنوات الدورة الحالية: ${x.cycleStart}–${x.cycleEnd} | أول تسوية: يناير ${x.firstSettlement} | التسوية القادمة: يناير ${x.nextSettlement}. يتم حساب المبلغ بعد اعتماد الأيام القابلة للصرف والأجر الشامل.`,`Current cycle: ${x.cycleStart}–${x.cycleEnd} | First settlement: January ${x.firstSettlement} | Next settlement: January ${x.nextSettlement}. Payment requires approved eligible days and gross wage.`);
}
async function hrShowImportedData(type){
 const target=document.getElementById('hr-import-records-'+type);if(!target)return;
 try{
  const snap=await db.ref('hr_imports/'+type).limitToLast(1).once('value');const obj=snap.val();
  if(!obj){target.textContent=hrText('لا توجد بيانات مستوردة','No imported data');return}
  const batch=Object.values(obj)[0],records=Object.values(batch.records||{}),valid=records.filter(x=>x&&typeof x==='object');
  const cols=type==='attendance'?['code','timestamp','type','source']:['code','year','entitled','used','remaining'];
  target.innerHTML=`<p class="mb-3">${hrText('سجلات آخر دفعة','Latest batch records')}: ${valid.length} — ${hrEscape(batch.filename||'')}</p><div style="overflow:auto;max-height:360px"><table class="hr-feature-table"><thead><tr>${cols.map(c=>`<th>${hrEscape(c)}</th>`).join('')}</tr></thead><tbody>${valid.slice(0,100).map(r=>`<tr>${cols.map(c=>`<td>${hrEscape(r[c]??'')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="text-xs text-slate-400 mt-2">${hrText('عرض أول 100 سجل فقط. القيم المعروضة بيانات مصدر وليست نتائج حسابية معتمدة.','Showing first 100 records. Source data, not approved calculations.')}</p>`;
 }catch(e){target.textContent=hrText('تعذر قراءة الدفعة: راجع صلاحيات البورتال','Cannot read batch: check Portal permissions')}
}
const _hrFeatureOriginal=renderHRFeature;
renderHRFeature=function(page){_hrFeatureOriginal(page);if(['attendance','leave-balances'].includes(page)){const container=document.getElementById('hr-'+page+'-view');if(container){container.insertAdjacentHTML('beforeend',hrExtraTools(page)+`<div class="hr-panel mt-5"><h2 class="font-bold text-sky-300 mb-3">${hrText('البيانات المستوردة فعليًا','Actual imported records')}</h2><button class="portal-ghost-btn px-4 py-2 rounded-xl mb-3" onclick="hrShowImportedData('${page}')">${hrText('عرض آخر دفعة','View latest batch')}</button><div id="hr-import-records-${page}"></div></div>`)}hrLoadImport(page)}};


// Unified Portal/ESS: one Firebase Auth session, one RTDB. Code 778 is the Portal admin.
const ESS_ADMIN_UID = PORTAL_ADMIN_UID;
const ESS_ADMIN_EMAIL = PORTAL_ADMIN_EMAIL;
const essAuth = portalAuth;
const essDb = db;
const essPaths = [
 ['permission_requests','أذونات','Permissions'],['leave_requests','إجازات','Leaves'],
 ['loan_requests','سلف','Loans'],['mission_requests','مأموريات','Missions'],
 ['suggestions_and_complaints','شكاوى ومقترحات','Feedback'],
 ['attendance_requests','طلبات حضور','Attendance requests']
];
let essRequestUnsubscribers=[];
let essRequestState={};
let essRequestErrors={};
function essEscape(v){return escapeHtml(String(v??''));}
function essStopListeners(){essRequestUnsubscribers.forEach(f=>f());essRequestUnsubscribers=[];}
function essRenderRequestPanel(){
 const panel=document.getElementById('ess-request-panel');if(!panel)return;
 if(!portalIsAdmin()) {essStopListeners();panel.textContent=hrText('هذه الصفحة متاحة للإدارة فقط','Admin only');return;}
 const u=essAuth.currentUser;
 if(!u||u.uid!==ESS_ADMIN_UID){
  essStopListeners();
  panel.innerHTML=`<p class="mb-3">${hrText('لرؤية طلبات ESS سجّل الدخول مرة واحدة بالحساب الإداري المنفصل. لن تتغير جلسة البورتال.','Sign in to the separate ESS admin account to view requests. Your Portal session stays active.')}</p><form id="ess-admin-form" class="flex flex-col gap-3 max-w-md"><input id="ess-admin-email" type="email" readonly value="${ESS_ADMIN_EMAIL}" class="p-3 rounded-lg bg-slate-900 border border-slate-700"><input id="ess-admin-password" type="password" required autocomplete="current-password" placeholder="${hrText('كلمة مرور حساب إدارة ESS','ESS admin password')}" class="p-3 rounded-lg bg-slate-900 border border-slate-700"><button class="px-4 py-3 rounded-lg bg-sky-700" type="submit">${hrText('اتصال آمن بـ ESS','Connect to ESS securely')}</button><p id="ess-auth-error" role="alert" class="text-red-300"></p></form>`;
  panel.querySelector('#ess-admin-form').addEventListener('submit',async e=>{
   e.preventDefault();const password=panel.querySelector('#ess-admin-password').value;
   panel.querySelector('#ess-admin-password').value='';
   try{const c=await essAuth.signInWithEmailAndPassword(ESS_ADMIN_EMAIL,password);
    if(c.user.uid!==ESS_ADMIN_UID){await essAuth.signOut();throw Error('ESS admin UID mismatch');}
    essRenderRequestPanel();
   }catch(err){const p=document.getElementById('ess-auth-error');if(p)p.textContent=hrText('فشل تسجيل الدخول الإداري إلى ESS. تحقق من كلمة المرور والصلاحيات.','ESS admin sign-in failed. Check credentials and permissions.');}
  });return;
 }
 panel.innerHTML=`<div class="flex flex-wrap gap-3 items-center mb-4"><span class="text-emerald-300">${hrText('متصل بحساب إدارة ESS','ESS admin connected')}</span><button id="ess-signout" class="border border-slate-600 px-3 py-1 rounded-lg">${hrText('فصل ESS','Disconnect ESS')}</button></div><div id="ess-requests-content">${hrText('جاري تحميل الطلبات...','Loading requests...')}</div>`;
 panel.querySelector('#ess-signout').onclick=()=>essAuth.signOut();
 essStopListeners();essRequestState={};essRequestErrors={};
 essPaths.forEach(([path])=>{
  const ref=essDb.ref(path);
  const cb=s=>{essRequestState[path]=s.val()||{};delete essRequestErrors[path];essDrawRequests();};
  const err=e=>{essRequestErrors[path]=e.code||e.message;essDrawRequests();};
  ref.on('value',cb,err);essRequestUnsubscribers.push(()=>ref.off('value',cb));
 });
 // No automatic approvals: HR reviews each punch manually.
}
function essDrawRequests(){
 const area=document.getElementById('ess-requests-content');if(!area)return;
 const rows=[];
 essPaths.forEach(([path,ar,en])=>{
  const codes=essRequestState[path]||{};
  Object.entries(codes).forEach(([code,requests])=>{
   if(!requests||typeof requests!=='object')return;
   Object.entries(requests).forEach(([id,req])=>{
    if(!req||typeof req!=='object')return;
    const t=Number(req.timestamp||req.createdAt||0);
    rows.push({type:hrText(ar,en),path,code,id,req,time:t});
   });
  });
 });
 rows.sort((a,b)=>b.time-a.time);
 const errors=Object.entries(essRequestErrors).map(([p,e])=>`${essEscape(p)}: ${essEscape(e)}`).join(' | ');
 const msg=errors?`<p class="text-amber-300 mb-3">${hrText('تعذر قراءة بعض المسارات','Some paths could not be read')}: ${errors}</p>`:'';
 if(!rows.length){area.innerHTML=msg+`<p>${hrText('لا توجد طلبات حاليًا، أو لم تصل بيانات بعد.','No requests yet, or still loading.')}</p>`;return;}
 area.innerHTML=msg+`<div class="ess-command-bar mb-4" role="toolbar" aria-label="${hrText('غرفة التحكم في الطلبات','Requests control room')}">
<div class="ess-command-title"><span>◈ ${hrText('غرفة التحكم | بصمات الموظفين','Control room | Employee punches')}</span><span class="ess-command-count">${hrText('المحدد','Selected')}: <strong id="ess-selected-count">0</strong></span></div>
<div class="ess-command-actions">
<button type="button" class="ess-command-btn ess-command-approve" data-ess-selection-action="APPROVED" disabled>✓ ${hrText('اعتماد المحدد','Approve selected')}</button>
<button type="button" class="ess-command-btn ess-command-hold" data-ess-selection-action="HELD" disabled>◷ ${hrText('تعليق المحدد','Hold selected')}</button>
<button type="button" class="ess-command-btn ess-command-reject" data-ess-selection-action="REJECTED" disabled>✕ ${hrText('رفض المحدد','Reject selected')}</button>
<button type="button" class="ess-command-btn ess-command-delete" id="ess-delete-selected" disabled>▤ ${hrText('حذف اختبارات كود 2','Delete Code 2 tests')}</button>
</div><div class="ess-command-help">${hrText('حدد الطلبات من مربعات الاختيار في الطرف المقابل ثم اختر الإجراء.','Select requests using the checkboxes on the opposite side, then choose an action.')}</div></div><p class="mb-3">${rows.length} ${hrText('طلب','requests')}</p><div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr>${[hrText('النوع','Type'),hrText('الكود','Code'),hrText('الحالة','Status'),hrText('التاريخ','Date'),hrText('التفاصيل','Details'),hrText('إجراء','Action')].map(x=>`<th class="p-2 text-start border-b border-slate-700">${x}</th>`).join('')}<th class="ess-selection-col p-2 border-b border-slate-700"><input type="checkbox" id="ess-select-all" aria-label="${hrText('تحديد كل البصمات الظاهرة','Select all visible punches')}" class="ess-choice"></th></tr></thead><tbody>${rows.slice(0,300).map(r=>{
 const date=r.time?new Date(r.time).toLocaleString(currentLang==='ar'?'ar-EG':'en-GB'):'—';
 const status=r.req.status||r.req.verificationStatus||'—';
 const detail=Object.entries(r.req).filter(([k])=>!['selfieData','code','timestamp','createdAt','status','verificationStatus'].includes(k)).slice(0,8).map(([k,v])=>`${k}: ${typeof v==='object'?'[object]':String(v).slice(0,90)}`).join(' | ');
 const selfie=r.path==='attendance_requests' && typeof r.req.selfieData==='string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.req.selfieData) ? `<button type="button" class="ess-selfie-open" aria-label="${hrText('تكبير صورة التحقق','Enlarge verification photo')}" data-selfie-id="${escapeHtml(r.id)}"><img src="${r.req.selfieData}" alt="${hrText('صورة التحقق','Verification selfie')}" class="ess-selfie-thumb"></button>` : '';
 const review=r.path==='attendance_requests'&&r.req.verificationStatus==='PENDING_REVIEW'&&String(r.code)==='2' ? ['APPROVED','REJECTED','HELD'].map((v,i)=>`<button class="px-2 py-1 rounded bg-slate-700 mr-1" onclick="essReviewAttendance('${r.code}','${r.id}','${v}')">${[hrText('موافقة','Approve'),hrText('رفض','Reject'),hrText('تعليق','Hold')][i]}</button>`).join(' ') : '';
 return `<tr class="border-b border-slate-700/40"><td class="p-2">${essEscape(r.type)}</td><td class="p-2">${essEscape(r.code)}</td><td class="p-2">${essEscape(status)}</td><td class="p-2">${essEscape(date)}</td><td class="p-2">${essEscape(detail)} ${selfie}</td><td class="p-2">${(r.path==='attendance_requests'&&String(r.code)==='2') ? '—' : ( (portalIsAdmin() && essAuth.currentUser?.uid===ESS_ADMIN_UID && r.req.status==='Pending' && r.path!=='attendance_requests' && r.path!=='suggestions_and_complaints' ? `<button class="px-2 py-1 bg-emerald-700 rounded" onclick="essDecide('${r.path}','${essEscape(r.code)}','${essEscape(r.id)}','Approved')">${hrText('موافقة','Approve')}</button> <button class="px-2 py-1 bg-red-800 rounded" onclick="essDecide('${r.path}','${essEscape(r.code)}','${essEscape(r.id)}','Rejected')">${hrText('رفض','Reject')}</button>` : '—'))}</td><td class="ess-selection-col p-2">${r.path==='attendance_requests'&&/^\d+$/.test(r.code)&&/^[-\w]+$/.test(r.id)&&portalIsAdmin()&&(r.code==='2'||['PENDING_REVIEW','HELD'].includes(r.req.verificationStatus))?`<input type="checkbox" class="ess-pilot-check ess-choice" value="${escapeHtml(r.code+':'+r.id)}" aria-label="${hrText('تحديد الطلب','Select request')} ${escapeHtml(r.id)}">`:''}</td></tr>`;
 }).join('')}</tbody></table></div>`;
 essUpdateSelectionUI();
}
const essSelectedPilotIds = new Set();
function essUpdateSelectionUI(){
 const area=document.getElementById('ess-requests-content');
 if(!area)return;
 const checks=[...area.querySelectorAll('.ess-pilot-check')];
 const visible=new Set(checks.map(x=>x.value));
 for(const id of [...essSelectedPilotIds])if(!visible.has(id))essSelectedPilotIds.delete(id);
 checks.forEach(x=>x.checked=essSelectedPilotIds.has(x.value));
 const counter=area.querySelector('#ess-selected-count');
 if(counter)counter.textContent=String(essSelectedPilotIds.size);
 const del=area.querySelector('#ess-delete-selected');
 if(del)del.disabled=essSelectedPilotIds.size===0||[...essSelectedPilotIds].some(key=>!key.startsWith('2:'));
 area.querySelectorAll('[data-ess-selection-action]').forEach(b=>b.disabled=essSelectedPilotIds.size===0);
 const all=area.querySelector('#ess-select-all');
 if(all){all.checked=checks.length>0&&checks.every(x=>x.checked);all.indeterminate=checks.some(x=>x.checked)&&!all.checked;}
}
document.addEventListener('change',event=>{
 if(event.target.matches?.('.ess-pilot-check')){
  if(event.target.checked)essSelectedPilotIds.add(event.target.value);else essSelectedPilotIds.delete(event.target.value);
  essUpdateSelectionUI();
 }else if(event.target.matches?.('#ess-select-all')){
  document.querySelectorAll('#ess-requests-content .ess-pilot-check').forEach(x=>{
   x.checked=event.target.checked;
   if(x.checked)essSelectedPilotIds.add(x.value);else essSelectedPilotIds.delete(x.value);
  });
  essUpdateSelectionUI();
 }
});
essAuth.onAuthStateChanged(()=>{if(document.getElementById('ess-request-panel'))essRenderRequestPanel();else essStopListeners();});

async function essDecide(path,code,id,status){
 if(!portalIsAdmin()||essAuth.currentUser?.uid!==ESS_ADMIN_UID) return await lmDialog('غير مصرح');
 if(!['permission_requests','leave_requests','loan_requests','mission_requests'].includes(path)||!['Approved','Rejected'].includes(status)||!/^\d+$/.test(code)||!/^[\w-]+$/.test(id))return;
 if(path==='leave_requests'){const source=(await db.ref(path+'/'+code+'/'+id).once('value')).val();if(await lmDirectorNeedsReview(path,code,source))return lmLeaveReqDecide(code,id,status);}
 if(!await lmDialog(status==='Approved'?'تأكيد الموافقة؟':'تأكيد الرفض؟',true))return;
 const ref=essDb.ref(path+'/'+code+'/'+id);
 try{
  const s=await ref.once('value');if(s.val()?.status!=='Pending')throw Error('الطلب لم يعد معلقًا');
 await lmDirectorHRGate(path,code,id,s.val(),status);
  await essDb.ref().update({[path+'/'+code+'/'+id+'/status']:status,[path+'/'+code+'/'+id+'/reviewedAt']:firebase.database.ServerValue.TIMESTAMP,[path+'/'+code+'/'+id+'/reviewedBy']:ESS_ADMIN_UID});
  try {await essDb.ref('notifications/'+code).push({title:status==='Approved'?'تمت الموافقة على الطلب':'تم رفض الطلب',body:'حالة طلبك ('+path+') أصبحت '+status,createdAt:firebase.database.ServerValue.TIMESTAMP,senderUid:ESS_ADMIN_UID});await lmDialog('تم تسجيل القرار وإرسال الإشعار');}catch(notifyError){await lmDialog('تم تسجيل القرار، لكن إرسال الإشعار فشل: '+(notifyError.code||notifyError.message));}
 }catch(e){await lmDialog('تعذر تسجيل القرار أو إرسال الإشعار: '+(e.code||e.message));console.error(e)}
}
async function essSendNotification(){
 if(!portalIsAdmin()||essAuth.currentUser?.uid!==ESS_ADMIN_UID)return;
 const code=document.getElementById('ess-notify-code')?.value.trim(),title=document.getElementById('ess-notify-title')?.value.trim(),body=document.getElementById('ess-notify-body')?.value.trim();
 if(!/^(2|102)$/.test(code)||!title||!body||title.length>120||body.length>1000)return await lmDialog('الكود المسموح حاليًا 2 أو 102، والعنوان والرسالة مطلوبان');
 try{await essDb.ref('notifications/'+code).push({title,body,createdAt:firebase.database.ServerValue.TIMESTAMP,senderUid:ESS_ADMIN_UID});await lmDialog('تم إرسال الإشعار')}catch(e){await lmDialog('فشل إرسال الإشعار: '+(e.code||e.message))}
}


// Branded dark dialog; avoids browser alert/confirm windows.
function lmDialog(message,ask=false){
 return new Promise(resolve=>{
  const lang=currentLang==='en'?'en':'ar';
  const overlay=document.createElement('dialog');const previous=document.activeElement;
  overlay.style.cssText='position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;box-sizing:border-box;background:rgba(2,6,23,.84);display:grid;place-items:center;padding:20px';
  const card=document.createElement('div');
  card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');
  card.setAttribute('aria-label',lang==='ar'?'رسالة النظام':'System message');
  card.dir=lang==='ar'?'rtl':'ltr';
  card.style.cssText='width:min(420px,95vw);padding:24px;border-radius:20px;background:#101d35;color:#e2e8f0;border:1px solid #24547c;box-shadow:0 20px 60px #0009;text-align:center;font-family:inherit';
  const msg=document.createElement('div');msg.style.cssText='line-height:1.8;white-space:pre-wrap;margin-bottom:22px;overflow-wrap:anywhere';
  msg.textContent=message;
  const row=document.createElement('div');row.style.cssText='display:flex;justify-content:center;gap:12px';
  const close=(result)=>{document.removeEventListener('keydown',onKey,true);overlay.close();overlay.remove();if(previous?.isConnected)previous.focus();resolve(result)};
  const onKey=(event)=>{if(event.key==='Escape'){if(document.querySelector('dialog[open]:last-of-type')!==overlay)return;event.preventDefault();event.stopImmediatePropagation();close(false)}};
  document.addEventListener('keydown',onKey,true);
  function add(label,result,color){const button=document.createElement('button');button.type='button';button.textContent=label;button.style.cssText='padding:11px 22px;border-radius:12px;border:0;background:'+color+';color:white;font-weight:700;cursor:pointer';button.onclick=()=>close(result);row.append(button);return button}
  if(ask)add(lang==='ar'?'إلغاء':'Cancel',false,'#475569');
  const primary=add(ask?(lang==='ar'?'تأكيد':'Confirm'):(lang==='ar'?'حسنًا':'OK'),true,'#167bb7');
  card.append(msg,row);overlay.append(card);document.body.append(overlay);overlay.addEventListener('cancel',event=>{event.preventDefault();close(false)});overlay.showModal();primary.focus();
 });
}

// Notification audience preview only. Actual sends must use an authenticated trusted backend.
function hrNotificationAudienceChanged(){
 const target=document.getElementById('hr-notify-target')?.value;
 const el=document.getElementById('hr-notify-target-fields');if(!el)return;
 const opts=[...new Set(allEmployees.map(e=>String(getEmployeeDept(e)||'').trim()).filter(x=>x&&x!=='--'))].sort();
 if(target!=='employees')hrSelectedNotificationCodes.clear();
 if(target==='department')el.innerHTML='<label class="block text-sm mb-1">'+hrText('الإدارة','Department')+'</label><select id="hr-notify-department" class="w-full p-3 rounded-xl bg-slate-900 border border-sky-500/30">'+opts.map((x,i)=>'<option value="'+i+'">'+escapeHtml(x)+'</option>').join('')+'</select>';
 else if(target==='employees')el.innerHTML='<label class="block text-sm mb-1">'+hrText('بحث واختيار الموظفين','Search and select employees')+'</label><input id="hr-notify-search" oninput="hrFilterNotificationEmployees()" class="w-full p-3 rounded-xl bg-slate-900 border border-sky-500/30 mb-2" placeholder="'+hrText('الاسم أو الكود','Name or code')+'"><div id="hr-notify-employee-list" class="max-h-52 overflow-auto border border-slate-700 rounded-xl p-2"></div>',hrFilterNotificationEmployees();
 else el.innerHTML='';
 const p=document.getElementById('hr-notify-preview');if(p)p.replaceChildren();
}
let hrSelectedNotificationCodes=new Set();
function hrFilterNotificationEmployees(){
 const area=document.getElementById('hr-notify-employee-list');if(!area)return;
 const checked=hrSelectedNotificationCodes;
 const q=String(document.getElementById('hr-notify-search')?.value||'').toLocaleLowerCase();
 const employees=allEmployees.filter(e=>String(getEmployeeCode(e)).includes(q)||String(getEmployeeName(e)).toLocaleLowerCase().includes(q)).slice(0,150);
 area.innerHTML=employees.map(e=>{const code=getEmployeeCode(e);return '<label class="flex items-center gap-2 p-1 text-sm"><input class="hr-recipient-checkbox" type="checkbox" value="'+escapeHtml(code)+'" '+(checked.has(code)?'checked':'')+'><span>'+escapeHtml(getEmployeeName(e))+' — '+escapeHtml(code)+'</span></label>'}).join('')||hrText('لا توجد نتائج','No results');
 area.querySelectorAll('.hr-recipient-checkbox').forEach(el=>el.addEventListener('change',()=>{if(el.checked)hrSelectedNotificationCodes.add(el.value);else hrSelectedNotificationCodes.delete(el.value);}));
}
function hrPreviewNotification(){
 const area=document.getElementById('hr-notify-preview');if(!area)return;
 const title=String(document.getElementById('hr-notify-title')?.value||'').trim(),body=String(document.getElementById('hr-notify-body')?.value||'').trim();
 if(!title||!body){area.textContent=hrText('أدخل العنوان والرسالة أولًا.','Enter title and message first.');return;}
 const target=document.getElementById('hr-notify-target')?.value;
 let recipients=[];
 if(target==='all')recipients=allEmployees;
 else if(target==='department'){
 const opts=[...new Set(allEmployees.map(e=>String(getEmployeeDept(e)||'').trim()).filter(x=>x&&x!=='--'))].sort();const dept=opts[Number(document.getElementById('hr-notify-department')?.value)];recipients=allEmployees.filter(e=>String(getEmployeeDept(e)||'').trim()===dept);
 }else{recipients=allEmployees.filter(e=>hrSelectedNotificationCodes.has(getEmployeeCode(e)));}
 const ack=!!document.getElementById('hr-notify-ack')?.checked;
 area.replaceChildren();const p=document.createElement('p');p.className='p-3 rounded-xl border border-sky-500/30 bg-slate-900/50';p.textContent=hrText('معاينة فقط — ','Preview only — ')+recipients.length+' '+hrText('موظف من بيانات البورتال. الإقرار: ','employees from portal data. Acknowledgement: ')+(ack?hrText('مطلوب','Required'):hrText('غير مطلوب','Not required'))+'. '+hrText('لا يُفترض أن لديهم جميعًا حساب ESS أو اشتراك Push.','Not all necessarily have ESS accounts or push subscriptions.');area.appendChild(p);
}


// Spark-only internal delivery: ESS admin Firebase Auth, no FCM server secrets.
// Pilot restricted to codes 2 and 102. This is NOT background push.
async function hrSendNotification(){
 const title=String(document.getElementById('hr-notify-title')?.value||'').trim();
 const body=String(document.getElementById('hr-notify-body')?.value||'').trim();
 const target=document.getElementById('hr-notify-target')?.value;
 if(!title||!body||title.length>120||body.length>1000)return lmDialog(hrText('أدخل عنوانًا ورسالة صالحين','Enter a valid title and message'));
 if(!portalIsAdmin()||!portalAuth.currentUser)return lmDialog(hrText('غير مصرح بالإرسال','Not authorized'));
 if(essAuth.currentUser?.uid!==ESS_ADMIN_UID)return lmDialog(hrText('اربط حساب إدارة ESS أولًا من لوحة الطلبات','Connect the ESS admin account from the requests panel first'));
 let recipients=[];
 if(target==='all')recipients=allEmployees;
 else if(target==='department'){
  const opts=[...new Set(allEmployees.map(e=>String(getEmployeeDept(e)||'').trim()).filter(x=>x&&x!=='--'))].sort();
  const dept=opts[Number(document.getElementById('hr-notify-department')?.value)]||'';
  if(!dept)return lmDialog(hrText('اختر الإدارة','Select department'));
  recipients=allEmployees.filter(e=>String(getEmployeeDept(e)||'').trim()===dept);
 }else if(target==='employees')recipients=allEmployees.filter(e=>hrSelectedNotificationCodes.has(String(getEmployeeCode(e))));
 else return lmDialog('Invalid target');
 const codes=[...new Set(recipients.map(e=>String(getEmployeeCode(e)||'').trim()).filter(Boolean))];
 if(!codes.length)return lmDialog(hrText('لا يوجد مستلمون','No recipients'));
 const pilot=['2','102'];
 if(codes.some(c=>!pilot.includes(c)))return lmDialog(hrText('مرحلة الاختبار تسمح بالكودين 2 و102 فقط. اخترهما من الموظفين المحددين.','Pilot only permits codes 2 and 102. Select specific employees.'));
 const ack=!!document.getElementById('hr-notify-ack')?.checked;
 const ok=await lmDialog(hrText('تأكيد إرسال إشعار داخلي إلى ','Confirm internal message to ')+codes.join(', ')+' ؟',true);
 if(!ok)return;
 const btn=document.getElementById('hr-notify-send');if(btn)btn.disabled=true;
 try{
  const senderUid=portalAuth.currentUser.uid;
  const essUid=essAuth.currentUser.uid;
  const batchId=essDb.ref('notification_audit').push().key;
  const msg={title,body,requiresAcknowledgement:ack,createdAt:firebase.database.ServerValue.TIMESTAMP,senderUid:essUid,portalSenderUid:senderUid,batchId};
  const updates={};
  for(const code of codes)updates['notifications/'+code+'/'+batchId]=msg;
  updates['notification_audit/'+batchId]={title,body,requiresAcknowledgement:ack,createdAt:firebase.database.ServerValue.TIMESTAMP,senderUid:essUid,portalSenderUid:senderUid,recipientCodes:codes,recipientCount:codes.length};
  await essDb.ref().update(updates);
  await lmDialog(hrText('تم حفظ الإشعار داخل ESS بنجاح لـ ','Internal ESS message saved for ')+codes.length+hrText(' موظف. لا يتضمن إرسال Push والهاتف مقفول.',' employees. No background push was sent.'));
 }catch(e){await lmDialog(hrText('فشل الإرسال: ','Sending failed: ')+(e.code||e.message));}
 finally{if(btn)btn.disabled=false;}
}

// CODE 2 PILOT: append-only payroll-grade approved event ledger. No writes to legacy attendance.
const ESS_ATTENDANCE_PILOT_CODES=new Set(['2']);
const ESS_PILOT_TTL=86400000;
let essPilotSweepRunning=false;
function essPilotReady(){return portalIsAdmin() && essAuth.currentUser?.uid===ESS_ADMIN_UID;}
function essCairoDay(ts){const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(ts));const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}`;}
// Idempotent repair: a previously approved request is still copied to the immutable ledger.
async function essFinalizeApproved(code,id){
 if(!essPilotReady()||!/^\d+$/.test(String(code))||!/^[-\w]+$/.test(id))throw Error('UNAUTHORIZED');
 const r=(await essDb.ref('attendance_requests/'+code+'/'+id).once('value')).val();
 if(!r||r.verificationStatus!=='APPROVED')throw Error('NOT_APPROVED');
 const ts=Number(r.createdAt);
 if(!Number.isFinite(ts)||ts<=0||!['IN','OUT'].includes(r.punchType))throw Error('INVALID_REQUEST');
 const event={requestId:id,code:String(code),punchType:r.punchType,punchTimestamp:ts,dayKey:essCairoDay(ts),decisionMethod:r.decisionMethod,reviewedBy:r.reviewedBy,reviewedAt:r.reviewedAt};
 let out;try{out=await essDb.ref('approved_attendance/'+code+'/'+id).transaction(old=>old===null?event:undefined,undefined,false);}catch(e){console.error('[ESS] LEDGER_WRITE_DENIED',{path:'approved_attendance/'+code+'/'+id,requestId:id,uid:essAuth.currentUser?.uid,event},e);throw Error('LEDGER_WRITE: '+(e.code||e.message));}
 return out.committed||out.snapshot.exists();
}
const essDecisionReasons={
 REJECTED:[['FACE_MISMATCH','الصورة لا تطابق الموظف','Photo does not match employee'],['PHOTO_UNCLEAR','الصورة غير واضحة','Photo is unclear'],['OUTSIDE_GEOFENCE','خارج نطاق العمل المسموح','Outside permitted work zone'],['GPS_UNVERIFIED','تعذر التحقق من الموقع','Location could not be verified'],['DUPLICATE','بصمة مكررة','Duplicate punch'],['INVALID_TIME','تاريخ أو وقت غير صحيح','Invalid timestamp'],['INCOMPLETE_EVIDENCE','بيانات التحقق غير مكتملة','Incomplete evidence'],['OTHER','سبب آخر','Other']],
 HELD:[['REVIEW_PHOTO','بانتظار مراجعة الصورة','Awaiting photo review'],['REVIEW_GPS','بانتظار مراجعة الموقع','Awaiting location review'],['EMPLOYEE_CLARIFICATION','بانتظار توضيح الموظف','Awaiting employee clarification'],['OTHER','سبب آخر','Other']]
};
function essReasonDialog(decision,count){
 return new Promise(resolve=>{
  const overlay=document.createElement('div');overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#020617d9;display:grid;place-items:center;padding:18px';
  const card=document.createElement('div');card.style.cssText='width:min(480px,95vw);background:#101d35;border:1px solid #316083;border-radius:18px;padding:22px;color:#e2e8f0;box-shadow:0 20px 50px #000a;direction:'+(currentLang==='ar'?'rtl':'ltr');card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');
  const title=document.createElement('h3');title.textContent=(decision==='REJECTED'?hrText('سبب الرفض','Rejection reason'):hrText('سبب التعليق','Hold reason'))+' ('+count+')';title.style.cssText='font-weight:800;font-size:20px;margin-bottom:12px';
  const select=document.createElement('select');select.style.cssText='width:100%;background:#172b46;border:1px solid #48708d;border-radius:10px;padding:12px;color:white;margin-bottom:12px';
  const options=essDecisionReasons[decision];options.forEach(([code,ar,en])=>{const o=document.createElement('option');o.value=code;o.textContent=hrText(ar,en);select.appendChild(o)});
  const note=document.createElement('textarea');note.placeholder=hrText('ملاحظات إضافية (إلزامية عند اختيار سبب آخر)','Additional notes (required for Other)');note.style.cssText='width:100%;min-height:80px;padding:10px;background:#172b46;color:white;border:1px solid #48708d;border-radius:10px;margin-bottom:12px';
  const err=document.createElement('p');err.style.cssText='color:#fda4af;font-size:13px';
  const actions=document.createElement('div');actions.style.cssText='display:flex;gap:10px;margin-top:15px';
  const cancel=document.createElement('button');cancel.textContent=hrText('إلغاء','Cancel');const ok=document.createElement('button');ok.textContent=hrText('تأكيد القرار','Confirm decision');
  for(const b of [cancel,ok])b.style.cssText='border-radius:10px;padding:10px 16px;color:white;background:#24547c';
  const finish=v=>{overlay.remove();document.removeEventListener('keydown',key,true);resolve(v)};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();finish(null)}};document.addEventListener('keydown',key,true);
  cancel.onclick=()=>finish(null);ok.onclick=()=>{const reason=options.find(x=>x[0]===select.value);const extra=note.value.trim();if(select.value==='OTHER'&&extra.length<5){err.textContent=hrText('اكتب توضيحًا لا يقل عن 5 حروف','Please explain in at least 5 characters');return}finish(reason[0]+': '+hrText(reason[1],reason[2])+(extra?' — '+extra:''))};
  actions.append(cancel,ok);card.append(title,select,note,err,actions);overlay.append(card);document.body.append(overlay);select.focus();
 });
}
async function essAttendanceDecision(code,id,decision,auto=false,reason=""){
 if(!essPilotReady()||!/^\d+$/.test(String(code))||!/^[-\w]+$/.test(id))throw Error('UNAUTHORIZED');
 if(!['APPROVED','REJECTED','HELD'].includes(decision))throw Error('INVALID_DECISION');
 if((decision==='REJECTED'||decision==='HELD')&&!reason.trim())throw Error('DECISION_REASON_REQUIRED');
 const ref=essDb.ref('attendance_requests/'+code+'/'+id);
 // Use server time offset for UI expiry estimate; the DB rules also enforce auto timing.
 const offsetSnap=await essDb.ref('.info/serverTimeOffset').once('value');
 const serverNow=Date.now()+Number(offsetSnap.val()||0);
 let result;try{result=await ref.transaction(old=>{
  if(!old||!(old.verificationStatus==='PENDING_REVIEW'||(!auto&&old.verificationStatus==='HELD'&&decision!=='HELD')))return;
  if(auto&&(decision!=='APPROVED'||serverNow-Number(old.createdAt||0)<ESS_PILOT_TTL))return;
  return {...old,verificationStatus:decision,decisionMethod:auto?'AUTO_24H':'MANUAL',reviewedBy:ESS_ADMIN_UID,reviewedAt:firebase.database.ServerValue.TIMESTAMP,...(decision==='REJECTED'||decision==='HELD'?{decisionReason:reason}:{})};
 },undefined,false);}catch(e){console.error('[ESS] REQUEST_UPDATE_DENIED',{path:'attendance_requests/'+code+'/'+id,requestId:id,uid:essAuth.currentUser?.uid,decision},e);throw Error('REQUEST_UPDATE: '+(e.code||e.message));}
 if(!result.committed)return false;
 if(decision==='APPROVED')await essFinalizeApproved(code,id);
 return true;
}
async function essPilotSweep(){

 if(essPilotSweepRunning||!essPilotReady())return;
 essPilotSweepRunning=true;
 try{
  const offset=Number((await essDb.ref('.info/serverTimeOffset').once('value')).val()||0);
  const serverNow=Date.now()+offset;
  const snap=await essDb.ref('attendance_requests').once('value');
  for(const [code,requests] of Object.entries(snap.val()||{})){
  if(!/^\d+$/.test(code))continue;
  for(const [id,r] of Object.entries(requests||{})){
   if(!/^[-\w]+$/.test(id)||String(r?.code)!==code)continue;
   try{
   if(!r||!Number.isFinite(Number(r.createdAt)))continue;
   const expired=serverNow-Number(r.createdAt)>=ESS_PILOT_TTL;
   if(expired&&r.verificationStatus==='PENDING_REVIEW'&&r.cameraCaptured===true&&r.faceMatchVerified===false&&r.location&&Number.isFinite(Number(r.location.lat))&&Number.isFinite(Number(r.location.lng))&&['IN','OUT'].includes(r.punchType)){
    try{await essAttendanceDecision(code,id,'APPROVED',true);}catch(e){console.warn('Auto approval failed',id,e);}
   }
   const fresh=(await essDb.ref('attendance_requests/'+code+'/'+id).once('value')).val();
   if(fresh?.verificationStatus==='APPROVED'){
    try{await essFinalizeApproved(code,id);}catch(e){console.error('LEDGER REPAIR REQUIRED',id,e);}
   }
   // Do not remove held evidence; rejected/approved evidence expires after 24h.
   if(expired&&['APPROVED','REJECTED'].includes(fresh?.verificationStatus)&&fresh?.selfieData){
    try{await essDb.ref('attendance_requests/'+code+'/'+id+'/selfieData').remove();}catch(e){console.warn('Evidence cleanup failed',id,e);}
   }
   }catch(e){console.error('ESS sweep request failed',code,id,e);}
  }
  }
 }finally{essPilotSweepRunning=false;}
}
// TEST ONLY: administrator resets one Code 2 attendance request and its derived ledger event.
// A durable audit is written first; deletion is deliberately NOT available for legacy attendance.
// Code 2 pilot: return structured results instead of silently swallowing Firebase failures.
async function essDeletePilotRequest(id,alreadyConfirmed=false){
 let stage='VALIDATE';
 const result=(ok,reason='')=>({ok,id,stage,reason});
 if(!/^[-\w]+$/.test(id))return result(false,'INVALID_ID');
 if(!essPilotReady()){
  if(!alreadyConfirmed)await lmDialog(hrText('يلزم اتصال إدارة ESS أولًا.','ESS admin sign-in required.'));
  return result(false,'ESS_ADMIN_NOT_CONNECTED');
 }
 const requestRef=essDb.ref('attendance_requests/2/'+id);
 const ledgerRef=essDb.ref('approved_attendance/2/'+id);
 try{
  stage='READ_REQUEST_AND_LEDGER';
  const [requestSnap,ledgerSnap]=await Promise.all([requestRef.once('value'),ledgerRef.once('value')]);
  const request=requestSnap.val();
  if(!request)return result(false,'REQUEST_NOT_FOUND');
  const expected=String(request.punchType||'');
  if(!alreadyConfirmed && !await essConfirmDelete([id]))return result(false,'CANCELLED');
  stage='RECHECK_REQUEST';
  const fresh=(await requestRef.once('value')).val();
  // Normalize optional legacy fields; do not mistake missing punchType for a changed request.
  // Check immutable identity fields, not mutable review status / evidence cleanup.
  if(!fresh)throw Error('REQUEST_REMOVED_DURING_DELETE');
  const sameCreatedAt=String(fresh.createdAt??'')===String(request.createdAt??'');
  const samePunchType=String(fresh.punchType??'')===String(request.punchType??'');
  const sameCode=String(fresh.code??'')===String(request.code??'');
  if(!sameCreatedAt||!samePunchType||!sameCode){
   console.warn('[CODE2] DELETE_RECHECK_MISMATCH',{id,sameCreatedAt,samePunchType,sameCode});
   throw Error('REQUEST_CHANGED_IDENTITY');
  }
  stage='WRITE_AUDIT';
  const auditRef=essDb.ref('pilot_deletion_audit/2').push();
  await auditRef.set({adminUid:ESS_ADMIN_UID,deletedAt:firebase.database.ServerValue.TIMESTAMP,code:'2',requestId:id,reason:'PILOT_RESET',punchType:expected||'UNKNOWN',verificationStatus:String(fresh.verificationStatus||'UNKNOWN'),hadLedger:ledgerSnap.exists()});
  stage='DELETE_LEDGER';
  if(ledgerSnap.exists())await ledgerRef.remove();
  stage='DELETE_REQUEST';
  await requestRef.remove();
  stage='DONE';
  return result(true);
 }catch(e){
  const reason=String(e.code||e.message||'UNKNOWN_ERROR');
  console.error('[CODE2] PILOT_DELETE_FAILED',{id,stage,reason},e);
  return result(false,reason);
 }
}

function essConfirmDelete(ids){
 return new Promise(resolve=>{
  const overlay=document.createElement('div');
  overlay.setAttribute('role','presentation');
  overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:rgba(2,6,23,.84);display:grid;place-items:center;padding:20px';
  const card=document.createElement('div');
  card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-label',hrText('تأكيد حذف الاختبار','Confirm test deletion'));
  card.style.cssText='width:min(460px,95vw);padding:26px;border-radius:20px;background:#101d35;color:#e2e8f0;border:1px solid #24547c;box-shadow:0 20px 60px #0009;text-align:center;direction:'+(currentLang==='ar'?'rtl':'ltr')+';font-family:inherit';
  const title=document.createElement('h3');title.textContent=hrText('تأكيد حذف بصمات الاختبار','Confirm deletion of test punches');title.style.cssText='font-size:20px;font-weight:800;margin-bottom:12px;color:#fda4af';
  const detail=document.createElement('p');detail.textContent=hrText('سيتم حذف ','Delete ')+ids.length+hrText(' طلب للكود 2 مع سجلات الاعتماد المرتبطة، وتسجيل عمليات الحذف في سجل التدقيق. لا يمكن التراجع.',' Code 2 request(s) and linked ledger entries. Deletions are audited and cannot be undone.');
  detail.style.cssText='line-height:1.8;margin-bottom:20px';
  const actions=document.createElement('div');actions.style.cssText='display:flex;gap:12px;justify-content:center';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent=hrText('إلغاء','Cancel');
  const confirm=document.createElement('button');confirm.type='button';confirm.textContent=hrText('تأكيد الحذف','Confirm delete');
  for(const b of [cancel,confirm])b.style.cssText='padding:11px 20px;border-radius:12px;border:0;color:white;font-weight:700;cursor:pointer';
  cancel.style.background='#475569';confirm.style.background='#be123c';
  const close=result=>{overlay.remove();document.removeEventListener('keydown',onKey,true);resolve(result)};
  const onKey=e=>{if(e.key==='Escape'){e.preventDefault();close(false)}};
  document.addEventListener('keydown',onKey,true);
  cancel.onclick=()=>close(false);confirm.onclick=()=>close(true);
  actions.append(cancel,confirm);card.append(title,detail,actions);overlay.append(card);document.body.append(overlay);cancel.focus();
 });
}
let essDeletingBatch=false;
async function essDeleteSelectedPilot(){
 if(essDeletingBatch)return;
 const keys=[...essSelectedPilotIds];
 if(!keys.length||keys.some(key=>!/^2:[-\w]+$/.test(key)))return;
 const ids=keys.map(key=>key.slice(2));
 if(!essPilotReady()){await lmDialog(hrText('اتصل بحساب إدارة ESS أولًا.','Sign in with the ESS admin account first.'));return;}
 if(!await essConfirmDelete(ids))return;
 essDeletingBatch=true;
 const results=[];
 try{
  for(const id of ids){
   const outcome=await essDeletePilotRequest(id,true);
   results.push(outcome);
   if(outcome.ok)essSelectedPilotIds.delete('2:'+id);
  }
  const ok=results.filter(x=>x.ok).length;
  const failed=results.filter(x=>!x.ok);
  console.table(results);
  const summary=hrText('تم الحذف: ','Deleted: ')+ok+hrText(' | فشل: ',' | Failed: ')+failed.length;
  if(failed.length){
   await essShowDeletionReport(summary,failed);
  }else await lmDialog(summary);
  if(typeof essRenderRequestPanel==='function')essRenderRequestPanel();
 }finally{essDeletingBatch=false}
}
function essShowDeletionReport(summary,failed){
 return new Promise(resolve=>{
  const overlay=document.createElement('div');
  overlay.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#020617d9;display:grid;place-items:center;padding:16px';
  const panel=document.createElement('section');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
  panel.style.cssText='width:min(680px,96vw);max-height:85vh;overflow:auto;background:#101d35;color:#e2e8f0;border:1px solid #24547c;border-radius:18px;padding:24px;box-shadow:0 24px 65px #000a;direction:'+(currentLang==='ar'?'rtl':'ltr');
  const title=document.createElement('h3');title.textContent=summary;title.style.cssText='font-weight:800;font-size:19px;margin-bottom:14px';panel.append(title);
  const note=document.createElement('p');note.textContent=hrText('تفاصيل الطلبات التي لم تُحذف. لم تتم إعادة محاولة الحذف تلقائيًا.','Failed requests. No automatic retry was attempted.');note.style.cssText='color:#a8c1d8;margin-bottom:12px';panel.append(note);
  const list=document.createElement('div');list.style.cssText='display:grid;gap:8px;max-height:45vh;overflow:auto';
  failed.forEach(x=>{const row=document.createElement('div');row.style.cssText='background:#1b2e47;border:1px solid #34526e;border-radius:9px;padding:10px;overflow-wrap:anywhere';
   const id=document.createElement('strong');id.textContent=x.id;const detail=document.createElement('div');detail.textContent=x.stage+' — '+x.reason;detail.style.cssText='font:12px monospace;color:#fda4af;margin-top:4px';row.append(id,detail);list.append(row)});panel.append(list);
  const actions=document.createElement('div');actions.style.cssText='display:flex;gap:10px;margin-top:18px;justify-content:center';
  const copy=document.createElement('button');copy.type='button';copy.textContent=hrText('نسخ التقرير','Copy report');
  const close=document.createElement('button');close.type='button';close.textContent=hrText('حسنًا','OK');
  [copy,close].forEach(b=>b.style.cssText='background:#1678b6;color:white;border:0;border-radius:9px;padding:10px 18px;cursor:pointer');
  copy.onclick=async()=>{const content=summary+'\n'+failed.map(x=>x.id+' | '+x.stage+' | '+x.reason).join('\n');try{await navigator.clipboard.writeText(content)}catch(e){console.warn('Clipboard unavailable',e)}};
  const done=()=>{document.removeEventListener('keydown',onKey,true);overlay.remove();resolve()};
  const onKey=e=>{if(e.key==='Escape'){e.preventDefault();done()}};
  document.addEventListener('keydown',onKey,true);close.onclick=done;
  actions.append(copy,close);panel.append(actions);overlay.append(panel);document.body.append(overlay);close.focus();
 });
}

document.addEventListener('click',event=>{
 if(event.target.closest?.('#ess-delete-selected')){event.preventDefault();essDeleteSelectedPilot();}
});
document.addEventListener('click',event=>{
 const btn=event.target.closest?.('.ess-pilot-delete');
 if(!btn)return;
 event.preventDefault();
 const id=btn.getAttribute('data-request-id');
 if(id)essDeletePilotRequest(id).then(outcome=>{if(outcome.ok){essSelectedPilotIds.delete('2:'+id);lmDialog(hrText('تم حذف بصمة الاختبار.','Test punch deleted.')).then(()=>essRenderRequestPanel());}else if(outcome.reason!=='CANCELLED')essShowDeletionReport(hrText('تعذر حذف الطلب','Request deletion failed'),[outcome]);});
});
async function essReviewAttendance(code,id,decision){
 const reason=decision==='REJECTED'||decision==='HELD'?await essReasonDialog(decision,1):'';
 if((decision==='REJECTED'||decision==='HELD')&&!reason)return;
 if(!await lmDialog(hrText('تأكيد القرار؟','Confirm decision?'),true))return;
 try{const done=await essAttendanceDecision(code,id,decision,false,reason);await lmDialog(done?hrText('تم القرار وتحديث السجل عند الموافقة','Decision saved; approved event added to ledger'):hrText('الطلب تم التعامل معه سابقًا','Already processed'));}
 catch(e){await lmDialog(hrText('فشل التنفيذ؛ راجع السجل: ','Action failed; check ledger: ')+(e.code||e.message));}
}
let essSelectionBusy=false;
async function essApplySelectedDecision(decision){
 if(essSelectionBusy||!['APPROVED','HELD','REJECTED'].includes(decision))return;
 if(!essPilotReady()){await lmDialog(hrText('يلزم اتصال إدارة ESS أولًا.','ESS admin login required.'));return;}
 const ids=[...essSelectedPilotIds];if(!ids.length)return;
 const snap=await essDb.ref('attendance_requests').once('value');
 const values=snap.val()||{};
 const pending=ids.filter(key=>{if(!/^\d+:[-\w]+$/.test(key))return false;const [code,id]=key.split(':');const r=values[code]?.[id];return String(r?.code)===code&&(r.verificationStatus==='PENDING_REVIEW'||(decision!=='HELD'&&r.verificationStatus==='HELD'));});
 const skipped=ids.length-pending.length;
 if(!pending.length){await lmDialog(hrText('الطلبات المحددة ليست معلقة للمراجعة.','Selected requests are not pending review.'));return;}
 const names={APPROVED:hrText('اعتماد','Approve'),HELD:hrText('تعليق','Hold'),REJECTED:hrText('رفض','Reject')};
 const reason=(decision==='REJECTED'||decision==='HELD')?await essReasonDialog(decision,pending.length):'';
 if((decision==='REJECTED'||decision==='HELD')&&!reason)return;
 if(!await lmDialog(names[decision]+' '+pending.length+' '+hrText('طلب محدد؟','selected request(s)?'),true))return;
 essSelectionBusy=true;let ok=0,fail=0;
 try{
  for(const key of pending){
   const [code,id]=key.split(':');
   try{if(await essAttendanceDecision(code,id,decision,false,reason)){ok++;essSelectedPilotIds.delete(key)}else fail++}
   catch(e){fail++;console.error('SELECTED_DECISION_FAILED',code,id,e)}
  }
  await lmDialog(hrText('نجح: ','Succeeded: ')+ok+hrText(' | فشل: ',' | Failed: ')+fail+hrText(' | غير معلق: ',' | Not pending: ')+skipped);
  essUpdateSelectionUI();
 }finally{essSelectionBusy=false}
}
document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-ess-selection-action]');
 if(button){event.preventDefault();essApplySelectedDecision(button.dataset.essSelectionAction)}
});
// Trigger sweep after admin authentication and while the notifications view remains open.
let essPilotInterval=null;
function essStartPilotTimer(){if(essPilotInterval)clearInterval(essPilotInterval);essPilotInterval=setInterval(()=>{if(essPilotReady())essPilotSweep().catch(e=>console.warn('Pilot sweep',e));},60000);}
// Pilot auto-review runs only while an authenticated administrator has the Portal open.
// A closed browser cannot run scheduled jobs on Firebase Spark.
portalAuth.onAuthStateChanged(user=>{if(user?.uid===ESS_ADMIN_UID){essStartPilotTimer();essPilotSweep().catch(e=>console.warn('Pilot sweep',e));}else if(essPilotInterval){clearInterval(essPilotInterval);essPilotInterval=null;}});

// Keyboard support: native buttons already activate with Enter; form fields need explicit actions.
document.addEventListener('keydown',event=>{
 if(event.key!=='Enter'||event.isComposing||event.repeat||event.defaultPrevented)return;
 const target=event.target;
 if(!target||target.closest?.('[role="dialog"]'))return;
 if(target.matches?.('textarea,[contenteditable="true"]'))return;
 if(target.matches?.('#login-emp-code,#login-password')){
  event.preventDefault();
  if(typeof handleLogin==='function')handleLogin();
  return;
 }
 if(target.matches?.('#search-input')){
  event.preventDefault();
  if(typeof lmCommitEmployeeSearch==='function')lmCommitEmployeeSearch();
  return;
 }
 // For custom clickable elements only; do not double-fire native button/link behavior.
 const clickable=target.closest?.('[role="button"][tabindex], [data-keyboard-activate="true"]');
 if(clickable&&!clickable.matches('button,a,input,select,textarea')){
  event.preventDefault();clickable.click();
 }
});

// Control-room design uses the portal's slate / sky palette, with raised 3D controls.
(function essInjectControlRoomStyles(){
 if(document.getElementById('ess-control-room-styles'))return;
 const style=document.createElement('style');style.id='ess-control-room-styles';
 style.textContent=`
 .ess-command-bar{padding:16px 18px;border:1px solid #294460;border-radius:18px;background:linear-gradient(155deg,#182d47,#0c192e);box-shadow:0 12px 28px #02061770,inset 0 1px #ffffff18;position:relative}
 .ess-command-title{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;color:#dbeafe;font-weight:750;margin-bottom:12px}
 .ess-command-count{font-size:13px;background:#0f2743;border:1px solid #34526e;border-radius:20px;padding:5px 12px}
 .ess-command-actions{display:flex;gap:10px;flex-wrap:wrap}
 .ess-command-btn{font:inherit;font-size:13px;font-weight:750;padding:11px 16px;border-radius:11px;border:1px solid #47617a;color:#e2e8f0;background:linear-gradient(180deg,#324b66,#1b304a);box-shadow:0 4px 0 #071426,0 8px 14px #0005,inset 0 1px #ffffff2b;cursor:pointer;transition:background .16s,transform .16s,box-shadow .16s,border-color .16s}
 .ess-command-btn:not(:disabled):hover{transform:translateY(-2px);background:linear-gradient(180deg,#42749e,#234c75);border-color:#6bb6ec;box-shadow:0 6px 0 #071426,0 12px 18px #0006,inset 0 1px #ffffff45}
 .ess-command-btn:not(:disabled):active{transform:translateY(2px);box-shadow:0 1px 0 #071426,inset 0 2px 7px #0007}
 .ess-command-btn:focus-visible,.ess-choice:focus-visible{outline:2px solid #7dd3fc;outline-offset:3px}
 .ess-command-btn:disabled{opacity:.4;cursor:not-allowed}
 .ess-command-help{font-size:12px;color:#94a3b8;margin-top:12px}
 .ess-selection-col{width:56px;text-align:center;vertical-align:middle;background:#12253a66}
 .ess-choice{appearance:none;width:19px;height:19px;border:2px solid #6382a0;border-radius:6px;background:#0b1b30;cursor:pointer;vertical-align:middle;position:relative}
 .ess-choice:checked{background:#2778b2;border-color:#7dd3fc;box-shadow:0 0 0 3px #0ea5e922}
 .ess-choice:checked:after{content:'✓';position:absolute;left:3px;top:-3px;color:white;font-size:16px;font-weight:800}
 @media(max-width:650px){.ess-command-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.ess-command-btn{padding:11px 7px;font-size:12px}.ess-command-bar{padding:12px}}
 `;
 document.head.appendChild(style);
})();

// Secure-ish in-session preview: retrieve selfie only from already loaded ESS request state; do not persist in browser storage.
document.addEventListener('click',e=>{const btn=e.target.closest?.('.ess-selfie-open');if(!btn)return;const id=btn.dataset.selfieId;const r=lmGpsEvidence[id]||essRequestState.attendance_requests?.['2']?.[id];if(!r||typeof r.selfieData!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.selfieData))return;const overlay=document.createElement('div');overlay.className='ess-selfie-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');const img=document.createElement('img');img.src=r.selfieData;img.alt=hrText('صورة التحقق مكبرة','Enlarged verification selfie');img.style.cssText='max-width:min(92vw,850px);max-height:85vh;object-fit:contain;border-radius:15px';const close=document.createElement('button');close.type='button';close.textContent='✕';close.style.cssText='position:absolute;top:20px;right:20px;width:48px;height:48px;background:#172b46;color:white;border:1px solid #5a83a5;border-radius:12px';const dismiss=()=>{overlay.remove();document.removeEventListener('keydown',esc,true)};const esc=k=>{if(k.key==='Escape')dismiss()};document.addEventListener('keydown',esc,true);close.onclick=dismiss;overlay.onclick=k=>{if(k.target===overlay)dismiss()};overlay.append(img,close);document.body.append(overlay);close.focus()});
(function(){const st=document.createElement('style');st.textContent='.ess-selfie-open{border:0;background:transparent;cursor:zoom-in;padding:3px;border-radius:12px}.ess-selfie-thumb{width:72px;height:72px;object-fit:cover;border-radius:10px;transition:transform .2s,box-shadow .2s}.ess-selfie-open:hover .ess-selfie-thumb,.ess-selfie-open:focus-visible .ess-selfie-thumb{transform:scale(2.3);box-shadow:0 12px 35px #000a;position:relative;z-index:10}.ess-selfie-overlay{position:fixed;inset:0;z-index:2147483647;background:#020617ee;display:flex;align-items:center;justify-content:center;padding:20px}';document.head.append(st)})();


/* FAHD 1 v8 - native, single-page Employee 360. No iframe, no separate HTML. */
const FAHD_FIELDS=[
 ['name','الاسم / Name',['اسم الموظف ','اسم الموظف','name','emp_name _en']],
 ['department','الإدارة / Department',['الإدارة ','الإدارة','department','department ','dept']],
 ['jobTitle','الوظيفة / Job title',['الوظيفة','الوظيفة ','jobTitle','job title ','job']],
 ['directManager','المدير المباشر / Manager',['المدير المباشر ','المدير المباشر','directManager','direct manager ']],
 ['hireDate','تاريخ التعيين / Hire date',['تاريخ التعيين ','تاريخ التعيين','hireDate','date_of_hiring ']],
 ['qualification','المؤهل / Qualification',['المؤهل','qualification']],
 ['dob','تاريخ الميلاد / Date of birth',['تاريخ الميلاد','dob']],
 ['insuranceStatus','الحالة التأمينية / Insurance',['الحالة التأمينية ','الحالة التأمينية','insuranceStatus','insurance status ']],
 ['pob','مكان الميلاد / Birthplace',['مكان الميلاد','pob']],
 ['phone','الهاتف / Phone',['phone','الهاتف']],
 ['address','العنوان / Address',['address','العنوان']],
 ['governorate','المحافظة / Governorate',['governorate','المحافظة']]
];
let fahdEditing=null, fahdBusy=false, fahdIsEditing=false;
const FAHD_TAB_NAMES={overview:['نظرة عامة','Overview'],personal:['البيانات الشخصية والوظيفية','Personal & Job'],financial:['المالية','Financial'],attendance:['الحضور','Attendance'],leaves:['الإجازات','Leaves'],performance:['الأداء','Performance'],disciplinary:['الجزاءات والمخالفات','Disciplinary record'],loans:['السلف المالية','Financial advances']};
// Identify tabs by their stable action, not their position: extra tabs may be added by modules.
function fahdTabKey(button){
 if(button.dataset.profileTab)return button.dataset.profileTab;
 if(button.id==='fahd-disciplinary-button')return 'disciplinary';
 return (button.getAttribute('onclick')||'').match(/fahd(?:Create)?Tab\(['"]([a-z-]+)['"]/)?.[1]||null;
}
function fahdTranslateUI(){
 document.querySelectorAll('.fahd-tabs button').forEach(b=>{const names=FAHD_TAB_NAMES[fahdTabKey(b)];if(!names)return;const svg=b.querySelector('svg');b.replaceChildren();if(svg)b.append(svg);b.append(document.createTextNode((svg?' ':'')+fahdLang(...names)));});
 const buttons={'fahd-edit':['تعديل البيانات','Edit details'],'fahd-cancel':['إلغاء','Cancel'],'fahd-save':['حفظ التعديلات','Save changes'],'fahd-add':['إضافة حقل جديد','Add custom field'],'fahd-photo-change':['تغيير الصورة','Change photo'],'fahd-delete':['أرشفة الموظف','Archive employee']};
 for(const [id,pair] of Object.entries(buttons)){const b=document.getElementById(id);if(b)b.textContent=fahdLang(...pair);}
 const back=document.getElementById('fahd-back');if(back)back.textContent=fahdLang('← العودة للقائمة','← Back to list');
 document.querySelectorAll('.fahd-create-tabs button').forEach(b=>{const names=FAHD_TAB_NAMES[fahdTabKey(b)];if(names)b.textContent=fahdLang(...names);});
 const title=document.getElementById('fahd-create-title');if(title)title.textContent=fahdLang('إضافة موظف جديد','Add employee');
 const footer=document.querySelector('.fahd-create-footer');if(footer){const btns=footer.querySelectorAll('button');if(btns[0])btns[0].textContent=fahdLang('إلغاء','Cancel');if(btns[1])btns[1].textContent=fahdLang('حفظ الموظف','Save employee');}
}
function fahdTab(tab,button){if(LM_PROFILE_SECTIONS[tab]&&!lmProfileCanView(tab))return;document.querySelectorAll('.fahd-pane').forEach(x=>x.hidden=x.id!=='fahd-tab-'+tab);document.querySelectorAll('.fahd-tabs button').forEach(x=>x.classList.toggle('selected',x===button));}

// Complete employee profile: show every available spreadsheet/database field.
// Names are kept verbatim to preserve the live Firebase schema.
const FAHD_ALL_PROFILE_KEYS = ["اسم الموظف ", "emp_name _en", "الإدارة ", "department ", "الوظيفة", "job title ", "المدير المباشر ", "direct manager ", "تاريخ التعيين ", "date_of_hiring ", "المؤهل", "qualification", "جهة المؤهل ", "qulification issuing authority", "تاريخ الحصول على المؤهل ", "qualification date ", "تاريخ الميلاد", "dob", "السن حتى تاريخه ", "age to date", "النوع", "gender", "الحالة الإجتماعية ", "marital status ", "الحالة التأمينية ", "insurance status ", "الرقم التأمينى", "insurance number", "الرقم القومى ", "n_id", "سنوات الخدمة ", "years of service", "الأجر الشامل", "comprehensiveSalary", "أجر الاشتراك التأميني", "insuranceContributionWage", "رصيد الاجازات ", "annual leave balance", "العنوان ", "address", "المحافظة ", "governorate", "مكان الميلاد", "pob", "phone", "qualAuth"];
function fahdProfileKeyLabel(key){
 const labels={'n_id':'National ID','الرقم القومى ':'الرقم القومي','الرقم التأمينى':'الرقم التأميني','insurance number':'Insurance number','comprehensiveSalary':'Comprehensive salary','insuranceContributionWage':'Insurance contribution wage','annual leave balance':'Annual leave balance','emp_name _en':'Employee name','date_of_hiring ':'Hire date','age to date':'Age','dob':'Date of birth','years of service':'Years of service','direct manager ':'Direct manager','job title ':'Job title','insurance status ':'Insurance status','qualification date ':'Qualification date','qulification issuing authority':'Qualification authority','n_id':'National ID','address':'Address','governorate':'Governorate'};
 return labels[key]||key.trim().replace(/_/g,' ');
}
// Financial presentation only: original database amounts remain unchanged.
function lmSalaryDisplay(value){
 const raw=String(value??'').trim();
 if(!raw)return raw;
 const normalized=raw.replace(/[\s,،]/g,'').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
 if(!/^[+-]?\d+(?:\.\d+)?$/.test(normalized))return raw;
 const n=Number(normalized);
 return Number.isFinite(n)?new Intl.NumberFormat('en-US',{maximumFractionDigits:0,minimumFractionDigits:0}).format(n):raw;
}
function lmIsSalaryKey(key){
 const k=String(key).trim().toLowerCase().replace(/[_-]+/g,' ');
 return /(?:الأجر|الاجر|المرتب|الراتب|الراتب|salary|wage|payroll|basic pay|gross pay|net pay|allowance|deduction|comprehensivesalary|insurancecontributionwage)/i.test(k);
}
function fahdProfileLanguage(key){return /[\u0600-\u06FF]/.test(key)?'ar':'en';}
function fahdActualKey(emp,key){return Object.prototype.hasOwnProperty.call(emp,key)?key:Object.keys(emp).find(k=>k.trim()===key.trim())||key;}
function fahdIsMojibake(value){
 if(typeof value!=='string')return false;
 return /(?:ط§|ط¨|ط±|طھ|ط®|ظ„|ظ‚|ظ…|Ø|Ù|Ã|â€)/.test(value);
}
function fahdHasUnsavedChanges(){
 if(!fahdIsEditing||!fahdEditing)return false;
 return Array.from(document.querySelectorAll('#fahd-fields [data-fahd-key]:not([data-calculated-age])')).some(input=>input.value!==(fahdEditing.original[input.dataset.fahdKey]??'')) || Array.from(document.querySelectorAll('#fahd-fields [data-lm-custom-key]')).some(input=>input.value!==(input.dataset.initialValue||'')) || JSON.stringify(lmReadFiveUI('#fahd-fields'))!==JSON.stringify((allEmployees.find(e=>String(getEmployeeCode(e))===String(fahdEditing.code))||{}).hr_five_percent||{enabled:false,workStatus:null});
}
// Styled three-choice dialog, created in JS so no HTML changes are needed.
function fahdUnsavedDialog(){
 return new Promise(resolve=>{
  const old=document.getElementById('fahd-unsaved-overlay');if(old)old.remove();
  const overlay=document.createElement('div');overlay.id='fahd-unsaved-overlay';
  overlay.setAttribute('role','presentation');
  overlay.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(2,10,23,.72);backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;padding:18px;';
  const card=document.createElement('section');card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-labelledby','fahd-unsaved-title');
  card.dir=currentLang==='ar'?'rtl':'ltr';
  card.style.cssText='width:min(100%,470px);border-radius:20px;padding:28px;background:var(--card-bg,var(--surface,#15243a));color:var(--text-primary,#f8fafc);border:1px solid rgba(125,165,205,.35);box-shadow:0 24px 70px rgba(0,0,0,.45);font-family:inherit;';
  // Detect light theme from the page rather than hard-coding a dark dialog.
  const bg=getComputedStyle(document.body).backgroundColor;const rgb=bg.match(/\d+/g);const light=rgb&&rgb.length>=3&&(+rgb[0]*.299 + +rgb[1]*.587 + +rgb[2]*.114)>165;
  if(light){card.style.background='#ffffff';card.style.color='#17243a';card.style.borderColor='#dbe5ef';}
  const icon=document.createElement('div');icon.textContent='✎';icon.style.cssText='width:44px;height:44px;display:grid;place-items:center;border-radius:12px;background:rgba(14,165,233,.14);color:#38bdf8;font-size:25px;margin-bottom:16px;';
  const title=document.createElement('h2');title.id='fahd-unsaved-title';title.textContent=fahdLang('تعديلات غير محفوظة','Unsaved changes');title.style.cssText='font-size:21px;font-weight:750;margin:0 0 10px;';
  const msg=document.createElement('p');msg.textContent=fahdLang('لقد عدّلت بيانات الموظف. ماذا تريد أن تفعل قبل الخروج؟','You have edited employee details. What would you like to do before leaving?');msg.style.cssText='font-size:14px;line-height:1.9;opacity:.85;margin:0 0 24px;';
  const buttons=document.createElement('div');buttons.style.cssText='display:flex;flex-wrap:wrap;gap:9px;';
  let done=false;const finish=value=>{if(done)return;done=true;document.removeEventListener('keydown',onKey,true);overlay.remove();resolve(value);};
  const make=(label,value,css)=>{const btn=document.createElement('button');btn.type='button';btn.textContent=label;btn.style.cssText='border-radius:11px;padding:11px 15px;font:600 14px inherit;cursor:pointer;flex:1 1 125px;'+css;btn.onclick=()=>finish(value);buttons.append(btn);return btn;};
  const save=make(fahdLang('حفظ وخروج','Save & leave'),'save','background:#0284c7;color:white;border:1px solid #0284c7;');
  make(fahdLang('خروج دون حفظ','Discard & leave'),'discard','background:transparent;color:inherit;border:1px solid #d97706;');
  make(fahdLang('متابعة التعديل','Keep editing'),'stay','background:transparent;color:inherit;border:1px solid rgba(130,150,175,.55);');
  card.append(icon,title,msg,buttons);overlay.append(card);document.body.append(overlay);
  const onKey=e=>{if(e.key==='Escape'){e.preventDefault();finish('stay');}};document.addEventListener('keydown',onKey,true);save.focus();
 });
}
async function fahdGuardNavigation(continueNavigation){
 if(window.fahdGuardActive)return;
 if(!fahdHasUnsavedChanges()){continueNavigation();return;}
 window.fahdGuardActive=true;
 try{
  const choice=await fahdUnsavedDialog();
  if(choice==='stay')return;
  if(choice==='save'){const saved=await fahdSave(true);if(!saved)return;}
  if(choice==='discard'){fahdIsEditing=false;}
  window.fahdNavigationApproved=true;
  try{continueNavigation();}finally{window.fahdNavigationApproved=false;}
 }finally{window.fahdGuardActive=false;}
}
window.addEventListener('beforeunload',event=>{
 if(fahdHasUnsavedChanges()){event.preventDefault();event.returnValue='';}
});
function fahdRenderCompleteFields(emp,fields){
 const shown=new Set();
 for(const schemaKey of [...FAHD_ALL_PROFILE_KEYS,...Object.keys(emp)]){
  if(['code','الكود','photoUrl','photo','password','authUid','hr_custom_fields','_firebasePath'].includes(schemaKey)||schemaKey.startsWith('_')||Object.hasOwn(lmCustomFieldDefinitions,schemaKey))continue;
  const key=fahdActualKey(emp,schemaKey);
  if(lmIsSalaryKey(key)&&!portalIsAdmin()&&!lmPortalHasPermission(lmPortalNavigationAccess,'payroll','view'))continue;
  if(shown.has(key)||typeof emp[key]==='object'&&emp[key]!==null)continue;
  shown.add(key);
  const lang=fahdProfileLanguage(key);
  const card=document.createElement('div');card.className='fahd-field';card.dataset.fieldLanguage=lang;
  const label=document.createElement('label');label.textContent=fahdProfileKeyLabel(key)+' ('+lang.toUpperCase()+')';
  const input=document.createElement('input');input.type='text';input.dataset.fahdKey=key;
  input.value=fahdIsMojibake(emp[key])?'':(lmIsSalaryKey(key)?lmSalaryDisplay(emp[key]):String(emp[key]??''));input.disabled=true;input.maxLength=2000;
  // Phase 21: The complete-profile cards previously displayed a stale imported
  // age from Firebase. Age is a calculated display, never a stored snapshot.
  const normalizedKey=key.trim().toLocaleLowerCase();
  if(['السن حتى تاريخه','age to date','age'].includes(normalizedKey)){
   const liveAge=fahdAge(fahdEmployeeBirth(emp));
   input.value=liveAge||'—';
   input.dataset.calculatedAge='true';
   input.readOnly=true;
  }

  if(/(?:^n_id$|الرقم القومى|الرقم التأمينى|insurance number)/.test(key))input.autocomplete='off';
  if(lmIsSalaryKey(key))input.dataset.salaryOriginal=String(emp[key]??'');
  card.append(label,input);fields.append(card);fahdEditing.original[key]=input.value;
 }
}
// Approved prior insurance service: no document upload; recorded as a separate audited event.
function lmInsuranceExtraUI(emp){
 const v=emp.hr_extra_insurance||{},enabled=v.enabled===true;
 const t=(ar,en)=>fahdLang(ar,en);
 return `<section class="fahd-field lm-insurance-card" data-field-language="common">
 <label class="lm-insurance-heading"><input type="checkbox" id="lm-extra-insurance-enabled" ${enabled?'checked':''} onchange="lmInsuranceExtraToggle()">${t('مدة تأمينية إضافية','Additional insured service')}</label>
 <div id="lm-extra-insurance-fields" ${enabled?'':'hidden'} class="lm-insurance-grid">
 <label>${t('عدد السنوات الإضافية','Additional years')} <input id="lm-extra-insurance-years" type="number" min="0" max="80" step="1" value="${Number.isInteger(Number(v.years))?Number(v.years):0}" class="hr-feature-input"></label>
 <label>${t('تاريخ تقديم البرنت للموارد البشرية','Date submitted to HR')} <input id="lm-extra-insurance-date" type="date" value="${/^\d{4}-\d{2}-\d{2}$/.test(v.submittedAt||'')?v.submittedAt:''}" class="hr-feature-input"></label>
 <label>${t('سبب الإضافة / ملاحظة التحقق','Reason / verification note')} <input id="lm-extra-insurance-reason" type="text" maxlength="300" value="" placeholder="${t('برنت تأمينات معتمد','Verified insurance printout')}" class="hr-feature-input"></label>
 </div><div class="lm-insurance-actions"><button type="button" class="portal-action-btn" id="lm-extra-insurance-save" onclick="lmInsuranceExtraSave()">${t('حفظ واعتماد المدة مع سجل التحقق','Save and audit insurance service')}</button></div>
 <small>${t('لا يتم رفع البرنت. يسري الأثر من تاريخ تقديمه، ولا تُعدل أرصدة الإجازات المعتمدة تلقائيًا.','No printout upload. Effective from submission date; approved leave balances are not overwritten.')}</small>
 </section>`;
}
function lmInsuranceExtraToggle(){const c=document.getElementById('lm-extra-insurance-enabled'),r=document.getElementById('lm-extra-insurance-fields');if(r)r.hidden=!c?.checked;}
async function lmInsuranceExtraSave(){
 const status=document.getElementById('fahd-status'),emp=allEmployees.find(e=>String(getEmployeeCode(e))===String(fahdEditing?.code));
 if(!portalIsAdmin()||String(currentUserData?.code)!==PORTAL_ADMIN_CODE){if(status)status.textContent=fahdLang('غير مصرح','Not authorized');return;}
 if(!emp||!fahdEditing?.path||!fahdEditing.path.startsWith('employees_v2/'))return;
 if(fahdHasUnsavedChanges()){if(status)status.textContent=fahdLang('احفظ تعديلات الملف الأخرى أولًا','Save other profile changes first');return;}
 const enabled=!!document.getElementById('lm-extra-insurance-enabled')?.checked;
 const years=Number(document.getElementById('lm-extra-insurance-years')?.value);
 const submittedAt=document.getElementById('lm-extra-insurance-date')?.value||'';
 const reason=(document.getElementById('lm-extra-insurance-reason')?.value||'').trim();
 const today=new Date().toISOString().slice(0,10);
 if(enabled&&(!Number.isInteger(years)||years<1||years>80||!/^\d{4}-\d{2}-\d{2}$/.test(submittedAt)||submittedAt>today||!reason)){
  if(status)status.textContent=fahdLang('أدخل عدد سنوات صحيح وتاريخ تقديم غير مستقبلي وسبب التحقق','Enter valid years, a non-future submission date, and a reason');return;
 }
 const old=emp.hr_extra_insurance||null;
 const next={enabled,years:enabled?years:0,submittedAt:enabled?submittedAt:null,verified:true,verifiedBy:portalAuth.currentUser.uid,verifiedAt:firebase.database.ServerValue.TIMESTAMP};
 if(JSON.stringify({enabled:old?.enabled===true,years:old?.years||0,submittedAt:old?.submittedAt||null})===JSON.stringify({enabled:next.enabled,years:next.years,submittedAt:next.submittedAt})){
  if(status)status.textContent=fahdLang('لا يوجد تغيير في المدة التأمينية','No insurance change');return;
 }
 if(!await fahdDialog(fahdLang('اعتماد مدة تأمينية إضافية','Approve additional insured service'),fahdLang('سيتم حفظ التغيير وسجل التحقق معًا. هل تؤكد؟','Save the change and audit record together?')))return;
 const btn=document.getElementById('lm-extra-insurance-save');if(btn)btn.disabled=true;
 try{
  const auditRef=db.ref('hr_insurance_verification_audit').push();
  const changes={};changes[fahdEditing.path+'/hr_extra_insurance']=next;
  changes['hr_insurance_verification_audit/'+auditRef.key]={employeeCode:String(fahdEditing.code),employeePath:fahdEditing.path,previous:old||false,next:{enabled:next.enabled,years:next.years,submittedAt:next.submittedAt},reason,actorCode:String(currentUserData.code),actorUid:portalAuth.currentUser.uid,createdAt:firebase.database.ServerValue.TIMESTAMP};
  await db.ref().update(changes);
  emp.hr_extra_insurance={...next,verifiedAt:Date.now()};fahdRender(emp);
  const st=document.getElementById('fahd-status');if(st)st.textContent=fahdLang('تم الاعتماد وتسجيل التحقق','Saved with audit');
 }catch(err){if(status)status.textContent=fahdLang('فشل الحفظ: ','Save failed: ')+(err?.message||'Permission denied');}
 finally{if(btn)btn.disabled=false;}
}
function fahdRender(emp){
 const root=document.getElementById('fahd1-native');if(!root||!emp)return;
 const code=getEmployeeCode(emp);fahdEditing={code,path:emp._firebasePath,keys:{},original:{}};
 const name=getEmployeeName(emp),dept=getEmployeeDept(emp),job=getEmployeeJob(emp);
 document.getElementById('fahd-name').textContent=name||'Employee 360°';document.getElementById('fahd-identity').textContent=[dept,job].filter(Boolean).join(' · ');document.getElementById('fahd-code').textContent='# '+code;
 const photo=document.getElementById('fahd-photo');const image=getField(emp,'photoUrl','photo','رابط الصورة','PHOTO URL');photo.src=typeof image==='string' && (/^data:image\//.test(image)||/^https:\/\//.test(image))?image:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" fill="#102a46"/><circle cx="60" cy="44" r="23" fill="#5a9bc2"/><path d="M15 120c0-58 90-58 90 0" fill="#5a9bc2"/></svg>');
 fahdTranslateUI();
 const summary=document.getElementById('fahd-summary');summary.replaceChildren();
 for(const [label,value] of [[fahdLang('الكود','Employee code'),code],[fahdLang('الموظف','Employee'),name],[fahdLang('الإدارة','Department'),dept],[fahdLang('الوظيفة','Job title'),job],[fahdLang('تاريخ التعيين','Hire date'),getHireDate(emp)],[fahdLang('الحالة التأمينية','Insurance'),currentLang==='ar'?(emp['الحالة التأمينية ']??emp['الحالة التأمينية']):emp['insurance status ']]]){
  const tile=document.createElement('div');tile.className='fahd-tile';const l=document.createElement('span'),v=document.createElement('strong');l.textContent=label;v.textContent=String(value??'—')||'—';tile.append(l,v);summary.append(tile);
 }
 const fields=document.getElementById('fahd-fields');fields.replaceChildren();
 fahdRenderCompleteFields(emp,fields);
 fields.insertAdjacentHTML('beforeend',lmFiveUI(true,emp.hr_five_percent));
 fields.insertAdjacentHTML('beforeend',lmInsuranceExtraUI(emp));
 if(!portalIsAdmin()){for(const el of fields.querySelectorAll('#lm-extra-insurance-enabled,#lm-extra-insurance-years,#lm-extra-insurance-date,#lm-extra-insurance-reason,#lm-extra-insurance-save'))el.disabled=true;}
 lmRenderGlobalCustomFields(emp,fields);
 fahdRefreshFieldVisibility();fahdEnableDropdowns();
 const fin=document.getElementById('fahd-financial');fin.replaceChildren();const financial=emp.financial;
 if(financial&&typeof financial==='object'){for(const [k,v] of Object.entries(financial)){if(v===null||typeof v==='object')continue;const tile=document.createElement('div');tile.className='fahd-tile';const l=document.createElement('span'),strong=document.createElement('strong');l.textContent=k;strong.textContent=lmIsSalaryKey(k)?lmSalaryDisplay(v):String(v);tile.append(l,strong);fin.append(tile);}fin.className='fahd-summary';}
 else {fin.className='fahd-empty';fin.textContent=fahdLang('لا توجد بيانات مالية متصلة بعد.','No connected financial data yet.');}
 fahdSetEditing(false);document.getElementById('fahd-status').textContent='';
 lm22RenderLifecycle(emp);
 fahdTab('overview',document.querySelector('.fahd-tabs button'));
}
function fahdRefreshFieldVisibility(){
 document.querySelectorAll('#fahd-fields [data-field-language]').forEach(w=>{
  const lang=w.dataset.fieldLanguage;w.hidden=!fahdIsEditing&&lang!=='common'&&lang!==currentLang;
  const label=w.querySelector('label[data-label-ar]');if(label)label.textContent=fahdLang(label.dataset.labelAr,label.dataset.labelEn);
 });
}
function fahdCurrentBinding(binding=fahdEditing){
 const root=document.getElementById('fahd1-native');
 return !!binding&&binding===fahdEditing&&activeEmployeeCode!==null&&String(binding.code)===String(activeEmployeeCode)&&root?.dataset.renderedCode===String(binding.code);
}
async function fahdSave(skipConfirm=false){
 if(fahdBusy||!fahdCurrentBinding())return false;const binding=fahdEditing,emp=allEmployees.find(e=>String(getEmployeeCode(e))===String(binding.code));const status=document.getElementById('fahd-status');
 if(!emp||!binding.path||emp._firebasePath!==binding.path||!binding.path.startsWith('employees_v2/')){status.textContent=fahdLang('تعذر تحديد السجل','Employee record unavailable');return false;}
 const updates=lmCustomValueInputs();const five=lmReadFiveUI('#fahd-fields');if(JSON.stringify(five)!==JSON.stringify(emp.hr_five_percent||{enabled:false,workStatus:null}))updates.hr_five_percent=five;document.querySelectorAll('#fahd-fields [data-fahd-key]:not([data-calculated-age])').forEach(input=>{
  const key=input.dataset.fahdKey;if(input.value===fahdEditing.original[key])return;
  const value=input.type==='date'?fahdStoredDate(input.value):input.value.trim();updates[key]=value;
  // Each translated field is independent; never overwrite its counterpart.
 });
 const dob=updates['تاريخ الميلاد'];if(dob){const age=fahdAge(dob);if(age){updates['السن حتى تاريخه ']=age;updates['age to date']=age;}}
 if(!Object.keys(updates).length){status.textContent=fahdLang('لا توجد تغييرات للحفظ','No changes to save');return true;}
 if(!skipConfirm && !await fahdDialog(fahdLang('حفظ التعديلات','Save changes'),fahdLang('هل تريد حفظ التغييرات؟','Save these changes?')))return false;
 if(!fahdCurrentBinding(binding))return false;
 fahdBusy=true;document.getElementById('fahd-save').disabled=true;
 try{await lmPortalRequirePermission('employees','edit');if(!fahdCurrentBinding(binding))return false;await db.ref(binding.path).update(updates);for(const [key,value] of Object.entries(updates)){if(key.startsWith('hr_custom_fields/')){const [,field,prop]=key.split('/');emp.hr_custom_fields??={};emp.hr_custom_fields[field]??={};emp.hr_custom_fields[field][prop]=value;}else emp[key]=value;}renderTable(allEmployees);if(fahdCurrentBinding(binding)){fahdRender(emp);status.textContent=fahdLang('✓ تم الحفظ','✓ Changes saved');}if(!skipConfirm)await fahdDialog(fahdLang('تم الحفظ','Saved'),fahdLang('تم حفظ التعديلات بنجاح','Changes saved successfully'),'notice');return true;}
 catch(err){status.textContent=fahdLang('فشل الحفظ: ','Save failed: ')+(err?.message||'Permission denied');return false;}
 finally{fahdBusy=false;document.getElementById('fahd-save').disabled=false;}
}
function fahdSetEditing(on){fahdIsEditing=on;document.querySelectorAll('#fahd-fields [data-salary-original]').forEach(el=>{el.value=on?el.dataset.salaryOriginal:lmSalaryDisplay(el.dataset.salaryOriginal);fahdEditing.original[el.dataset.fahdKey]=el.value;});document.querySelectorAll('#fahd-fields [data-fahd-key],#fahd-fields [data-lm-custom-key],#fahd-fields [data-five-input]').forEach(el=>el.disabled=el.dataset.calculatedAge==='true'||!on);fahdRefreshFieldVisibility();for(const [id,visible] of [['fahd-edit',!on],['fahd-save',on],['fahd-cancel',on]]){const el=document.getElementById(id);if(el)el.hidden=!visible;}}
async function fahdStartEdit(){const binding=fahdEditing;if(!fahdCurrentBinding(binding))return;try{await lmPortalRequirePermission('employees','edit');if(fahdCurrentBinding(binding))fahdSetEditing(true);}catch(e){await lmDialog(hrText('ليس لديك صلاحية تعديل الموظفين','Employee edit permission required'));}}
async function fahdCancelEdit(){
 if(fahdHasUnsavedChanges()){
  const choice=await fahdUnsavedDialog();
  if(choice==='stay')return;
  if(choice==='save'){await fahdSave(true);return;}
 }
 document.querySelectorAll('#fahd-fields [data-fahd-key]').forEach(el=>el.value=fahdEditing?.original[el.dataset.fahdKey]??'');document.querySelectorAll('#fahd-fields [data-lm-custom-key]').forEach(el=>el.value=el.dataset.initialValue||'');fahdSetEditing(false);
}
function fahdDialog(title,message,mode='confirm',fields=[]){return new Promise(resolve=>{const dialog=document.getElementById('fahd-dialog'),box=document.getElementById('fahd-dialog-inputs'),yes=document.getElementById('fahd-dialog-yes'),no=document.getElementById('fahd-dialog-no');document.getElementById('fahd-dialog-title').textContent=title;document.getElementById('fahd-dialog-message').textContent=message;box.replaceChildren();const inputs=fields.map(f=>{const el=document.createElement('input');el.placeholder=f;el.maxLength=1000;box.append(el);return el});no.hidden=mode==='notice';yes.textContent=mode==='notice'?fahdLang('حسنًا','OK'):fahdLang('تأكيد','Confirm');no.textContent=fahdLang('إلغاء','Cancel');dialog.hidden=false;const finish=ok=>{dialog.hidden=true;yes.onclick=null;no.onclick=null;document.removeEventListener('keydown',esc);resolve(ok?(inputs.length?inputs.map(x=>x.value):true):null)};const esc=e=>{if(e.key==='Escape')finish(false)};yes.onclick=()=>finish(true);no.onclick=()=>finish(false);document.addEventListener('keydown',esc);(inputs[0]||yes).focus()})}
function lmCustomSlug(label){
 const normalized=String(label||'').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
 return normalized ? 'cf_'+normalized.slice(0,42) : 'cf_'+Date.now().toString(36);
}
function lmCustomValueInputs(){
 const rows=document.querySelectorAll('#fahd-fields [data-lm-custom-key]');
 const updates={};
 rows.forEach(el=>{if(el.value===el.dataset.initialValue)return;const key=el.dataset.lmCustomKey,lang=el.dataset.lmCustomLang;updates['hr_custom_fields/'+key+'/'+(lang==='ar'?'valueAr':'valueEn')]=el.value.trim();});
 return updates;
}
function lmRenderGlobalCustomFields(emp,fields){
 for(const [key,def] of Object.entries(lmCustomFieldDefinitions)){
  if(!/^cf_[a-z0-9_]{1,50}$/.test(key)||!def||typeof def!=='object')continue;
  const value=emp.hr_custom_fields?.[key]||{};
  for(const lang of ['ar','en']){
   const card=document.createElement('div');card.className='fahd-field';card.dataset.fieldLanguage=lang;
   const label=document.createElement('label');label.textContent=(lang==='ar'?def.labelAr:def.labelEn)||key;
   const input=document.createElement('input');input.type=def.type==='date'?'date':def.type==='number'?'number':'text';
   input.dataset.lmCustomKey=key;input.dataset.lmCustomLang=lang;
   const raw=(lang==='ar'?value.valueAr:value.valueEn)||'';input.value=raw;input.dataset.initialValue=input.value;input.disabled=true;input.maxLength=2000;
   card.append(label,input);fields.append(card);
  }
 }
}
async function fahdAddField(){
 if(fahdBusy||!fahdEditing?.path||!portalIsAdmin())return;
 if(fahdHasUnsavedChanges()){await fahdDialog(fahdLang('تعديلات غير محفوظة','Unsaved changes'),fahdLang('احفظ تعديلات الموظف أولًا قبل إنشاء حقل عام.','Save employee edits before creating a global field.'),'notice');return;}
 const a=await fahdDialog(fahdLang('حقل عام لكل الموظفين','Global field for all employees'),fahdLang('سيُنشأ الحقل في Firebase لكل الموظفين، والقيم تخص الموظف الحالي فقط.','The field will be added to every employee in Firebase; values belong only to this employee.'),'confirm',[fahdLang('اسم الحقل بالعربية','Arabic field label'), 'English field label',fahdLang('القيمة العربية للموظف الحالي (اختياري)','Arabic value for current employee (optional)'),'English value (optional)']);
 if(!a)return;
 const [labelAr,labelEn,valueAr,valueEn]=a.map(s=>String(s||'').trim());
 if(!labelAr||!labelEn||labelAr.length>100||labelEn.length>100){await fahdDialog(fahdLang('بيانات ناقصة','Missing labels'),fahdLang('أدخل اسم الحقل بالعربية والإنجليزية (100 حرف كحد أقصى).','Enter both labels (max 100 characters).'),'notice');return;}
 const duplicate=Object.values(lmCustomFieldDefinitions).some(d=>d&&[d.labelAr,d.labelEn].some(x=>x&&[labelAr,labelEn].some(y=>x.trim().toLowerCase()===y.trim().toLowerCase())));
 if(duplicate){await fahdDialog(fahdLang('حقل مكرر','Duplicate field'),fahdLang('الحقل موجود بالفعل.','This field already exists.'),'notice');return;}
 const key=lmCustomSlug(labelEn);if(!/^cf_[a-z0-9_]{1,50}$/.test(key)||lmCustomFieldDefinitions[key]){await fahdDialog(fahdLang('اسم غير صالح','Invalid field'),fahdLang('اسم الحقل الإنجليزي يجب أن يحتوي على حروف لاتينية لتوليد مفتاح آمن.','Use Latin letters for the English label.'),'notice');return;}
 const emp=allEmployees.find(e=>String(getEmployeeCode(e))===String(fahdEditing.code));if(!emp)return;
 const count=allEmployees.length;
 const confirmed=await fahdDialog(fahdLang('تأكيد إضافة عامة','Confirm global field'),fahdLang(`سيُضاف الحقل إلى ${count} سجل موظف في Firebase. هل توافق؟`,`This will update ${count} employee records in Firebase. Continue?`));if(!confirmed)return;
 const actor=portalAuth.currentUser?.uid||'';
 const now=Date.now();const value={labelAr,labelEn,type:'text',createdAt:now,createdBy:actor};
 const updates={['employee_field_definitions/'+key]:value};
 for(const record of allEmployees){
  const code=getEmployeeCode(record);if(!/^\d+$/.test(code))continue;
  // Existing custom data must never be overwritten.
  if(Object.prototype.hasOwnProperty.call(record.hr_custom_fields||{},key))continue;
  updates['employees_v2/'+code+'/hr_custom_fields/'+key]={valueAr:code===fahdEditing.code?valueAr:'',valueEn:code===fahdEditing.code?valueEn:''};
 }
 const auditKey=db.ref('hr_imports').push().key;
 updates['hr_imports/'+auditKey]={type:'GLOBAL_CUSTOM_FIELD_CREATED',fieldKey:key,labelAr,labelEn,employeeCount:count,actorUid:actor,createdAt:now};
 fahdBusy=true;const btn=document.getElementById('fahd-add');if(btn)btn.disabled=true;
 try{
  // A single root multi-location update commits schema + employee fields + audit together.
  await lmAuditAttachIP(updates);await db.ref().update(updates);
  lmCustomFieldDefinitions[key]=value;
  for(const record of allEmployees){record.hr_custom_fields??={};if(!Object.hasOwn(record.hr_custom_fields,key))record.hr_custom_fields[key]={valueAr:getEmployeeCode(record)===fahdEditing.code?valueAr:'',valueEn:getEmployeeCode(record)===fahdEditing.code?valueEn:''};}
  fahdRender(emp);
  await fahdDialog(fahdLang('تم الحفظ','Saved'),fahdLang('تم إنشاء الحقل عند جميع الموظفين في Firebase.','Field created for all employees in Firebase.'),'notice');
 }catch(error){await fahdDialog(fahdLang('فشل الحفظ','Save failed'),String(error?.message||error),'notice');}
 finally{fahdBusy=false;if(btn)btn.disabled=false;}
}

// FAHD v13: desktop-only image upload, preserving existing record fields.
async function fahdUploadPhoto(file,forNew=false){
 if(!file)return;
 if(!/^image\/(jpeg|png|webp)$/.test(file.type)){await fahdDialog(fahdLang('نوع ملف غير مدعوم','Unsupported image'),fahdLang('اختر JPG أو PNG أو WebP','Choose JPG, PNG or WebP'),'notice');return;}
 const img=new Image();const url=URL.createObjectURL(file);
 try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});
  const canvas=document.createElement('canvas'),scale=Math.min(1,360/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  const data=canvas.toDataURL('image/jpeg',.72);if(data.length>160000)throw new Error('Image exceeds safe size');
  if(forNew){window.fahdNewPhoto=data;const preview=document.getElementById('fahd-create-photo-preview');if(preview)preview.src=data;return;}
  const emp=allEmployees.find(e=>String(getEmployeeCode(e))===String(fahdEditing?.code));if(!emp||!fahdEditing?.path)throw new Error('Employee record unavailable');
  const confirmed=await fahdDialog(fahdLang('تغيير صورة الموظف','Change employee photo'),fahdLang('هل تريد حفظ الصورة الجديدة؟','Save the new photo?'));if(!confirmed)return;
  const key=Object.hasOwn(emp,'photoUrl')?'photoUrl':Object.hasOwn(emp,'photo')?'photo':'photoUrl';
  await db.ref(fahdEditing.path).update({[key]:data});emp[key]=data;fahdRender(emp);
 }catch(e){await fahdDialog(fahdLang('تعذر حفظ الصورة','Photo not saved'),String(e.message||e),'notice');}finally{URL.revokeObjectURL(url);}
}
function fahdPickPhoto(forNew=false){const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.addEventListener('change',()=>fahdUploadPhoto(input.files?.[0],forNew),{once:true});input.click();}
function fahdNewExtraField(){const root=document.getElementById('fahd-new-custom');if(!root)return;const n=root.children.length+1;const card=document.createElement('div');card.className='fahd-entry';card.innerHTML=`<label>${fahdLang('حقل مخصص','Custom field')} ${n}</label><input data-custom-name placeholder="${fahdLang('اسم المفتاح بالإنجليزية','English field key')}" maxlength="50"><input data-custom-ar placeholder="${fahdLang('القيمة العربية','Arabic value')}" maxlength="1000"><input data-custom-en placeholder="English value" maxlength="1000">`;root.append(card);}
function fahdSelectOptions(id,language){const values=[...new Set(allEmployees.map(e=>String(id==='department'?(language==='ar'?(e['الإدارة ']??e['الإدارة']):(e['department ']??e.department)):(language==='ar'?e['الوظيفة']:(e['job title ']??e.jobTitle))||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,language==='ar'?'ar':'en'));return values;}
function fahdEnableDropdowns(){document.querySelectorAll('#add-employee-fields input[data-add-key],#fahd-fields input[data-fahd-key]').forEach(input=>{const key=input.dataset.addKey||input.dataset.fahdKey;const id=['الإدارة ','department '].includes(key)?'department':['الوظيفة','job title '].includes(key)?'job':null;if(!id||input.dataset.dropdownReady)return;input.dataset.dropdownReady='1';const lang=/[\u0600-\u06ff]/.test(key)?'ar':'en';const listId='fahd-options-'+id+'-'+lang;let dl=document.getElementById(listId);if(!dl){dl=document.createElement('datalist');dl.id=listId;document.body.append(dl);}dl.replaceChildren();fahdSelectOptions(id,lang).forEach(v=>{const o=document.createElement('option');o.value=v;dl.append(o)});input.setAttribute('list',listId);input.title=fahdLang('اختر من القائمة أو اكتب قيمة جديدة','Select an option or type a new value');});}


// NEON V7: approved visual composition, strictly computed from loaded employees_v2.
// Base dashboard is explicitly named to prevent recursive function hoisting.


// Dashboard 2026-10-28: one renderer, no sample employee counts.
function renderRichDashboard(){
 const root=document.getElementById('hr-dashboard-view');if(!root)return;
 const T=(a,b)=>currentLang==='ar'?a:b;
 const E=x=>escapeHtml(String(x??''));
 const emp=portalIsAdmin()||lmPortalHasPermission(lmPortalNavigationAccess,'employees')?lm27ActiveEmployees():(lmPortalDashboardRows||[]).filter(e=>e.portalActive!==false),total=emp.length;
 if(portalAuth.currentUser&&!portalIsAdmin()){
  const access=lmPortalNavigationAccess;
  const E=x=>escapeHtml(String(x??''));
  const depts=[...new Set(emp.map(getEmployeeDept).filter(d=>d&&d!=='--'))];
  const managerCode=String(access?.code||currentUserData?.code||'');
  const manager=(allEmployees||[]).find(e=>String(getEmployeeCode(e))===managerCode)||currentUserData;
  const managerName=manager?getEmployeeName(manager):'';
  const nameParts=String(managerName||'').trim().split(/\s+/).filter(Boolean);
  const shortName=nameParts.length>2?nameParts[0]+' '+nameParts[nameParts.length-1]:nameParts.join(' ');
  const managerJob=manager?getEmployeeJob(manager):'';
  const photo=String(manager?getField(manager,'photoUrl','photo','الصورة','رابط الصورة'):'');
  const safePhoto=/^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(photo)?photo:'';
  const avatar='<div class="lm-manager-avatar"><svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>'+(safePhoto?'<img alt="" src="'+E(safePhoto)+'" onerror="this.remove()">':'')+'</div>';
  const stat=(ar,en,value,icon)=>'<section class="lm-manager-kpi"><div class="lm-manager-icon">'+hrSvgIcon(icon,'lm-kpi-icon')+'</div><strong>'+E(value)+'</strong><span>'+E(T(ar,en))+'</span></section>';
  const links=[['leave-balances','الإجازات','Leave'],['permissions','الأذون الشخصية','Permissions'],['missions','المأموريات','Missions']].filter(([p])=>lmPortalCanOpenPage(p,access));
  root.innerHTML=`<style>
  .lm-manager-home{max-width:1100px;margin:0 auto;padding:24px;display:grid;gap:22px;color:#e2e8f0;direction:${currentLang==='ar'?'rtl':'ltr'}}
  .lm-manager-hero,.lm-manager-requests{background:linear-gradient(135deg,#142338,#0b192c);border:1px solid #29435e;border-radius:18px;padding:24px;text-align:start}
  .lm-manager-identity{display:flex;align-items:center;gap:20px}.lm-manager-avatar{position:relative;display:grid;place-items:center;flex:0 0 76px;width:76px;height:76px;border:2px solid #38bdf8;border-radius:50%;overflow:hidden;background:#173b58;color:#7dd3fc;box-shadow:0 0 18px #38bdf833}.lm-manager-avatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .lm-manager-hero h2{font-size:25px;font-weight:800;color:#7dd3fc;margin:0 0 8px}.lm-manager-hero p{color:#a9bed5;margin:0}
  .lm-manager-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
  .lm-manager-kpi{background:#142338;border:1px solid #29435e;border-radius:16px;padding:22px;display:flex;flex-direction:column;align-items:flex-start;gap:10px;min-height:145px;text-align:start}
  .lm-manager-kpi strong{font-size:36px;line-height:1.1;color:#e0f2fe}.lm-manager-kpi span{color:#a9bed5;font-size:14px}.lm-manager-icon{color:#7dd3fc}.lm-manager-icon svg{width:26px;height:26px}
  .lm-manager-requests h3{font-size:18px;font-weight:700;margin:0 0 16px;color:#cbd5e1}.lm-manager-links{display:grid;gap:10px}.lm-manager-link{display:flex;align-items:center;gap:12px;width:100%;padding:15px 18px;border:1px solid #29435e;border-radius:12px;background:#142338;color:#e2e8f0;text-align:start}.lm-manager-link:hover{background:#16476a}.lm-manager-link b{margin-inline-start:auto;color:#fbbf24}.lm-manager-link i{font-style:normal;color:#94a3b8}.lm-manager-note{color:#94a3b8;font-size:12px;margin-top:14px}
  @media(max-width:560px){.lm-manager-home{padding:12px;gap:14px}.lm-manager-kpi{padding:14px;min-height:115px}.lm-manager-hero,.lm-manager-requests{padding:16px}}
  </style><div class="lm-manager-home"><section class="lm-manager-hero"><div class="lm-manager-identity">${avatar}<div><div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><h2 style="margin:0">${E(shortName?T('مرحبًا، ','Welcome, ')+shortName:T('مرحبًا، مدير الإدارة','Welcome, manager'))}</h2><span style="border:1px solid #365571;border-radius:999px;padding:5px 12px;color:#a9bed5;font-size:12px;direction:ltr">EMP ID · ${E(managerCode)}</span></div><p style="margin-top:10px">${E(managerJob&&managerJob!=='--'?managerJob:depts.join('، ')||T('النطاق غير متاح','Scope unavailable'))}</p></div></div></section><div class="lm-manager-grid">${stat('عدد الموظفين','Employees',lmPortalScopeSnapshot&&(lmPortalHasPermission(access,'employees')||lmPortalDashboardRows!==null)?total:'—','users')}${stat('عدد الإدارات','Departments',lmPortalScopeSnapshot&&(lmPortalHasPermission(access,'employees')||lmPortalDashboardRows!==null)?depts.length:'—','building')}${stat('الحضور اليوم','Attendance today','—','clock')}${stat('نسبة الحضور','Attendance rate','—','users')}</div><section class="lm-manager-requests"><h3>${E(T('طلبات تحتاج إجراء','Requests requiring action'))}</h3><div class="lm-manager-links">${links.map(([p,ar,en])=>'<button type="button" class="lm-manager-link" onclick="showHRPage(\''+p+'\')"><span>'+E(T(ar,en))+'</span><b>—</b><i>‹</i></button>').join('')}</div><p class="lm-manager-note">${E(T('مؤشرات الحضور والطلبات بانتظار الربط','Attendance and request metrics await integration'))}</p></section></div>`;
  return;
 }
 const field=(o,...names)=>{for(const n of names){const v=Object.entries(o||{}).find(([k])=>k.trim().toLowerCase()===n.trim().toLowerCase());if(v&&String(v[1]??'').trim())return v[1]}return ''};
 const group=fn=>{const map=new Map();emp.forEach(e=>{const k=String(fn(e)||'').trim();if(k&&k!=='--')map.set(k,(map.get(k)||0)+1)});return [...map].sort((a,b)=>b[1]-a[1])};
 const departments=group(getEmployeeDept),qual=group(e=>currentLang==='en'?(field(e,'qualification','qualification_en','qualification english')||field(e,'المؤهل')):(field(e,'المؤهل')||field(e,'qualification')));
 const sex=e=>String(field(e,'النوع','الجنس','gender','gender_en','Gender')).trim().toLowerCase();
 const male=emp.filter(e=>/^(ذكر|male|m|man)$/.test(sex(e))).length,female=emp.filter(e=>/^(أنثى|انثى|female|f|woman)$/.test(sex(e))).length,sexKnown=male+female;
 const years=e=>{const raw=field(e,'سنوات الخدمة','years of service','yearsService');const n=Number(raw);if(String(raw).trim()&&Number.isFinite(n)&&n>=0&&n<80)return n;const date=new Date(getHireDate(e));return Number.isFinite(date.getTime())?(Date.now()-date.getTime())/31557600000:null};
 const tenure=emp.map(years).filter(x=>x!==null&&x>=0&&x<80),avgTenure=tenure.length?(tenure.reduce((a,b)=>a+b,0)/tenure.length).toFixed(1):'—';
 const ages=emp.map(e=>{const raw=field(e,'تاريخ الميلاد','date of birth','birthDate','dob');const dt=typeof raw==='number'?new Date((raw-25569)*86400000):new Date(raw);return Number.isFinite(dt.getTime())?(Date.now()-dt.getTime())/31557600000:null}).filter(n=>n!==null&&n>16&&n<100);
 const avgAge=ages.length?Math.round(ages.reduce((a,b)=>a+b,0)/ages.length):'—';
 const dates=group(e=>{const d=getHireDate(e);return String(d).match(/(?:19|20)\d{2}/)?.[0]||''}).sort((a,b)=>a[0].localeCompare(b[0]));
 const governorates=hrGovernorates.map((g,i)=>({name:currentLang==='ar'?g[1]:g[0],n:emp.filter(e=>hrGovIndex(hrGeoField(e))===i).length,i}));const mapped=governorates.reduce((a,b)=>a+b.n,0);
 const insurance=group(e=>field(e,'الحالة التأمينية','insurance status','insuranceStatus'));
 const marital=group(e=>field(e,'الحالة الاجتماعية','marital status','maritalStatus'));
 const serviceBins=[[T('0–5 سنوات','0–5 years'),0],[T('6–10','6–10'),0],[T('11–15','11–15'),0],[T('16–20','16–20'),0],[T('21–25','21–25'),0],[T('26–30','26–30'),0],[T('30+','30+'),0]];
 tenure.forEach(n=>serviceBins[Math.min(6,Math.floor(Math.max(0,n)/5))][1]++);
 const recent=[...emp].filter(e=>{const d=new Date(getHireDate(e));return Number.isFinite(d.getTime())}).sort((a,b)=>new Date(getHireDate(b))-new Date(getHireDate(a))).slice(0,5);
 const icon=(name)=>hrSvgIcon(name,'lm-kpi-icon');
 const card=(ar,en,body,cl='')=>`<section class="lm-card ${cl}"><div class="lm-heading">${E(T(ar,en))}<small>${E(en)}</small></div>${body}</section>`;
 const stat=(ar,en,n,unit,ic)=>`<section class="lm-card"><div class="lm-stathead">${icon(ic)}<div class="lm-heading">${E(T(ar,en))}<small>${E(en)}</small></div></div><div class="lm-value">${E(n)}</div><div class="lm-unit">${E(unit)}</div></section>`;
 const bar=(rows,limit=12)=>{const items=rows.slice(0,limit),max=Math.max(1,...items.map(x=>x[1]));return `<div class="lm-bars">${items.map(([label,n])=>`<div class="lm-bar" title="${E(label)}: ${n}"><b>${n}</b><i style="height:${Math.max(3,n/max*105)}px"></i><small>${E(label)}</small></div>`).join('')}</div>`};
 const person=`<svg class="lm-person" viewBox="0 0 16 26" aria-hidden="true"><circle cx="8" cy="3.5" r="3"/><path d="M5 8h6l2 8-2.5 1-1-5V25h-3v-8H6V25H3V12l-1 5-2-1 2-8z"/></svg>`;
 const genderDots=[];
 // Orthographic sphere: curved latitude bands, perspective scale and shading.
 for(let row=0;row<13;row++){
  const lat=(row-6)*Math.PI/14, ry=112-Math.sin(lat)*93;
  const width=Math.cos(lat)*96;
  const count=Math.max(3,Math.round(12*Math.cos(lat)));
  for(let col=0;col<count;col++){
   const lon=(col-(count-1)/2)/Math.max(1,count-1)*Math.PI*.94;
   const x=114+Math.sin(lon)*width;
   const depth=Math.max(.25,Math.cos(lon)*Math.cos(lat));
   genderDots.push({x,y:ry,depth,row,col});
  }
 }
 const femDots=Math.round(genderDots.length*female/Math.max(1,sexKnown));
 const genderSvg=`<svg class="lm-gender-orb" viewBox="0 0 228 228" aria-label="${T('توزيع النوع','Gender distribution')}"><defs><radialGradient id="lmSphereShade" cx="33%" cy="24%" r="76%"><stop stop-color="#134e78" stop-opacity=".44"/><stop offset=".68" stop-color="#071b37" stop-opacity=".12"/><stop offset="1" stop-color="#031126" stop-opacity=".65"/></radialGradient></defs><circle cx="114" cy="112" r="103" fill="url(#lmSphereShade)" opacity=".65"/>${genderDots.map(({x,y,depth},i)=>`<g transform="translate(${(x-8*depth).toFixed(1)} ${(y-12*depth).toFixed(1)}) scale(${(.36+depth*.38).toFixed(2)})" opacity="${(.5+depth*.5).toFixed(2)}" fill="${i<femDots?'#fb4bdc':'#05caff'}" style="filter:drop-shadow(0 0 2px ${i<femDots?'#fb4bdc':'#05caff'})"><circle cx="8" cy="3.5" r="3"/><path d="M5 8h6l2 8-2.5 1-1-5V25h-3v-8H6V25H3V12l-1 5-2-1 2-8z"/></g>`).join('')}</svg>`;
 const gender=sexKnown?`<div class="lm-gender-body">${genderSvg}<div class="lm-gender-stats"><strong class="female">${Math.round(female/sexKnown*100)}%</strong>${T('إناث','Female')} · ${female}<strong>${Math.round(male/sexKnown*100)}%</strong>${T('ذكور','Male')} · ${male}</div></div>`:`<div class="lm-blank">${T('بيانات النوع غير متاحة','Gender data unavailable')}</div>`;
 const palette=['#00c7fa','#7767ff','#ffae45','#ee39d4','#21d7bc'];
 const ring=(rows,known)=>{const shown=rows.slice(0,5);let pos=0;const gradient=shown.map(([_,n],i)=>{const start=pos;pos+=n/Math.max(1,known)*100;return `${palette[i]} ${start}% ${pos}%`}).join(',');return `<div class="lm-ringwrap"><div class="lm-ring" style="background:conic-gradient(${gradient||'#203552 0% 100%'},#203552 ${pos}% 100%)"><b title="${E(rows[0]?.[0]||'')}">${known?Math.round(rows[0][1]/known*100):0}%<small>${E(rows[0]?.[0]||'')}</small></b></div><div class="lm-legend">${shown.map(([label,n],i)=>`<div><i style="background:${palette[i]}"></i><span title="${E(label)}">${E(label)}</span><b>${n}</b></div>`).join('')}</div></div>`};
 const qualChoices=group(e=>currentLang==='en'?(field(e,'qualification','qualification_en','qualification english')||field(e,'المؤهل')):(field(e,'المؤهل')||field(e,'qualification')));
 const qualificationGauge=`<div class="lm-qual-gauge"><label for="lm-qual-select">${T('اختر المؤهل العلمي','Select qualification')}</label><select id="lm-qual-select" onchange="lmUpdateQualGauge(this.value)"><option value="">${T('بدون اختيار','None selected')}</option>${qualChoices.map(([label,n],i)=>`<option value="${i}">${E(label)} (${n})</option>`).join('')}</select><div class="lm-speedometer" role="meter" aria-label="${T('نسبة المؤهل المختار','Selected qualification percentage')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><svg viewBox="0 0 240 137" aria-hidden="true"><defs><linearGradient id="lmRpmGradient" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#9bdfff"/><stop offset="32%" stop-color="#26cfff"/><stop offset="68%" stop-color="#0874ff"/><stop offset="100%" stop-color="#a54aff"/></linearGradient><filter id="lmRpmGlow"><feGaussianBlur stdDeviation="2" result="glow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><path d="M 20 116 A 100 100 0 0 1 220 116" fill="none" stroke="#243a5c" stroke-width="13" stroke-linecap="round"/><path id="lm-speed-arc" d="M 20 116 A 100 100 0 0 1 220 116" fill="none" stroke="url(#lmRpmGradient)" stroke-width="13" stroke-linecap="round" stroke-dasharray="314.159 314.159" stroke-dashoffset="314.159" filter="url(#lmRpmGlow)"/><g id="lm-rpm-ticks">${Array.from({length:11},(_,i)=>{const a=Math.PI-i*Math.PI/10;const x1=120+80*Math.cos(a),y1=116-80*Math.sin(a),x2=120+89*Math.cos(a),y2=116-89*Math.sin(a);return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#87a9d3" stroke-width="1.5"/>`}).join('')}</g><g id="lm-speed-needle" transform="rotate(0 120 116)" style="transition:transform .65s cubic-bezier(.18,.78,.2,1)"><path d="M 31 116 L 111 111 L 124 116 L 111 121 Z" fill="#ffbd48" stroke="#fff0a5" stroke-width="1.1" filter="url(#lmRpmGlow)"/><path d="M 47 115 L 112 114" stroke="#fff5ce" stroke-width="1" opacity=".85"/><circle cx="120" cy="116" r="9" fill="#102c4e" stroke="#f4c46c" stroke-width="2.5"/><circle cx="120" cy="116" r="3.5" fill="#e6f6ff"/></g><text x="13" y="135" fill="#92bce2" font-size="10">0</text><text x="215" y="135" fill="#92bce2" font-size="10">100</text></svg><div class="lm-speed-center"><strong id="lm-speed-pct">0%</strong><small id="lm-speed-count">${T('اختر مؤهلًا','Select a qualification')}</small></div></div><div class="lm-qual-foot">${T('النسبة من إجمالي الموظفين ذوي المؤهل المسجل','Share of employees with a recorded qualification')}</div></div>`;
 window.lmQualChoices=qualChoices;window.lmQualKnown=qualChoices.reduce((n,x)=>n+x[1],0);
 const orgRows=departments.slice(0,12),left=orgRows.filter((_,i)=>i%2===0),right=orgRows.filter((_,i)=>i%2===1);
 const orgSide=(rows,side)=>`<div class="lm-orgside ${side}">${rows.map(([name,n])=>`<div class="lm-orgitem" title="${E(name)}"><span>${E(name)}</span><b>${n}</b></div>`).join('')}</div>`;
 const orgCurves=Array.from({length:6},(_,i)=>{const y=19+i*40;return `<path d="M 44 121 Q 39 ${y} 35 ${y}"/><path class="r" d="M 56 121 Q 61 ${y} 65 ${y}"/>`}).join('');
 const org=`<div class="lm-org">${orgSide(left,'left')}<div class="lm-orgcenter"><img class="lm-orglogo" src="logo.png" alt="Lacto Misr"></div>${orgSide(right,'right')}<svg class="lm-orgsvg" viewBox="0 0 100 242" preserveAspectRatio="none">${orgCurves}</svg></div>`;
 const hire=dates.slice(-12),maxH=Math.max(1,...hire.map(x=>x[1]));const pts=hire.map(([_,n],i)=>[18+i*560/Math.max(1,hire.length-1),155-n/maxH*118]);const line=pts.map(p=>p.join(',')).join(' ');
 const trend=hire.length>1?`<svg class="lm-spark" viewBox="0 0 600 175" preserveAspectRatio="none"><defs><linearGradient id="lmGrad" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#8c4bff" stop-opacity=".4"/><stop offset="1" stop-color="#004ad5" stop-opacity="0"/></linearGradient></defs><path d="M ${pts.map(p=>p.join(' ')).join(' L ')} L 578 165 L 18 165 Z" fill="url(#lmGrad)"/><polyline points="${line}" fill="none" stroke="#13d8ff" stroke-width="3"/>${pts.map((p,i)=>`<g><title>${E(hire[i][0])}: ${hire[i][1]} ${T('تعيين','hires')}</title><circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#fff"/><text x="${p[0]}" y="${Math.max(13,p[1]-10)}" text-anchor="middle" fill="#d7f6ff" font-size="13" font-weight="bold">${hire[i][1]}</text></g>`).join('')}</svg><div class="lm-trend-axis">${hire.map(([year,n])=>`<span title="${year}: ${n}"><b>${year}</b><small>${n}</small></span>`).join('')}</div><div class="lm-note">${T('عدد التعيينات حسب سنة التعيين (وليس إجمالي الموظفين التاريخي)','Hires by hiring year (not historical headcount)')}</div>`:`<div class="lm-blank">${T('بيانات التعيين غير كافية','Insufficient hiring data')}</div>`;
 const egypt=`<div class="lm-geo-controls"><label for="lm-gov-slicer">${T('المحافظة','Governorate')}</label><select id="lm-gov-slicer" onchange="lmFilterGovernorate(this.value)"><option value="">${T('كل المحافظات','All governorates')}</option>${governorates.map(g=>`<option value="${g.i}">${E(g.name)} (${g.n})</option>`).join('')}</select></div><div class="lm-mapbody lm-egypt-real"><svg id="hr-real-egypt-map" viewBox="0 0 540 500" role="img" aria-label="${T('خريطة محافظات مصر','Egypt governorates map')}"><text x="270" y="245" text-anchor="middle" fill="#8fdcff" font-size="17">${T('جار تحميل المحافظات','Loading governorates')}</text></svg><div class="lm-geo-tooltip" id="hr-geo-tooltip">${T('مرر المؤشر على المحافظة لمعرفة عدد الموظفين','Hover over a governorate to see employee count')} · ${mapped}/${total}</div></div>`;
 const world=`<div class="lm-mapbody lm-world-real"><img src="world-map.svg" alt="${T('خريطة العالم','World map')}" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><p class="lm-map-missing" hidden>${T('ملف world-map.svg غير موجود بجانب البورتال — ضعه بجانب index.html','world-map.svg is missing — place it beside index.html')}</p><div class="lm-geo-tooltip">${T('جميع الموظفين المسجلين في مصر؛ لا توجد بيانات توزيع دولي','Recorded employees are in Egypt; no international distribution available')}</div></div>`;
 const notifications=`<div class="lm-notifications"><div class="lm-notify-head"><strong id="lm-notification-count">—</strong><span id="lm-notification-label">${T('يلزم اتصال إدارة ESS لقراءة الطلبات المعلقة','Connect ESS admin to read pending requests')}</span></div><div class="lm-notify-list" id="lm-notification-list" aria-live="polite"></div><button type="button" onclick="showHRPage('notifications')">${T('عرض جميع الطلبات','View all requests')} ↗</button></div>`;
 const overtimeKpi=lmDashboardOtKpiMarkup();
 root.innerHTML=`<div class="lm-board"><div class="lm-row lm-top">${stat('إجمالي الموظفين','Total Employees',total,T('موظف','Employees'),'users')}${stat('عدد الإدارات','Total Departments',departments.length,T('إدارة','Departments'),'building')}${stat('متوسط سنوات الخدمة','Average Service Years',avgTenure,T('سنة','Years'),'clock')}${stat('متوسط العمر','Average Age',avgAge,T('سنة','Years'),'users')}${lmDashboardAttendanceMarkup()}${overtimeKpi}</div><div class="lm-row lm-middle">${card('توزيع الموظفين حسب النوع','Employees by Gender',gender)}${card('توزيع الموظفين حسب الإدارات','Employees by Departments',org)}${card('التوزيع الجغرافي (العالم)','Employees by Country',world)}${card('التوزيع الجغرافي في مصر','Employees in Egypt',egypt)}</div><div class="lm-row lm-charts">${card('عدد الموظفين حسب الإدارات','Employees by Department',bar(departments))}${card('تطور عدد الموظفين','Employees Trend',trend)}${card('المؤهلات العلمية','Qualifications',qualificationGauge)}</div><div class="lm-row lm-bottom">${card('حالة التأمين','Insurance Status',ring(insurance,insurance.reduce((s,x)=>s+x[1],0)))}${card('الحالة الاجتماعية','Marital Status',ring(marital,marital.reduce((s,x)=>s+x[1],0)))}${card('سنوات الخدمة','Years of Service',bar(serviceBins,7))}${card('ملخص الإشعارات والطلبات','Requests & Notifications',notifications)}</div><div class="lm-note">${T('جميع الأرقام من بيانات الموظفين الحالية؛ الخرائط توضيحية وتظهر المحافظات المسجلة فقط.','All counts from current employee records; maps are illustrative and governorate markers use recorded values only.')}</div></div>`;
 if(typeof hrRenderGeographicEgypt==='function')hrRenderGeographicEgypt(governorates.map(g=>g.n));
 lmRefreshNotificationUI();
 lmDashboardOtSchedule();
 lmDashboardAttendanceSchedule();
}

// Read-only ESS pending request badge; no new Firebase writes or authentication bypass.
let lmEssBadgeRefs=[];let lmEssBadgeValues={};let lmEssBadgeErrors=new Set();
function lmPendingStatus(path,req){const s=String(req?.verificationStatus??req?.status??'').toUpperCase();return path==='attendance_requests'?(s==='PENDING_REVIEW'||s==='HELD'):(s==='PENDING'||s==='PENDING_REVIEW');}
function lmRefreshNotificationUI(){
 const connected=typeof essPilotReady==='function'&&essPilotReady();
 const badge=document.getElementById('lm-header-badge'),count=document.getElementById('lm-notification-count'),label=document.getElementById('lm-notification-label'),list=document.getElementById('lm-notification-list');
 if(!connected){if(badge)badge.hidden=true;if(count)count.textContent='—';if(label)label.textContent=hrText('اتصل بإدارة ESS لعرض الطلبات','Connect ESS admin to view requests');if(list)list.textContent='';return;}
 const pending=[];
 for(const [path,ar,en] of essPaths){
  if(path==='attendance_requests')continue; // Attendance ledger belongs exclusively to attendance module.
  const byCode=lmEssBadgeValues[path]||{};
  for(const [code,requests] of Object.entries(byCode)){
   if(!requests||typeof requests!=='object')continue;
   for(const [id,req] of Object.entries(requests)){
    if(!req||typeof req!=='object'||!lmPendingStatus(path,req))continue;
    pending.push({path,code,id,req,type:hrText(ar,en),time:Number(req.timestamp||req.createdAt||0)});
   }
  }
 }
 pending.sort((a,b)=>b.time-a.time);
 const total=pending.length;
 if(badge){
  // Bell counts every actionable ESS request, including attendance; dashboard summary remains unchanged.
  let attendancePending=0;
  for(const requests of Object.values(lmEssBadgeValues.attendance_requests||{})){
   if(requests&&typeof requests==='object')for(const req of Object.values(requests))
    if(req&&typeof req==='object'&&lmPendingStatus('attendance_requests',req))attendancePending++;
  }
  const bellTotal=total+attendancePending;
  badge.hidden=bellTotal===0;
  badge.textContent=bellTotal>99?'99+':String(bellTotal);
 }
 if(count)count.textContent=lmEssBadgeErrors.size?'—':String(total);
 if(label)label.textContent=lmEssBadgeErrors.size?hrText('تعذر قراءة بعض مصادر الطلبات','Some request sources unavailable'):hrText('طلبات معلقة للمراجعة','Pending requests for review');
 if(list){
  if(lmEssBadgeErrors.size){list.innerHTML=`<div class="lm-notify-empty">${hrText('الملخص غير مكتمل: تعذر قراءة بعض المسارات','Summary incomplete: some sources could not be read')}</div>`;}
  else if(!total){list.innerHTML=`<div class="lm-notify-empty">${hrText('لا توجد طلبات معلقة حاليًا','No pending requests right now')}</div>`;}
  else list.innerHTML=pending.slice(0,4).map(r=>{
   const employee=(allEmployees||[]).find(e=>String(getEmployeeCode(e))===String(r.code));
   const nameAr=employee?lmArabicField(employee,'اسم الموظف','الاسم بالعربية','الاسم','employee_name_ar','name_ar'):'';
   const nameEn=employee?lmEnglishField(employee,'emp_name _en','employee_name_en','name_en','english name','full_name_en','full name en'):'';
   const preferred=currentLang==='en'?nameEn:nameAr;
   const displayName=preferred||hrText('موظف','Employee')+' '+r.code;
   const rawPhoto=employee?getField(employee,'photoUrl','photo','رابط الصورة','الصورة'):'';
   // Only trusted image schemes; employee data is rendered as escaped text/attributes.
   const photo=typeof rawPhoto==='string'&&/^(https:\/\/|data:image\/(?:png|jpeg|webp);base64,)/i.test(rawPhoto.trim())?rawPhoto.trim():'';
   const avatar=photo?`<img class="lm-notify-avatar" src="${essEscape(photo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="lm-notify-avatar-fallback" hidden aria-hidden="true">♙</span>`:`<span class="lm-notify-avatar-fallback" aria-hidden="true">♙</span>`;
   return `<button type="button" class="lm-notify-item" onclick="showHRPage('${r.path==='attendance_requests'?'attendance':'notifications'}')" title="${essEscape(r.type)} — ${essEscape(displayName)}"><span class="lm-notify-person">${avatar}</span><span class="lm-notify-info"><b class="lm-notify-who" dir="auto">${essEscape(displayName)}</b><small class="lm-notify-type">${essEscape(r.type)}</small></span><span class="lm-notify-pending" title="${hrText('بانتظار المراجعة','Pending review')}">●</span></button>`;
  }).join('')+(total>4?`<div class="lm-notify-more">+${total-4} ${hrText('طلبات أخرى','more requests')}</div>`:'');
 }
}
function lmStartESSBadge(){
 lmEssBadgeRefs.forEach(([ref,cb])=>ref.off('value',cb));lmEssBadgeRefs=[];lmEssBadgeValues={};lmEssBadgeErrors.clear();
 if(typeof essPilotReady!=='function'||!essPilotReady()){lmRefreshNotificationUI();return;}
 for(const [path] of essPaths){const ref=essDb.ref(path);const cb=s=>{lmEssBadgeValues[path]=s.val()||{};lmEssBadgeErrors.delete(path);lmRefreshNotificationUI()};ref.on('value',cb,()=>{lmEssBadgeErrors.add(path);lmRefreshNotificationUI()});lmEssBadgeRefs.push([ref,cb]);}
}
essAuth.onAuthStateChanged(()=>lmStartESSBadge());

function lmEnglishField(emp,...keys){
 const norm=s=>String(s).trim().toLowerCase().replace(/\s+/g,' ').replace(/[_-]+/g,' ');
 for(const key of keys){const match=Object.entries(emp||{}).find(([k,v])=>norm(k)===norm(key)&&String(v??'').trim());if(match)return String(match[1]).trim();}
 return '';
}
function lmArabicField(emp,...keys){
 for(const key of keys){const match=Object.entries(emp||{}).find(([k,v])=>k.trim()===key.trim()&&String(v??'').trim());if(match)return String(match[1]).trim();}
 return '';
}
function lmUpdateHeaderIdentity(){
 const emp=(allEmployees||[]).find(e=>String(getEmployeeCode(e))===String(currentUserData?.code||PORTAL_ADMIN_CODE))||(!portalIsAdmin()?currentUserData:null);
 const name=document.getElementById('lm-header-name'),job=document.getElementById('lm-header-job'),photo=document.getElementById('lm-header-photo'),flag=document.getElementById('lm-role-flag');
 if(name){const record=emp||currentUserData||{};name.textContent=(currentLang==='en'?(lmEnglishField(record,'emp_name _en','employee_name_en','name_en','english name','full_name_en','full name en','الاسم بالإنجليزي')||lmEnglishField(currentUserData||{},'name_en','english_name')):(lmArabicField(record,'اسم الموظف','الاسم بالعربية','الاسم','employee_name_ar','name_ar')||lmArabicField(currentUserData||{},'name_ar')))|| (portalIsAdmin()?(emp?getEmployeeName(emp):hrText('مسؤول النظام','System Admin')):(emp&&getEmployeeName(emp)!=='--'?getEmployeeName(emp):hrText('الموظف ','Employee ')+String(currentUserData?.code||'')));name.dir=currentLang==='ar'?'rtl':'ltr';}
 if(job)job.textContent=emp?(currentLang==='en'?(lmEnglishField(emp,'job title ','job_title_en','jobTitleEn','jobTitle')||'—'):(lmArabicField(emp,'الوظيفة','المسمى الوظيفي')||getEmployeeJob(emp))):hrText('مدير النظام','System Administrator');
 const url=emp?getField(emp,'photoUrl','photo','الصورة','رابط الصورة'):'';
 if(photo){if(typeof url==='string'&&(/^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i).test(url)){photo.src=url;photo.hidden=false;photo.parentElement?.classList.add('has-photo')}else{photo.hidden=true;photo.parentElement?.classList.remove('has-photo');}}
 // Flag represents server-verified Portal role only. No client-controlled privilege escalation.
 if(flag){flag.style.color=portalIsAdmin()?'#ff4268':'#3aa8ff';flag.title=portalIsAdmin()?hrText('صلاحية مدير النظام','System administrator role'):hrText('صلاحية المستخدم','User role');}
}

// Read-only governorate slicer: highlights an existing map feature, never edits records.
function lmFilterGovernorate(value){
 const svg=document.getElementById('hr-real-egypt-map');if(!svg)return;
 const idx=value===''?-1:Number(value);const selected=idx<0?'':hrNormalize(currentLang==='ar'?hrGovernorates[idx]?.[1]:hrGovernorates[idx]?.[0]);
 let count=0;svg.querySelectorAll('.hr-egypt-region').forEach(path=>{
  const match=idx<0||hrGovIndex(path.dataset.geoName)===idx;path.style.opacity=match?'1':'.14';
  if(idx>=0&&match)count=Number(path.dataset.geoCount||0);
 });
 const label=document.getElementById('hr-geo-tooltip');
 if(label&&idx>=0)label.textContent=(currentLang==='ar'?hrGovernorates[idx][1]:hrGovernorates[idx][0])+' — '+count+' '+hrText('موظف','employees');
 if(label&&idx<0)label.textContent=hrText('اختر محافظة أو مرر المؤشر لعرض عدد الموظفين','Select or hover over a governorate to view employee count');
}

// Dashboard-only, read-only qualification slicer. No data writes.
function lmUpdateQualGauge(value){
 const pct=document.getElementById('lm-speed-pct'),count=document.getElementById('lm-speed-count'),needle=document.getElementById('lm-speed-needle'),arc=document.getElementById('lm-speed-arc');
 if(!pct||!count||!needle||!arc)return;
 const row=value===''?null:(window.lmQualChoices||[])[Number(value)];
 const n=row?row[1]:0,percent=row&&window.lmQualKnown?Math.min(100,Math.max(0,Math.round(n/window.lmQualKnown*100))):0;
 pct.textContent=percent+'%';count.textContent=row?(n+' '+(currentLang==='ar'?'موظف':'employees')):(currentLang==='ar'?'اختر مؤهلًا':'Select a qualification');
 const a=Math.PI*(1-percent/100);
 needle.style.transform='rotate('+(180*percent/100).toFixed(2)+'deg)';
 arc.style.strokeDashoffset=String(314.159*(1-percent/100));
 const meter=pct.closest('[role="meter"]');if(meter)meter.setAttribute('aria-valuenow',String(percent));
}


/* Lacto Misr date picker: presentation-only; input values remain YYYY-MM-DD */
(function(){
 let active=null;
 const iso=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))?String(v):'';
 function dateCandidate(key){return /(?:تاريخ|date|dob|birth|hire|joining|expiry|expiration)/i.test(key)&&!/(?:تاريخ.*(رقم|عدد)|update|created|modified|timestamp)/i.test(key);}
 function close(){if(active){active.remove();active=null;}}
 function show(input){
  if(input.disabled||(input.readOnly&&!input.classList.contains('lm25-calendar-value')))return;
  close();const pop=document.createElement('div');pop.className='lm-date-pop';pop.dir=typeof currentLang!=='undefined'&&currentLang==='en'?'ltr':'rtl';pop.setAttribute('role','dialog');pop.setAttribute('aria-label',pop.dir==='rtl'?'اختيار التاريخ':'Choose date');
  const chosen=iso(input.value);const now=new Date();let year=chosen?+chosen.slice(0,4):now.getFullYear(),month=chosen?+chosen.slice(5,7)-1:now.getMonth();
  const ar=pop.dir==='rtl';const months=ar?['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']:['January','February','March','April','May','June','July','August','September','October','November','December'];
  const week=ar?['ح','ن','ث','ر','خ','ج','س']:['Su','Mo','Tu','We','Th','Fr','Sa'];
  function draw(){pop.replaceChildren();const top=document.createElement('div');top.className='lm-date-top';
   const prev=document.createElement('button');prev.type='button';prev.textContent='‹';prev.setAttribute('aria-label',ar?'الشهر السابق':'Previous month');prev.onclick=()=>{month--;if(month<0){month=11;year--;}draw();};
   const next=document.createElement('button');next.type='button';next.textContent='›';next.setAttribute('aria-label',ar?'الشهر التالي':'Next month');next.onclick=()=>{month++;if(month>11){month=0;year++;}draw();};
   const m=document.createElement('select');months.forEach((name,i)=>{const o=document.createElement('option');o.value=i;o.textContent=name;o.selected=i===month;m.append(o);});m.onchange=()=>{month=+m.value;draw();};
   const y=document.createElement('select');for(let n=1900;n<=2100;n++){const o=document.createElement('option');o.value=n;o.textContent=n;o.selected=n===year;y.append(o);}y.onchange=()=>{year=+y.value;draw();};
   top.append(prev,m,y,next);pop.append(top);
   const grid=document.createElement('div');grid.className='lm-date-grid';week.forEach(w=>{const el=document.createElement('span');el.className='lm-date-weekday';el.textContent=w;grid.append(el);});
   const first=new Date(year,month,1).getDay(),total=new Date(year,month+1,0).getDate();for(let i=0;i<first;i++)grid.append(document.createElement('span'));
   for(let day=1;day<=total;day++){const b=document.createElement('button');b.type='button';b.className='lm-date-day';b.textContent=day;const val=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;if(val===chosen)b.classList.add('is-selected');if(year===now.getFullYear()&&month===now.getMonth()&&day===now.getDate())b.classList.add('is-today');b.onclick=()=>{input.value=val;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));close();};grid.append(b);}pop.append(grid);
   const footer=document.createElement('div');footer.className='lm-date-footer';const today=document.createElement('button');today.type='button';today.textContent=ar?'اليوم':'Today';today.onclick=()=>{const d=new Date(),v=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));close();};const clear=document.createElement('button');clear.type='button';clear.textContent=ar?'مسح':'Clear';clear.onclick=()=>{input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));close();};footer.append(clear,today);pop.append(footer);
  }
  draw();const modal=input.closest('dialog[open]');if(modal){modal.append(pop);if(typeof pop.showPopover==='function'){pop.setAttribute('popover','manual');pop.style.margin='0';pop.style.inset='auto';pop.showPopover();}}else document.body.append(pop);active=pop;const r=input.getBoundingClientRect();let left=Math.min(Math.max(12,r.left),Math.max(12,window.innerWidth-pop.offsetWidth-12)),top=r.bottom+6;if(top+pop.offsetHeight>window.innerHeight-8)top=Math.max(8,r.top-pop.offsetHeight-6);pop.style.left=left+'px';pop.style.top=top+'px';
 }
 function attach(input){if(input.dataset.lmDateReady)return;const key=input.dataset.fahdKey||input.name||input.id||'';if(input.type!=='date'&&!input.classList.contains('lm25-calendar-value')&&!(input.closest('#fahd-fields')&&dateCandidate(key)))return;
  // Do not change the type of legacy profile fields: they may hold Excel serials or display strings.
  if(input.type!=='date'&&!input.classList.contains('lm25-calendar-value')&&input.value&&!iso(input.value))return;
  input.dataset.lmDateReady='1';const wrap=document.createElement('span');wrap.className='lm-date-shell';input.parentNode.insertBefore(wrap,input);wrap.append(input);const btn=document.createElement('button');btn.type='button';btn.className='lm-date-trigger';btn.textContent='▦';btn.setAttribute('aria-label','Choose date / اختيار التاريخ');btn.onclick=()=>show(input);wrap.append(btn);
  // The calendar opens ONLY from the dedicated button, never from the input.
  if(input.type==='date'){input.setAttribute('tabindex','-1');input.setAttribute('aria-label',input.getAttribute('aria-label')||'Date selected using calendar button');}
 }
 function scan(){document.querySelectorAll('input[type="date"],input.lm25-calendar-value,#fahd-fields input[data-fahd-key]').forEach(attach);}
 document.addEventListener('click',e=>{if(active&&!active.contains(e.target)&&!e.target.closest('.lm-date-trigger'))close();},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});window.addEventListener('resize',close);window.addEventListener('scroll',close,true);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{scan();new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});});else{scan();new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});}
})();


// MASS HIRING phase 1: employee-only, schema-aligned, create-only with row-level audit.
const lmMass={rows:[],errors:[],file:'',busy:false,valid:false};
const lmMassReserved=new Set(['password','authUid','photo','photoUrl','_firebasePath','_firebaseKey','hr_custom_fields']);
function lmMassMessage(ar,en){return currentLang==='ar'?ar:en;}
function lmMassCode(x){const s=String(x??'').trim();return /^\d{1,12}$/.test(s)?s:'';}
function lmMassSchema(){
 const fields=new Set(['code','الكود','اسم الموظف ','emp_name _en']);
 // Preserve actual Firebase keys including trailing spaces; never guess translations.
 for(const emp of allEmployees)for(const k of Object.keys(emp))if(!k.startsWith('_')&&!lmMassReserved.has(k)&&typeof emp[k]!=='object')fields.add(k);
 for(const [, , ,ar,en] of FAHD_PAIRS) {fields.add(ar);fields.add(en);}
 for(const [, , ,ar,en] of FAHD_COMMON){fields.add(ar);fields.add(en);}
 return ['code',...Array.from(fields).filter(k=>k!=='code'&&k!=='الكود'),...Object.keys(lmCustomFieldDefinitions).filter(k=>/^cf_[a-z0-9_]{1,50}$/.test(k)).flatMap(k=>['hr_custom_fields/'+k+'/valueAr','hr_custom_fields/'+k+'/valueEn'])];
}
function lmOpenMassHiring(){
 if(!portalIsAdmin()){showToast(lmMassMessage('هذه العملية تتطلب حساب الإدارة','Admin account required'),true);return;}
 document.getElementById('lm-mass-workspace')?.classList.remove('hidden');
 document.getElementById('lm-mass-hint').textContent=lmMassMessage('القالب يستخدم مفاتيح حقول الموظفين الفعلية. كل صف يمثل موظفًا جديدًا. لا استبدال ولا تعديل للسجلات الحالية.','Template uses actual employee field keys. Each row is a new employee. Existing records are never replaced or edited.');
}
function lmCloseMassHiring(){if(lmMass.busy)return;document.getElementById('lm-mass-workspace')?.classList.add('hidden');}
function lmMassSafeText(id,value){const el=document.getElementById(id);if(el)el.textContent=value;}
function lmDownloadHiringTemplate(){
 if(!window.XLSX){lmMassSafeText('lm-mass-errors','Excel library unavailable');return;}
 const keys=lmMassSchema();
 const sheet=XLSX.utils.aoa_to_sheet([keys]);sheet['!cols']=keys.map(k=>({wch:Math.min(38,Math.max(15,k.length+5))}));
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,sheet,'Employees');
 const defs=Object.entries(lmCustomFieldDefinitions).filter(([k])=>/^cf_[a-z0-9_]{1,50}$/.test(k));
 if(defs.length){const help=[['Field Key','Arabic label','English label'],...defs.map(([k,v])=>[k,v.labelAr||'',v.labelEn||''])];XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(help),'Custom Fields Guide');}
 XLSX.writeFile(wb,'LactoMisr_Mass_Hiring_Template.xlsx');
}
function lmMassNormalized(s){return String(s??'').trim().replace(/\s+/g,' ').toLowerCase();}
function lmMassDate(v){
 if(typeof v==='number'&&window.XLSX){const d=XLSX.SSF.parse_date_code(v);return d?`${d.d}/${d.m}/${d.y}`:String(v);}
 if(v instanceof Date&&!Number.isNaN(v.getTime()))return `${v.getDate()}/${v.getMonth()+1}/${v.getFullYear()}`;
 return String(v??'').trim();
}
function lmMassRows(raw,keys){
 const normKeys=new Map();keys.forEach(k=>{const n=lmMassNormalized(k);if(!normKeys.has(n))normKeys.set(n,[]);normKeys.get(n).push(k);});
 const issues=[];for(const [n,list] of normKeys)if(list.length>1)issues.push('Ambiguous duplicate columns: '+list.join(' / '));
 const allowed=lmMassSchema(),schema=new Map();for(const k of allowed){const n=lmMassNormalized(k);if(!schema.has(n))schema.set(n,[]);schema.get(n).push(k);}
 const mapping={};for(const header of keys){const n=lmMassNormalized(header);if(!n)continue;
  if(n==='الكود'||n==='code'){mapping[header]='code';continue;}
  if(/^hr_custom_fields\/(cf_[a-z0-9_]{1,50})\/(valueAr|valueEn)$/.test(header)){
   const match=header.match(/^hr_custom_fields\/(cf_[a-z0-9_]{1,50})\/(valueAr|valueEn)$/);
   if(Object.hasOwn(lmCustomFieldDefinitions,match[1]))mapping[header]=header;else issues.push('Unknown custom field: '+header);
   continue;
  }
  if(lmMassReserved.has(header)||header.startsWith('_')){issues.push('Protected column: '+header);continue;}
  const matches=schema.get(n)||[];if(matches.length===1)mapping[header]=matches[0];else if(matches.length>1)issues.push('Ambiguous field: '+header);else issues.push('Unknown column: '+header);
 }
 const codes=new Set(allEmployees.map(e=>lmMassCode(getEmployeeCode(e))));const seen=new Set();const parsed=[];
 raw.forEach((row,i)=>{const data={};const rowIssues=[];
  for(const [h,k] of Object.entries(mapping)){let v=row[h];if(v===null||v===undefined||v==='')continue;v=/تاريخ|date|dob/i.test(k)?lmMassDate(v):String(v).trim();if(!v)continue;
   if(k.startsWith('hr_custom_fields/')){const [,field,prop]=k.split('/');data.hr_custom_fields??={};data.hr_custom_fields[field]??={valueAr:'',valueEn:''};data.hr_custom_fields[field][prop]=v;}
   else data[k]=v;
  }
  const code=lmMassCode(data.code);if(!code)rowIssues.push('Invalid numeric employee code');
  if(code&&codes.has(code))rowIssues.push('Employee code already exists');
  if(code&&seen.has(code))rowIssues.push('Duplicate employee code in file');
  if(code)seen.add(code);
  if(!data['اسم الموظف ']||!data['emp_name _en'])rowIssues.push('Arabic and English employee names are required');
  if(code){data.code=code;data['الكود']=code;}
  for(const k of Object.keys(lmCustomFieldDefinitions))if(/^cf_[a-z0-9_]{1,50}$/.test(k)){data.hr_custom_fields??={};data.hr_custom_fields[k]??={valueAr:'',valueEn:''};}
  const age=fahdAge(data['تاريخ الميلاد']);if(age){data['السن حتى تاريخه ']=age;data['age to date']=age;}
  parsed.push({line:i+2,code,data,issues:rowIssues});
 });
 return {parsed,issues,mapping};
}
async function lmReadMassHiring(input){
 const file=input.files?.[0];lmMass.valid=false;lmMass.rows=[];document.getElementById('lm-mass-commit').disabled=true;
 if(!file)return;if(!window.XLSX){lmMassSafeText('lm-mass-errors','Excel parser unavailable');return;}
 if(file.size>5*1024*1024){lmMassSafeText('lm-mass-errors','File exceeds 5 MB');return;}
 lmMassSafeText('lm-mass-filename',file.name);
 try{
  const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:false});const sheet=wb.Sheets[wb.SheetNames[0]];
  const grid=XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:true,blankrows:false});
  if(grid.length<2)throw Error('Sheet contains no employee rows');if(grid.length>501)throw Error('Maximum 500 employee rows per import');
  const keys=grid[0].map(v=>String(v??''));if(keys.some(k=>!k.trim()))throw Error('Blank column header');
  const records=grid.slice(1).filter(r=>r.some(v=>String(v??'').trim()!==''));
  const rows=records.map(r=>Object.fromEntries(keys.map((k,i)=>[k,r[i]??''])));
  const {parsed,issues}=lmMassRows(rows,keys);lmMass.rows=parsed;lmMass.errors=issues;lmMass.file=file.name;
  const invalid=parsed.filter(r=>r.issues.length);lmMass.valid=issues.length===0&&invalid.length===0&&parsed.length>0;
  lmMassSafeText('lm-mass-summary',`${lmMassMessage('إجمالي الصفوف','Total rows')}: ${parsed.length} · ${lmMassMessage('صالحة','Valid')}: ${parsed.length-invalid.length} · ${lmMassMessage('مرفوضة','Rejected')}: ${invalid.length} · ${lmMassMessage('أخطاء الأعمدة','Column issues')}: ${issues.length}`);
  lmMassSafeText('lm-mass-errors',[...issues,...invalid.slice(0,25).map(r=>`Row ${r.line} (${r.code||'?'}): ${r.issues.join('; ')}`)].join('\n'));
  const preview=parsed.slice(0,30);const cols=['code','اسم الموظف ','emp_name _en','الإدارة ','department ','الوظيفة','job title '];
  const table=document.createElement('table'),thead=document.createElement('thead'),tr=document.createElement('tr');
  for(const k of ['Row',...cols,'Status']){const th=document.createElement('th');th.textContent=k;tr.append(th);}thead.append(tr);table.append(thead);
  const tbody=document.createElement('tbody');for(const row of preview){const t=document.createElement('tr');for(const v of [row.line,...cols.map(k=>row.data[k]||''),row.issues.length?row.issues.join('; '):'✓']){const td=document.createElement('td');td.textContent=v;t.append(td);}tbody.append(t);}table.append(tbody);
  document.getElementById('lm-mass-preview').replaceChildren(table);
  lmMassSafeText('lm-mass-status',lmMass.valid?lmMassMessage('جاهز للتأكيد بعد المراجعة','Ready for review and confirmation'):lmMassMessage('أصلح الأخطاء ثم أعد رفع الملف','Fix errors and upload again'));
  document.getElementById('lm-mass-commit').disabled=!lmMass.valid;
 }catch(e){lmMassSafeText('lm-mass-errors',e.message);lmMassSafeText('lm-mass-status','');document.getElementById('lm-mass-preview').replaceChildren();}
}
async function lmCommitMassHiring(){
 if(!lmMass.valid||lmMass.busy||!portalIsAdmin())return;
 const rows=lmMass.rows;if(!await lmDialog(lmMassMessage(`تأكيد إنشاء ${rows.length} موظف جديد؟ لن يتم تعديل أي سجل موجود.`,`Create ${rows.length} new employees? Existing records will not be changed.`)))return;
 lmMass.busy=true;document.getElementById('lm-mass-commit').disabled=true;
 const batchId=db.ref('hr_imports').push().key;let created=0,skipped=0;const failures=[],createdCodes=[];
 try{
  // Fresh DB check: prevents using a stale employee list as an overwrite decision.
  const latest=await db.ref(PORTAL_EMPLOYEE_COLLECTION).once('value');const present=new Set(Object.keys(latest.val()||{}));
  for(const row of rows){
   if(present.has(row.code)){skipped++;failures.push(row.code+': already exists');continue;}
   try{
    // Firebase transaction commits only if no employee record exists at this exact key.
    const ref=db.ref(PORTAL_EMPLOYEE_COLLECTION+'/'+row.code);
    const result=await ref.transaction(old=>old===null?row.data:undefined,undefined,false);
    if(!result.committed){skipped++;failures.push(row.code+': record created concurrently');continue;}
    present.add(row.code);created++;createdCodes.push(row.code);
    allEmployees.push({...row.data,_firebasePath:PORTAL_EMPLOYEE_COLLECTION+'/'+row.code,_firebaseKey:row.code});
   }catch(e){failures.push(row.code+': '+e.message);}
   lmMassSafeText('lm-mass-progress',`${lmMassMessage('تم إنشاء','Created')}: ${created} / ${rows.length} · ${lmMassMessage('تجاوز','Skipped')}: ${skipped}`);
  }
  try{await db.ref('hr_imports/'+batchId).set({type:'MASS_HIRING',actorUid:portalAuth.currentUser?.uid||'',createdAt:firebase.database.ServerValue.TIMESTAMP,filename:lmMass.file,requestedCount:rows.length,createdCount:created,skippedCount:skipped,errorCount:failures.length,createdCodes,errors:failures.slice(0,100)});}catch(e){failures.push('Audit log: '+e.message);}
  filterEmployees();updateDashboardStats();if(typeof renderRichDashboard==='function')renderRichDashboard();
  lmMassSafeText('lm-mass-status',`${lmMassMessage('تم إنشاء','Created')} ${created} · ${lmMassMessage('تجاوز','Skipped')} ${skipped} · ${lmMassMessage('أخطاء','Errors')} ${failures.length}`);
  lmMassSafeText('lm-mass-errors',failures.join('\n'));
  lmMass.valid=false;
 }catch(e){lmMassSafeText('lm-mass-errors','Import failed: '+e.message);}
 finally{lmMass.busy=false;lmMassSafeText('lm-mass-progress','');}
}

/* LM Leave Phase 1 — read-only employee balances as of 2026-10-01.
   Previous settlements are confirmed completed; no historic liability is inferred.
   This extension does not write to Firebase or change Dashboard/Employees. */
(function(){
 const original=renderHRFeature;
 const baseDate='2026-10-01';
 function valueByTrim(obj,names){
   for(const wanted of names){const key=Object.keys(obj||{}).find(k=>k.trim().toLowerCase()===wanted.trim().toLowerCase());
     if(key && obj[key]!==null && obj[key]!==undefined && String(obj[key]).trim()!=='')return obj[key];}
   return null;
 }
 function yearOfHire(value){
   if(typeof value==='number' && value>1000 && value<100000){const d=excelDateToJSDate(value);return /^\d{4}-/.test(d)?Number(d.slice(0,4)):null;}
   if(value==null)return null;
   const s=String(value).trim();
   const m=s.match(/^(\d{4})[-/]\d{1,2}[-/]\d{1,2}$/);if(m)return Number(m[1]);
   const d=s.match(/^\d{1,2}[-/]\d{1,2}[-/](\d{4})$/);if(d)return Number(d[1]);
   return null;
 }
 function nextSettlement(y){
   if(!Number.isInteger(y)||y<1900||y>2026)return null;
   let year=y+3;
   while(year<2027)year+=3;
   return `01/01/${year}`;
 }
 function draw(){
   const target=document.getElementById('hr-leave-balances-view');if(!target)return;
   const employees=Array.isArray(allEmployees)?allEmployees:[];
   const records=employees.map(emp=>{
     const balance=valueByTrim(emp,['رصيد الاجازات','رصيد الإجازات','annual leave balance']);
     const hire=valueByTrim(emp,['تاريخ التعيين','date_of_hiring','hireDate','hire date']);
     return {code:getEmployeeCode(emp),name:getEmployeeName(emp),balance,hire,settlement:nextSettlement(yearOfHire(hire))};
   });
   const known=records.filter(x=>x.balance!==null).length;
   const missingHire=records.filter(x=>!x.settlement).length;
   const labels=currentLang==='ar'
    ?['الكود','الموظف','الرصيد الفعلي في 01/10/2026','تاريخ التعيين','التسوية القادمة']
    :['Code','Employee','Actual balance at 01 Oct 2026','Hire date','Next settlement'];
   const notice=currentLang==='ar'
    ?'قراءة فقط من سجلات الموظفين الحالية. جميع التسويات المالية السابقة منفذة طبقًا لإفادة الإدارة. لا تتم إضافة استحقاقات أو خصم إجازات أو تعديل Firebase في هذه المرحلة. الحركات بعد 01/10/2026 لم تُطبّق بعد.'
    :'Read-only from current employee records. Management confirms all previous settlements completed. No accrual, debit or Firebase write is performed. Post-01 Oct 2026 transactions are not yet applied.';
   const html=`<section class="hr-panel mt-5" id="lm-opening-leave-balances"><h2 class="text-xl font-bold text-sky-300 mb-2">${hrText('الأرصدة الافتتاحية الفعلية والتسويات القادمة','Actual opening balances and upcoming settlements')}</h2><p class="text-sm text-amber-200 mb-3">${notice}</p><p class="text-sm text-slate-300 mb-3">${hrText('سجلات بها رصيد','Records with balances')}: ${known} / ${records.length} · ${hrText('تواريخ تعيين تحتاج مراجعة','Hire dates requiring review')}: ${missingHire}</p><input id="lm-leave-search" class="hr-feature-input mb-3 w-full" type="search" placeholder="${hrText('بحث بالاسم أو الكود','Search by name or code')}" oninput="lmFilterLeaveOpening()"/><div style="overflow:auto;max-height:570px"><table class="hr-feature-table w-full"><thead><tr>${labels.map(s=>`<th>${escapeHtml(s)}</th>`).join('')}</tr></thead><tbody id="lm-leave-opening-rows">${records.map(r=>`<tr data-search="${escapeHtml((r.code+' '+r.name).toLowerCase())}"><td>${escapeHtml(r.code)}</td><td>${escapeHtml(r.name)}</td><td>${r.balance===null?'—':escapeHtml(String(r.balance))}</td><td>${r.hire===null?'—':escapeHtml(String(typeof r.hire==='number'?excelDateToJSDate(r.hire):r.hire))}</td><td>${r.settlement||hrText('مراجعة تاريخ التعيين','Review hire date')}</td></tr>`).join('')}</tbody></table></div></section>`;
   target.insertAdjacentHTML('afterbegin',html);
 }
 window.lmFilterLeaveOpening=function(){const q=String(document.getElementById('lm-leave-search')?.value||'').trim().toLowerCase();document.querySelectorAll('#lm-leave-opening-rows tr').forEach(r=>{const code=String(r.cells[0]?.textContent||'').trim();const name=String(r.cells[1]?.textContent||'').toLocaleLowerCase();r.hidden=!!q&&(/^[0-9]+$/.test(q)?code!==q:!name.includes(q));});};
 renderHRFeature=function(page){original(page);if(page==='leave-balances')draw();};
})();



// LEAVE PHASE 2: separate, admin-only balance reset tool; never modifies identity fields.
function lmFiveUI(profile=false,value={}){
 const enabled=!!value?.enabled, status=value?.workStatus==='outside'?'outside':'working';
 return `<div class="fahd-field lm-five-compact" data-five-block><label class="lm-five-line"><input type="checkbox" data-five-input="enabled" ${enabled?'checked':''} ${profile?'disabled':''} onchange="lmFiveToggle(this)"> ${hrText('ضمن نسبة 5% – ذوو الإعاقة','5% disability category')}</label><div data-five-status class="lm-five-status" style="${enabled?'':'display:none'}"><label>${hrText('ممارسة العمل','Work status')}</label><select data-five-input="status" ${profile?'disabled':''} class="hr-feature-input"><option value="working" ${status==='working'?'selected':''}>${hrText('بيعمل فعليًا','Working')}</option><option value="outside" ${status==='outside'?'selected':''}>${hrText('خارج النطاق','Outside active work')}</option></select></div></div>`;
}
function lmFiveToggle(el){const block=el.closest('[data-five-block]');block.querySelector('[data-five-status]').style.display=el.checked?'':'none';}
function lmReadFiveUI(selector){const block=document.querySelector(selector+' [data-five-block]');if(!block)return {enabled:false,workStatus:null};const enabled=block.querySelector('[data-five-input="enabled"]').checked;return {enabled,workStatus:enabled?block.querySelector('[data-five-input="status"]').value:null};}
const lmBalanceColumns=['الكود','الاسم','تاريخ التعيين','الإدارة','عدد سنوات الخدمة','مدد خارجية','الرصيد عن السنة','الرصيد الافتتاحى','رصيد مستنفذ','الرصيد الحالى'];
const lmBalanceState={rows:[],errors:[],ready:false,file:'',date:'',busy:false};
function lmBText(ar,en){return hrText(ar,en)}
function lmBKey(k){return String(k??'').trim().replace(/\s+/g,' ').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').toLowerCase()}
function lmBField(e,keys){for(const k of keys){const match=Object.keys(e||{}).find(x=>lmBKey(x)===lmBKey(k));if(match)return e[match];}return null;}
function lmBDate(v){if(typeof v==='number'&&window.XLSX){const d=XLSX.SSF.parse_date_code(v);if(!d)return '';return `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`;}const s=String(v??'').trim();const m=s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);if(m)return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;const iso=s.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);return iso?`${iso[1]}-${iso[2].padStart(2,'0')}-${iso[3].padStart(2,'0')}`:s;}
function lmBNumber(v){if(v===null||v===undefined||String(v).trim()==='')return NaN;const n=Number(String(v).replace(/,/g,'').trim());return Number.isFinite(n)?n:NaN;}
function lmBHtml(){return `<section class="hr-panel mb-5"><h2 class="font-bold text-sky-300 mb-2">${lmBText('تحديث أرصدة الإجازات الجماعي','Mass Leave Balance Update')}</h2><p class="text-sm text-slate-300 mb-3">${lmBText('نفس خطوات Mass Hiring: تنزيل النموذج ← رفع الملف ← فحص كامل ← معاينة ← اعتماد. لا تغيير لبيانات الموظف أو نظام الحساب التلقائي.','Same Mass Hiring workflow: template → upload → validation → preview → confirm. No identity changes or automatic accrual changes.')}</p><div class="lm-mass-toolbar"><button type="button" class="portal-action-btn" onclick="lmBDownload()">↓ ${lmBText('تنزيل نموذج Excel','Download Excel template')}</button><label class="lm-mass-file-label">↑ ${lmBText('رفع نموذج الأرصدة','Upload balances')}<input type="file" accept=".xlsx,.xls" onchange="lmBRead(this)"></label></div><p id="lm-b-summary" class="mt-3 text-sm text-slate-300"></p><pre id="lm-b-errors" class="text-rose-300 whitespace-pre-wrap text-sm"></pre><div id="lm-b-preview" class="lm-mass-preview" style="max-height:440px;overflow:auto"></div><button id="lm-b-commit" type="button" disabled class="portal-action-btn mt-4" onclick="lmBCommit()">${lmBText('اعتماد تحديث الأرصدة','Confirm balance update')}</button><p id="lm-b-progress" class="text-sm text-amber-200 mt-3"></p></section>`;}
function lmBInvalidate(){lmBalanceState.ready=false;const b=document.getElementById('lm-b-commit');if(b)b.disabled=true;document.getElementById('lm-b-summary').textContent=lmBText('تاريخ السريان تغير. أعد رفع الملف للمراجعة.','Effective date changed. Upload file again for validation.');}
function lmBDownload(){if(!window.XLSX){showToast(lm3T('مكتبة Excel غير متاحة','Excel library unavailable'),true);return;}const sh=XLSX.utils.aoa_to_sheet([lmBalanceColumns.map((x,i)=>i===0?'الكود ':i===1?'الاسم ':i===2?'تاريخ التعيين ':i===3?'الإدارة ':i===4?'عدد سنوات الخدمة ':i===5?'مدد خارجية ':i===6?'الرصيد عن السنة ':i===7?'الرصيد الافتتاحى ':i===8?'رصيد مستنفذ':'الرصيد الحالى ')]);sh['!cols']=lmBalanceColumns.map(()=>({wch:23}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,sh,'Sheet1');XLSX.writeFile(wb,'LactoMisr_Annual_Balance_Update.xlsx');}
async function lmBRead(input){const file=input.files?.[0],st=lmBalanceState;st.ready=false;st.rows=[];st.errors=[];document.getElementById('lm-b-commit').disabled=true;if(!file)return;
 const err=document.getElementById('lm-b-errors'),summary=document.getElementById('lm-b-summary'),preview=document.getElementById('lm-b-preview');err.textContent='';preview.replaceChildren();
 try{if(!portalIsAdmin())throw Error('Admin account required');if(!window.XLSX)throw Error('Excel parser unavailable');if(file.size>12*1024*1024)throw Error('File too large (12 MB max)');const date=new Date().toISOString().slice(0,10);
 const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:false});const sh=wb.Sheets[wb.SheetNames[0]];const bounded=XLSX.utils.decode_range(sh['!ref']||'A1:J1');bounded.e.r=Math.min(bounded.e.r,3001);bounded.e.c=Math.min(bounded.e.c,9);const grid=XLSX.utils.sheet_to_json(sh,{header:1,raw:true,defval:'',blankrows:false,range:XLSX.utils.encode_range(bounded)});if(!grid.length)throw Error('Empty worksheet');const hdr=grid[0].map(lmBKey);if(hdr.length!==10||hdr.some((h,i)=>h!==lmBKey(lmBalanceColumns[i])))throw Error('Template columns do not match the approved annual balance sheet');
 const rows=grid.slice(1).filter(r=>r.some(v=>String(v??'').trim()!==''));if(!rows.length||rows.length>3000)throw Error('Expected 1–3000 employee rows');
 const snapshot=await db.ref(PORTAL_EMPLOYEE_COLLECTION).once('value');const live=snapshot.val()||{};const seen=new Set();const parsed=[];const errors=[];
 for(let i=0;i<rows.length;i++){const r=rows[i],line=i+2,code=String(r[0]??'').trim(),issues=[];if(!/^\d{1,12}$/.test(code))issues.push('Invalid code');if(seen.has(code))issues.push('Duplicate code');seen.add(code);const emp=live[code];if(!emp)issues.push('Employee not found');
 const hire=lmBDate(r[2]);if(emp&&(!hire||hire!==lmBDate(lmBField(emp,['تاريخ التعيين','date_of_hiring','hireDate']))))issues.push('Hire date mismatch');
 const name=String(r[1]??'').trim();if(emp&&!['اسم الموظف','emp_name _en'].some(k=>lmBKey(name)===lmBKey(lmBField(emp,[k]))))issues.push('Employee name mismatch');
 const dept=String(r[3]??'').trim();if(emp&&!['الإدارة','department'].some(k=>lmBKey(dept)===lmBKey(lmBField(emp,[k]))))issues.push('Department mismatch');
 const opening=lmBNumber(r[7]),used=lmBNumber(r[8]),final=lmBNumber(r[9]);if([opening,used,final].some(x=>!Number.isFinite(x)||x<0))issues.push('Invalid balance');if(Number.isFinite(opening)&&Number.isFinite(used)&&Number.isFinite(final)&&Math.abs(opening-used-final)>0.01)issues.push('Balance formula mismatch');
 const five=emp?.hr_five_percent;if(five?.enabled&&five?.workStatus==='outside'&&final!==0)issues.push('Outside active work: operational balance must be zero');
 const balanceKeys=emp?Object.keys(emp).filter(k=>['رصيد الاجازات','رصيد الإجازات','annual leave balance'].some(a=>lmBKey(a)===lmBKey(k))):[];if(emp&&!balanceKeys.length)issues.push('Employee balance field missing');
 if(issues.length)errors.push(`Row ${line} / ${code||'?'}: ${issues.join('; ')}`);parsed.push({line,code,name,hire,dept,opening,used,final,old:emp?lmBField(emp,['رصيد الاجازات','annual leave balance']):null,keys:balanceKeys,originalValues:Object.fromEntries(balanceKeys.map(k=>[k,emp[k]])),issues});}
 st.rows=parsed;st.errors=errors;st.file=file.name;st.date=date;st.ready=errors.length===0;summary.textContent=`${lmBText('صفوف','Rows')}: ${parsed.length} · ${lmBText('أخطاء','Errors')}: ${errors.length}`;err.textContent=errors.slice(0,60).join('\n');
 const table=document.createElement('table');table.className='hr-feature-table';const header=document.createElement('tr');for(const h of ['Row','Code','Employee','Old balance','New balance','Status']){const th=document.createElement('th');th.textContent=h;header.append(th);}table.append(header);for(const r of parsed.slice(0,100)){const tr=document.createElement('tr');for(const v of [r.line,r.code,r.name,r.old??'—',r.final,r.issues.join('; ')||'✓']){const td=document.createElement('td');td.textContent=v;tr.append(td);}table.append(tr);}preview.replaceChildren(table);document.getElementById('lm-b-commit').disabled=!st.ready;
 }catch(e){err.textContent=e.message;summary.textContent='';}}
async function lmBCommit(){const st=lmBalanceState;if(!st.ready||st.busy||!portalIsAdmin())return;const status=document.getElementById('lm-b-progress');if(!await lmDialog(lmBText(`تأكيد تحديث ${st.rows.length} موظف؟`,`Confirm update for ${st.rows.length} employees?`),true))return;st.busy=true;document.getElementById('lm-b-commit').disabled=true;
 try{const snap=await db.ref(PORTAL_EMPLOYEE_COLLECTION).once('value');const live=snap.val()||{};const updates={},audit=[];
 for(const row of st.rows){const emp=live[row.code];if(!emp)throw Error('Employee removed: '+row.code);if(lmBDate(lmBField(emp,['تاريخ التعيين','date_of_hiring','hireDate']))!==row.hire)throw Error('Hire date changed: '+row.code);if(!['الإدارة','department'].some(k=>lmBKey(row.dept)===lmBKey(lmBField(emp,[k]))))throw Error('Department changed: '+row.code);
 if(!['اسم الموظف','emp_name _en'].some(k=>lmBKey(row.name)===lmBKey(lmBField(emp,[k]))))throw Error('Name changed: '+row.code);
 const keys=Object.keys(emp).filter(k=>['رصيد الاجازات','رصيد الإجازات','annual leave balance'].some(a=>lmBKey(k)===lmBKey(a)));if(keys.length!==row.keys.length||keys.some(k=>!row.keys.includes(k)))throw Error('Balance schema changed: '+row.code);
 if(row.keys.some(k=>String(emp[k]??'')!==String((row.originalValues||{})[k]??'')))throw Error('Balance changed since preview: '+row.code);
 if(emp.hr_five_percent?.enabled&&emp.hr_five_percent?.workStatus==='outside'&&row.final!==0)throw Error('Outside-scope balance not zero: '+row.code);
 for(const key of keys)updates[`${PORTAL_EMPLOYEE_COLLECTION}/${row.code}/${key}`]=row.final;
 audit.push({code:row.code,previous:row.old,newBalance:row.final});}
 const batch=db.ref('hr_imports/leave-balance-updates').push();updates[`hr_imports/leave-balance-updates/${batch.key}`]={filename:st.file,effectiveDate:new Date().toISOString().slice(0,10),createdAt:firebase.database.ServerValue.TIMESTAMP,actorUid:portalAuth.currentUser.uid,records:audit,recordCount:audit.length};
 await lmAuditAttachIP(updates);await db.ref().update(updates);for(const row of st.rows){const emp=allEmployees.find(e=>String(getEmployeeCode(e))===row.code);if(emp)for(const k of row.keys)emp[k]=row.final;}
 st.ready=false;status.textContent=lmBText('تم اعتماد الدفعة بنجاح. حدث الصفحة لمراجعة الأرصدة.','Batch committed. Refresh to review balances.');renderHRFeature('leave-balances');
 }catch(e){status.textContent=lmBText('تم إلغاء الاعتماد دون تحديث: ','Update cancelled: ')+e.message;}finally{st.busy=false;document.getElementById('lm-b-commit')?.setAttribute('disabled','');}}

// Phase 3: bilingual leave reporting and read-only financial estimate.
const lm3State={search:'',dept:[],category:[],balance:'all',settlement:'all',filtered:[]};
function lm3T(ar,en){return currentLang==='ar'?ar:en;}
function lm3Num(v){if(typeof v==='number')return Number.isFinite(v)?v:null;const s=String(v??'').replace(/,/g,'').trim();return s!==''&&Number.isFinite(Number(s))?Number(s):null;}
function lm3Hire(e){return lmBDate(lmBField(e,['تاريخ التعيين','date_of_hiring','hireDate','hire date']));}
function lm15CycleStart(e){
 const hire=lm3Hire(e),year=Number(String(hire||'').slice(0,4));
 if(!Number.isInteger(year)||year<1950||year>2100)return null;
 const override=e?.hr_leave_settlement_cycle?.startYear;
 const n=Number(override);
 return Number.isInteger(n)&&n>=2000&&n<=2100?n:year;
}
/* Phase 19: retirement-age settlement scheduling. Dates use calendar birthdays,
   not potentially stale stored age fields. No Firebase writes are made here. */
function lm19Birth(e){return lm8Date(fahdEmployeeBirth(e));}
function lm19AgeOn(birth,iso){
 if(!birth||!iso)return null;
 const b=lm8Date(birth),d=lm8Date(iso);
 if(!b||!d)return null;
 const [by,bm,bd]=b.split('-').map(Number),[y,m,day]=d.split('-').map(Number);
 const valid=(yy,mm,dd)=>{const dt=new Date(Date.UTC(yy,mm-1,dd));return dt.getUTCFullYear()===yy&&dt.getUTCMonth()===mm-1&&dt.getUTCDate()===dd;};
 if(!valid(by,bm,bd)||!valid(y,m,day))return null;
 return y-by-(m<bm||(m===bm&&day<bd)?1:0);
}
function lm19SixtyYear(e){const birth=lm19Birth(e);return birth?Number(birth.slice(0,4))+60:null;}
function lm19FirstAnnual(e){const y=lm19SixtyYear(e);return Number.isInteger(y)?y+1:null;}
function lm19SettlementYear(e,year){
 const y=Number(year),start=lm15CycleStart(e),first=lm19FirstAnnual(e);
 if(!Number.isInteger(y)||!start)return false;
 if(first!==null&&y>=first)return true;
 return y>=start+3&&(y-start)%3===0;
}
function lm19PreviousBoundary(e,year){
 const start=lm15CycleStart(e),first=lm19FirstAnnual(e);
 if(!start)return null;
 if(first!==null&&year>first)return year-1;
 // Last completed 3-year cycle strictly preceding the new settlement.
 let prev=start;
 while(prev+3<year)prev+=3;
 return Math.min(prev,year-1);
}
function lm15Next(e){
 const start=lm15CycleStart(e);if(!start)return null;
 const now=new Date(),current=now.getFullYear();
 const first=lm19FirstAnnual(e);
 if(first!==null&&current>=first-1){
  const year=Math.max(first,current+1);return `${year}-01-01`;
 }
 let year=start+3;while(year<=current)year+=3;
 if(first!==null&&first<year&&first>current)year=first;
 return `${year}-01-01`;
}
function lm3Next(hire){const m=String(hire||'').match(/^(\d{4})-(\d\d)-(\d\d)$/);if(!m)return null;const y=Number(m[1]);if(y<1950||y>2100)return null;const now=new Date();let year=y+3;while(year<=now.getFullYear() || (year===now.getFullYear()&&now.getMonth()>=0))year+=3;return `${year}-01-01`;}
function lm3Balance(e){const five=e.hr_five_percent||{};if(five.enabled&&five.workStatus==='outside')return 0;const opening=lm3Num(lmBField(e,['رصيد الاجازات','رصيد الإجازات','annual leave balance']));if(opening===null)return null;return Math.round((opening-lmLeaveUsed(String(getEmployeeCode(e))))*100)/100;}
function lm3Category(e){const f=e.hr_five_percent||{};return !f.enabled?'regular':f.workStatus==='outside'?'outside':'working';}
function lm3Salary(e){return lm3Num(lmBField(e,['الراتب الشامل','المرتب الشامل','gross salary','gross_salary','total salary','الشامل','الاجر الشامل','الأجر الشامل','comprehensiveSalary']));}
function lm3Money(v){return v===null?'—':v.toLocaleString(currentLang==='ar'?'ar-EG':'en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+lm3T('ج.م','EGP');}
function lm3Rows(){return (allEmployees||[]).map(e=>({e,code:getEmployeeCode(e),name:getEmployeeName(e),dept:String(getEmployeeDept(e)||'').trim(),category:lm3Category(e),balance:lm3Balance(e),settlement:lm15Next(e)}));}
function lm3Escape(v){return escapeHtml(String(v??''));}
function lm3Select(id,label,options){return `<label class="lm3-filter"><span>${label}</span><select id="${id}" onchange="lm3Apply()"><option value="">${lm3T('الكل','All')}</option>${options.map(([v,t])=>`<option value="${lm3Escape(v)}">${lm3Escape(t)}</option>`).join('')}</select></label>`;}
function lm3UI(){
 const categories=[['regular',lm3T('عادي','Regular')],['working',lm3T('5% يعمل فعليًا','5% Working')],['outside',lm3T('5% خارج النطاق','5% Outside')]];
 const departments=[...new Set(lm3Rows().map(r=>r.dept).filter(x=>x&&x!=='--'))].sort((a,b)=>a.localeCompare(b));
 const defaultYear=new Date().getFullYear()+1;
 return `<section class="hr-panel mt-5" id="lm3-report">
 <div class="lm3-head"><div><h2 class="text-xl font-bold text-sky-300">${lm3T('تقارير أرصدة الإجازات','Leave Balance Reports')}</h2><p class="text-sm text-amber-200">${lm3T('الأرصدة الأساسية بتاريخ 01/10/2026، ولا تشمل حركات لاحقة لم تُسجل بعد.','Opening balances as of 01 Oct 2026; later unrecorded transactions are not included.')}</p></div><div class="lm3-actions"><button type="button" class="portal-ghost-btn" onclick="lm15OpenLegacy()">${lm3T('دورات الموظفين القدام','Legacy cycles')}</button><button type="button" class="portal-ghost-btn" onclick="lm3Export()">${lm3T('تصدير Excel','Export Excel')}</button><button type="button" class="portal-action-btn" onclick="lm12OpenOrdinaryReport()">${lm3T('التسويات العادية','Ordinary settlements')}</button><button type="button" class="portal-ghost-btn" onclick="lm12OpenSpecialReport()">${lm3T('المعاش وإنهاء الخدمة','Retirement & end of service')}</button></div></div>
 <div class="lm3-filters"><label class="lm3-filter"><span>${lm3T('بحث بالكود أو الاسم','Code or name')}</span><input id="lm3-search" type="search" oninput="lm3Apply()" placeholder="${lm3T('بحث...','Search...')}"></label>
 ${lm3Select('lm3-dept',lm3T('الإدارة','Department'),departments.map(d=>[d,d]))}
 ${lm3Select('lm3-category',lm3T('التصنيف','Category'),categories)}
 ${lm3Select('lm3-balance',lm3T('الرصيد','Balance'),[['positive',lm3T('أكبر من صفر','Above zero')],['zero',lm3T('صفر','Zero')],['missing',lm3T('غير مسجل','Missing')]])}
 <div class="lm3-filter lm5-year-wrap"><span>${lm3T('سنة التسوية (يناير)','Settlement year (January)')}</span><div class="lm5-year-control"><button type="button" class="lm5-step" onclick="lm5Step(-1)" aria-label="${lm3T('السنة السابقة','Previous year')}">−</button><input id="lm3-settlement" type="number" min="2026" max="9999" step="1" value="${defaultYear}" oninput="lm3Apply()" aria-label="${lm3T('سنة التسوية','Settlement year')}"><button type="button" class="lm5-step" onclick="lm5Step(1)" aria-label="${lm3T('السنة التالية','Next year')}">+</button></div><label class="lm5-all"><input id="lm5-all-years" type="checkbox" onchange="lm5ToggleAll()">${lm3T('كل السنوات','All years')}</label></div>
 <button type="button" class="portal-ghost-btn lm3-reset" onclick="lm3Reset()">${lm3T('مسح الفلاتر','Clear filters')}</button></div>
 <p id="lm3-count" class="text-sm text-sky-200 my-3"></p>
 <div class="lm3-table-scroll"><table class="hr-feature-table w-full"><thead><tr>${[lm3T('الكود','Code'),lm3T('الموظف','Employee'),lm3T('الإدارة','Department'),lm3T('الرصيد','Available balance'),lm3T('الرصيد عن السنة','Annual entitlement'),lm3T('المستحق حتى اليوم','Accrued to date'),lm3T('التصنيف','Category'),lm3T('التسوية القادمة','Next settlement')].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody id="lm3-table-body"></tbody></table></div>
 </section>
 <div class="lm3-overlay hidden" id="lm3-modal" role="dialog" aria-modal="true" aria-labelledby="lm3-title"><div class="lm3-dialog"><div class="lm3-head"><h2 id="lm3-title">${lm3T('حاسبة التسوية المالية للإجازات','Leave Settlement Calculator')}</h2><button type="button" class="portal-ghost-btn" onclick="lm3Close()">${lm3T('إغلاق','Close')} ×</button></div><label class="lm3-filter"><span>${lm3T('كود الموظف','Employee code')}</span><input id="lm3-code" type="text" inputmode="numeric" oninput="lm3Calculate()" placeholder="${lm3T('أدخل الكود','Enter code')}"></label><div id="lm3-result" class="lm3-result"></div><p class="text-xs text-amber-200">${lm3T('تقدير للعرض فقط، لا ينفذ تسوية أو يخصم الرصيد. الراتب والرصيد قد يتغيران قبل موعد التسوية.','Read-only estimate. No settlement or balance deduction. Salary and balance may change before settlement.')}</p></div></div>`;
}
/* Phase 10: projected usable balance is distinct from accrued entitlement and opening balance. */
function lm10Balance(r,calc){
 if(!calc.ok)return {display:'—',eligible:null,warning:true};
 if(!calc.eligible){
  const advance=lm10Emergency(r.e);
  return {display:'0',eligible:false,advance,recorded:r.balance};
 }
 return {display:r.balance===null?'—':String(r.balance),eligible:true,recorded:r.balance};
}
function lm10Emergency(e){
 // Only a separately verified leave ledger can establish an exact remaining advance.
 const ledger=e.hr_leave_advance_summary;
 if(ledger&&ledger.verified===true&&Number.isFinite(Number(ledger.approvedDays))&&Number(ledger.approvedDays)>=0){
  return {remaining:Math.max(0,3-Number(ledger.approvedDays)),verified:true};
 }
 return {remaining:3,verified:false};
}
function lm10BalanceHtml(r,calc){
 const state=lm10Balance(r,calc);if(state.eligible!==false)return lm3Escape(state.display);
 const t=lm3T;
 return `<span class="lm10-hover" tabindex="0" role="button" aria-label="${t('تفاصيل الإجازة الطارئة','Emergency leave information')}"><span class="lm10-zero">0 <span aria-hidden="true">ⓘ</span></span><span class="lm10-pop" role="tooltip"><strong>${t('أيام إجازة طارئة: 3 أيام','Emergency leave: 3 days')}</strong><span>${t('يتم خصمها عند إتمام 6 أشهر ونزول الرصيد الفعلي.','They will be deducted once six months are completed and the actual leave balance becomes available.')}</span></span></span>`;
}
function lm3Apply(){
 const q=String(document.getElementById('lm3-search')?.value||'').trim().toLowerCase(),dept=document.getElementById('lm3-dept')?.value||'',cat=document.getElementById('lm3-category')?.value||'',balance=document.getElementById('lm3-balance')?.value||'',settle=document.getElementById('lm3-settlement')?.value||'';
 
 const allYears=!!document.getElementById('lm5-all-years')?.checked;const selectedYear=!allYears&&/^\d{4}$/.test(settle)?Number(settle):null;
 const rows=lm3Rows().filter(r=>(!q||(/^[0-9]+$/.test(q)?String(r.code).trim()===q:[r.name,getField(r.e,'اسم الموظف','emp_name _en')].join(' ').toLocaleLowerCase().includes(q)))&&(!dept||r.dept===dept)&&(!cat||r.category===cat)&&(!balance||(balance==='positive'?Number(lm10Balance(r,lm8LeaveProjection(r.e)).display)>0:balance==='zero'?lm10Balance(r,lm8LeaveProjection(r.e)).display==='0':lm10Balance(r,lm8LeaveProjection(r.e)).display==='—'))&&(allYears||(selectedYear!==null&&r.settlement&&selectedYear>=Number(r.settlement.slice(0,4))&&lm19SettlementYear(r.e,selectedYear))));
 lm3State.filtered=rows.map(r=>({...r,displaySettlement:allYears?r.settlement:`${selectedYear}-01-01`}));
 const names={regular:lm3T('عادي','Regular'),working:lm3T('5% يعمل فعليًا','5% Working'),outside:lm3T('5% خارج النطاق','5% Outside')};
 document.getElementById('lm3-count').textContent=lm3T('عدد النتائج: ','Results: ')+rows.length;
 document.getElementById('lm3-table-body').innerHTML=lm3State.filtered.map(r=>`<tr><td dir="ltr">${lm3Escape(r.code)}</td><td>${lm3Escape(r.name)}</td><td>${lm3Escape(r.dept)}</td><td>${lm10BalanceHtml(r,lm8LeaveProjection(r.e))}</td><td>${lm3Escape(lm8LeaveProjection(r.e).ok?lm8LeaveProjection(r.e).annual:'—')}</td><td>${lm3Escape(lm8LeaveProjection(r.e).ok?lm8LeaveProjection(r.e).accrued:'—')}</td><td>${names[r.category]}</td><td dir="ltr">${r.displaySettlement||'—'}</td></tr>`).join('')||`<tr><td colspan="8">${lm3T('لا توجد نتائج','No matching results')}</td></tr>`;
}
function lm5Step(delta){const el=document.getElementById('lm3-settlement');if(!el)return;const current=Number(el.value)||new Date().getFullYear()+1;el.value=Math.min(9999,Math.max(2026,current+delta));document.getElementById('lm5-all-years').checked=false;lm3Apply();}
function lm5ToggleAll(){document.getElementById('lm3-settlement').disabled=document.getElementById('lm5-all-years').checked;lm3Apply();}
function lm3Reset(){for(const id of ['lm3-search','lm3-dept','lm3-category','lm3-balance'])document.getElementById(id).value='';document.getElementById('lm3-settlement').value=new Date().getFullYear()+1;document.getElementById('lm3-settlement').disabled=false;document.getElementById('lm5-all-years').checked=true;lm3Apply();}
function lm3Export(){if(!window.XLSX){showToast(lm3T('مكتبة Excel غير متاحة','Excel library unavailable'),true);return;}
 const names={regular:lm3T('عادي','Regular'),working:lm3T('5% يعمل فعليًا','5% Working'),outside:lm3T('5% خارج النطاق','5% Outside')};
 const headings=currentLang==='ar'?['الكود','اسم الموظف','الإدارة','الرصيد المتاح','الرصيد عن السنة','المستحق حتى اليوم','التصنيف','تاريخ التسوية القادمة']:['Code','Employee','Department','Available balance','Annual entitlement','Accrued to date','Category','Next settlement'];
 const grid=[headings,...lm3State.filtered.map(r=>[r.code,r.name,r.dept,lm10Balance(r,lm8LeaveProjection(r.e)).display,lm8LeaveProjection(r.e).ok?lm8LeaveProjection(r.e).annual:'',lm8LeaveProjection(r.e).ok?lm8LeaveProjection(r.e).accrued:'',names[r.category],r.displaySettlement||''])];
 const sheet=XLSX.utils.aoa_to_sheet(grid);sheet['!cols']=[{wch:14},{wch:36},{wch:28},{wch:25},{wch:20},{wch:22},{wch:23},{wch:24}];const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,currentLang==='ar'?'أرصدة الإجازات':'Leave balances');XLSX.writeFile(book,'LactoMisr_Leave_Report_'+new Date().toISOString().slice(0,10)+'.xlsx');}
function lm3Open(){lm12OpenOrdinaryReport();}
function lm3Close(){document.getElementById('lm3-modal')?.classList.add('hidden');}
function lm3Calculate(){const code=String(document.getElementById('lm3-code')?.value||'').trim(),target=document.getElementById('lm3-result');if(!target)return;if(!code){target.textContent=lm3T('أدخل كود الموظف لعرض بياناته.','Enter an employee code.');return;}const emp=(allEmployees||[]).find(e=>getEmployeeCode(e)===code);if(!emp){target.textContent=lm3T('كود الموظف غير موجود.','Employee code not found.');return;}
 const balance=lm3Balance(emp),salary=lm3Salary(emp),date=lm15Next(emp),day=salary===null?null:salary/30,total=salary===null||balance===null?null:day*balance;
 const line=(label,value)=>`<div class="lm3-result-line"><span>${label}</span><strong>${lm3Escape(value)}</strong></div>`;
 target.innerHTML=line(lm3T('الموظف','Employee'),getEmployeeName(emp))+line(lm3T('الرصيد المتبقي','Remaining balance'),balance===null?'—':balance+' '+lm3T('يوم','days'))+line(lm3T('الراتب الشامل','Gross salary'),lm3Money(salary))+line(lm3T('الأجر اليومي (÷ 30)','Daily rate (÷ 30)'),lm3Money(day))+line(lm3T('التسوية القادمة','Next settlement'),date||lm3T('تاريخ التعيين يحتاج مراجعة','Hire date needs review'))+`<div class="lm3-result-total">${lm3T('المقابل النقدي التقديري','Estimated cash settlement')}<strong>${lm3Escape(lm3Money(total))}</strong></div>`+(salary===null?`<p class="text-amber-200">${lm3T('حقل الراتب الشامل غير موجود أو غير رقمي؛ لا يمكن حساب مبلغ موثوق.','Gross salary missing or invalid; amount cannot be calculated reliably.')}</p>`:'');
}
(function(){const prior=renderHRFeature;renderHRFeature=function(page){if(page!=='leave-balances')return prior(page);const root=document.getElementById('hr-leave-balances-view');if(!root)return;root.innerHTML=hrFeatureShell(hrText('أرصدة الإجازات','Leave balances'),hrText('الحساب التلقائي مستقل عن أداة التحديث الجماعي','Automatic accrual is separate from mass balance update'),lmBHtml())+lm3UI();document.getElementById('lm5-all-years').checked=true;document.getElementById('lm3-settlement').disabled=true;lm3Apply();};})();


/* LM Leave Phase 7: business rules engine (no automatic Firebase writes).
   HR-approved: 6-month eligibility gate, monthly pro-rata in first calendar
   year, and emergency leave as an advance against future entitlement.
   Exceptional advances above 3 days require a server-verified admin approval.
   This engine is intentionally NOT a permission enforcement mechanism. */
const LM_LEAVE_ENGINE_V2 = Object.freeze({
  parseDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const d = new Date(value + 'T12:00:00Z');
    return Number.isNaN(d.getTime()) || d.toISOString().slice(0,10) !== value ? null : d;
  },
  years(start, end) {
    let n = end.getUTCFullYear() - start.getUTCFullYear();
    if (end.getUTCMonth() < start.getUTCMonth() ||
        (end.getUTCMonth() === start.getUTCMonth() && end.getUTCDate() < start.getUTCDate())) n--;
    return n;
  },
  completedMonths(start, end) {
    let n = (end.getUTCFullYear()-start.getUTCFullYear())*12+
            end.getUTCMonth()-start.getUTCMonth();
    if(end.getUTCDate()<start.getUTCDate()) n--;
    return Math.max(0,n);
  },
  /* HR example treats April through October as seven months. Month-counting
     convention for partial months must be signed off before production accrual. */
  calendarMonthsInclusive(start,end) {
    return (end.getUTCFullYear()-start.getUTCFullYear())*12+
           end.getUTCMonth()-start.getUTCMonth()+1;
  },
  calculate({hireDate,birthDate,asOfDate,insuredYears,
             disabilityEnabled=false,workStatus='working',
             advanceUsed=0,advanceApproved=0}) {
    const hire=this.parseDate(hireDate),birth=this.parseDate(birthDate),
          asOf=this.parseDate(asOfDate);
    if(!hire||!birth||!asOf||hire>asOf||birth>hire)
      return {ok:false,reason:'INVALID_DATES'};
    const insured=insuredYears==null||insuredYears===''?null:Number(insuredYears);
    const used=Number(advanceUsed),approved=Number(advanceApproved);
    if((insured!==null&&(!Number.isFinite(insured)||insured<0))||
       !Number.isFinite(used)||used<0||!Number.isFinite(approved)||approved<0)
      return {ok:false,reason:'INVALID_VALUES'};
    const serviceYears=this.years(hire,asOf),age=this.years(birth,asOf);
    const eligible=this.completedMonths(hire,asOf)>=6;
    const outside=disabilityEnabled&&workStatus==='outside';
    const annual=outside?0:disabilityEnabled&&workStatus==='working'?45:
      age>=50||serviceYears>=10||(insured!==null&&insured>=10)?30:serviceYears<1?15:21;
    const monthsInYear=hire.getUTCFullYear()===asOf.getUTCFullYear()
      ?Math.min(12,this.calendarMonthsInclusive(hire,asOf)):12;
    const accrued=Math.round((annual*monthsInYear/12)*100)/100;
    const remaining=Math.round((accrued-used)*100)/100;
    const normalAdvanceLimit=3;
    return {ok:true,eligible,annual,monthsInYear,accrued,advanceUsed:used,
      advanceApproved:approved,remaining,normalAdvanceLimit,
      extraAdvanceRequiresAdminApproval:true,
      availableStandardAdvance:eligible?0:Math.max(0,normalAdvanceLimit-used),
      provisional:insured===null,serviceYears,age,
      note:'Pure calculation only. No leave approval, entitlement posting or Firebase write.'};
  }
});


/* Phase 8: read-only appraisal concept, no evaluation data invented or written.
   Leave projections are display-only and never overwrite approved opening balances. */
function lm8Date(value){
 if(typeof value==='number' && value>1000 && value<100000){
  const d=new Date(Date.UTC(1899,11,30)+Math.floor(value)*86400000);
  return Number.isNaN(d.getTime())?null:d.toISOString().slice(0,10);
 }
 if(value instanceof Date && !Number.isNaN(value.getTime()))return value.toISOString().slice(0,10);
 const s=String(value??'').trim();
 if(/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)){const [y,m,d]=s.split('-');return `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;}
 const m=s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
 return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:null;
}
function lm8Value(e,keys){return lmBField(e,keys);}
function lm8LeaveProjection(e){
 const hireDate=lm8Date(lm8Value(e,['تاريخ التعيين','date_of_hiring','hireDate','hire date']));
 const birthDate=lm8Date(fahdEmployeeBirth(e));
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));const asOfDate=`${p.year}-${p.month}-${p.day}`;
 const five=e.hr_five_percent;
 const disabilityEnabled=!!(five && typeof five==='object' && five.enabled);
 const workStatus=disabilityEnabled?five.workStatus:'working';
 const insuredYears=lm8Value(e,['insuredYears','insuranceYears','سنوات التأمين','مدة الاشتراك التأميني']);
 if(!hireDate||!birthDate)return {ok:false,reason:'MISSING_DATES'};
 return LM_LEAVE_ENGINE_V2.calculate({hireDate,birthDate,asOfDate,insuredYears,disabilityEnabled,workStatus});
}
function lm8Format(n){return n==null?'—':String(n);}
function lm8Appraisal(){
 const target=document.getElementById('hr-appraisal-view');if(!target)return;
 const t=hrText;
 target.innerHTML=`<section class="hr-panel"><h1 class="text-2xl font-bold text-sky-300 mb-4">${t('إدارة تقييم الأداء','Appraisal Management')}</h1>
 <div class="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
 ${hrCard(t('الموظفون المستمرون','Active employees'),String((allEmployees||[]).filter(e=>!lm23IsArchived(e)).length),t('على رأس العمل','Currently employed'))}
 ${hrCard(t('دورات التقييم المعتمدة','Approved cycles'),'—',t('لم يتم الربط بعد','Not connected yet'))}
 ${hrCard(t('التقييمات المكتملة','Completed reviews'),'—',t('لم يتم الربط بعد','Not connected yet'))}</div>
 <div class="flex flex-wrap items-center gap-3 mb-4">
 <button class="portal-action-btn" onclick="lmAppraisalLoadEvidence()">${t('تحميل مؤشرات الدورة الحالية','Load current cycle evidence')}</button>
 <details class="text-sm"><summary class="cursor-pointer">${t('معايير وأوزان التقييم','Criteria and weights')}</summary><p class="mt-2">${t('جودة 30%، إنتاجية 25%، انضباط 20%، تعاون وسلوك 15%، مبادرة 10%.','Quality 30%, productivity 25%, reliability 20%, teamwork and conduct 15%, initiative 10%.')}</p></details></div>
 <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
 <label class="text-sm">${t('بحث بالكود أو الاسم','Search code or name')}<input id="lm8-appraisal-search" class="hr-feature-input mt-2 w-full" type="search" oninput="lm8AppraisalFilter()" placeholder="${t('بحث...','Search...')}"></label>
 <label class="text-sm">${t('الإدارة','Department')}<select id="lm8-appraisal-dept" class="hr-feature-input mt-2 w-full" onchange="lm8AppraisalFilter()"><option value="">${t('كل الإدارات','All departments')}</option>${[...new Set((allEmployees||[]).map(e=>String(lmBilingualDepartment(e)).trim()).filter(Boolean))].sort().map(d=>`<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`).join('')}</select></label></div>
 <p id="lm-appraisal-evidence-status" class="text-sm mb-3">${t('حمّل المؤشرات لعرض الموظفين المستمرين، ويمكنك تصفية النتائج.','Load active employee evidence, then optionally filter results.')}</p>
 <div id="lm-appraisal-evidence" style="overflow:auto;max-height:55vh"></div><p id="lm8-appraisal-count" class="text-sm mt-2"></p></section>`;
}
async function lmAppraisalLoadEvidence(){
 const status=document.getElementById('lm-appraisal-evidence-status'),out=document.getElementById('lm-appraisal-evidence'),t=hrText;
 if(!status||!out)return;out.textContent='';
 if(!portalIsAdmin()){status.textContent=t('الربط التجريبي للمدير العام فقط','Pilot evidence is admin-only');return;}
 status.textContent=t('جار تحميل البيانات الفعلية...','Loading live evidence...');
 try{
 await lmPayLinkAttendance();
 const link=lmPayAttendanceLink,p=link.period;
 if(!p||link.month!==lmPayrollState.month)throw Error(t('تعذر تحميل الدورة','Cycle unavailable'));
 const evidence=link.appraisalEvidence;if(!evidence||evidence.month!==link.month)throw Error(t('المؤشرات غير متاحة','Evidence unavailable'));
 const esc=x=>escapeHtml(String(x??'—'));
 const headers=[t('الكود','Code'),t('الموظف','Employee'),t('حضور مكتمل','Verified attendance'),t('أيام عمل بلا بصمة للمراجعة','Unpunched workdays for review'),t('تأخير / انصراف مبكر (دقيقة)','Late / early (minutes)'),t('جزاءات معتمدة','Approved sanctions'),t('طلبات مرضي معتمدة','Approved sick requests'),t('طلبات إجازة معتمدة','Approved leave requests'),t('معاينة التقييم','Score preview')];
 out.innerHTML='<table class="hr-feature-table w-full"><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+lmPayCycleEmployees(p).filter(e=>!lm23IsArchived(e)).map(e=>{const c=String(getEmployeeCode(e)),v=evidence.rows[c]||{};return '<tr data-code="'+esc(c)+'" data-name="'+esc(lmBilingualSearch(c,e))+'" data-dept="'+esc(String(lmBilingualDepartment(e)))+'">'+[c,getEmployeeName(e),v.attended||0,v.unpunched||0,v.minutes??'—',v.sanctions||0,v.sick||0,v.leave||0].map(x=>'<td>'+esc(x)+'</td>').join('')+'<td><button type="button" class="portal-action-btn" data-appraisal-code="'+esc(c)+'">'+t('تقييم','Review')+'</button></td></tr>';}).join('')+'</tbody></table>';
 out.querySelectorAll('[data-appraisal-code]').forEach(btn=>btn.onclick=()=>lmAppraisalScorePreview(btn.dataset.appraisalCode,evidence,p));
 lm8AppraisalFilter();
 status.textContent=p.start+' → '+p.lastAttendanceDate+' — '+t('معاينة فقط؛ عدم وجود بصمة لا يثبت الغياب، والمرضي لا يخصم درجات.','Preview only; missing punches do not establish absence; sick leave does not deduct points.');
 }catch(e){status.textContent=e.message;}
}
const LM_APPRAISAL_WEIGHTS=Object.freeze([30,25,20,15,10]);
function lmAppraisalWeightedScore(values){
 if(values.length!==5||values.some(v=>v===null||!Number.isFinite(v)||v<0||v>100))return null;
 return Math.round(values.reduce((n,v,i)=>n+v*LM_APPRAISAL_WEIGHTS[i]/100,0)*100)/100;
}
function lmAppraisalScorePreview(code,evidence,period){
 if(!portalIsAdmin())return;
 const t=hrText,e=allEmployees.find(x=>String(getEmployeeCode(x))===code),v=evidence.rows[code];if(!e||!v)return;
 const host=document.getElementById('hr-appraisal-view');if(!host)return;const previous=[...host.children];previous.forEach(x=>x.hidden=true);
 const d=document.createElement('section');d.id='lm-appraisal-score-dialog';d.dir=currentLang==='ar'?'rtl':'ltr';d.style.cssText='width:100%;padding:24px;min-width:0';
 const esc=x=>escapeHtml(String(x??'—'));
 const labels=[t('جودة العمل','Quality'),t('الإنتاجية وتحقيق الأهداف','Productivity'),t('الحضور والانضباط','Attendance and reliability'),t('التعاون والسلوك','Teamwork and conduct'),t('المبادرة والتطوير','Initiative')];
 d.className='hr-panel';
 d.style.cssText='width:100%;padding:24px;min-width:0';
 d.innerHTML=`<div class="flex items-center justify-between gap-4 mb-4"><div><h2 class="text-xl font-bold text-sky-300">${t('تقييم الأداء','Performance appraisal')}</h2><p class="mt-2">${esc(getEmployeeName(e))} — ${esc(code)}</p><p class="text-xs opacity-70">${esc(period.start+' → '+period.lastAttendanceDate)}</p></div><button type="button" class="portal-ghost-btn" aria-label="${t('إغلاق','Close')}">${t('رجوع','Back')}</button></div><button type="button" class="portal-action-btn mb-4" data-annual>${t('السجل والتقييم السنوي','Annual appraisal record')}</button>
 <div class="flex items-center justify-between gap-4 rounded-xl border border-sky-500/20 p-4 mb-4"><div><strong>${t('إجمالي التقييم','Overall score')}</strong><p class="text-xs opacity-70 mt-2">${t('بانتظار ربط دورة اعتماد المديرين','Awaiting manager approval workflow')}</p><p id="lm-appraisal-progress" class="text-xs text-sky-300 mt-2">${t('المعايير المكتملة: 0/5 — نتيجة جزئية','Completed criteria: 0/5 — Partial score')}</p></div><div id="lm-appraisal-gauge" style="display:grid;justify-items:center;min-width:190px" aria-live="polite">${lmSharedRateGauge(null,'lm-appraisal-preview','PERFORMANCE','APPRAISAL').replace('max-width:116px;height:91px','max-width:190px;height:149px')}</div></div>
 ${labels.map((label,i)=>`<div class="mb-4"><div class="flex justify-between gap-2"><label for="lm-appraisal-slider-${i}">${esc(label)}</label><span class="text-xs opacity-70">${t('الوزن','Weight')} ${LM_APPRAISAL_WEIGHTS[i]}%</span></div><div class="flex items-center gap-3 mt-2"><input id="lm-appraisal-slider-${i}" aria-label="${esc(label)}" type="range" min="0" max="100" step="1" value="0" data-slider="${i}" style="flex:1;min-width:0;accent-color:#38bdf8"><input aria-label="${esc(label)}" class="hr-feature-input" style="width:76px;text-align:center" type="number" min="0" max="100" step="1" data-score="${i}" placeholder="—"></div><p class="text-xs opacity-70 mt-1" data-weighted="${i}">— / ${LM_APPRAISAL_WEIGHTS[i]}</p></div>`).join('')}
 <details class="rounded-xl border border-slate-600/50 p-3 mb-3"><summary class="cursor-pointer">${t('مؤشرات الموظف الفعلية','Live employee evidence')}</summary><p class="text-sm mt-2">${esc(t('حضور مكتمل: ','Verified days: ')+v.attended+' | '+t('بلا بصمة للمراجعة: ','Unpunched for review: ')+v.unpunched+' | '+t('دقائق غير مغطاة: ','Uncovered minutes: ')+(v.minutes??'—')+' | '+t('جزاءات: ','Sanctions: ')+v.sanctions+' | '+t('مرضي: ','Sick: ')+v.sick)}</p></details><div class="flex gap-3 items-center mb-3"><button type="button" class="portal-action-btn" data-approve disabled>${t('اعتماد التقييم الشهري','Approve monthly review')}</button><span data-save-status class="text-sm" role="status"></span></div><p class="text-xs opacity-70">${t('لا خصم تلقائي للمرضي أو البصمات الناقصة، ولا تكرار لأثر المخالفة.','No automatic deductions for sick leave or missing punches; avoid duplicate incident deductions.')}</p>`;
 host.append(d);d.querySelector('button').onclick=()=>{d.remove();previous.forEach(x=>x.hidden=false);};d.querySelector('[data-annual]').onclick=()=>{d.hidden=true;lmAppraisalAnnualPreview(code,String(period.lastAttendanceDate).slice(0,4),d);};
 const inputs=[...d.querySelectorAll('[data-score]')],sliders=[...d.querySelectorAll('[data-slider]')];
 const approve=d.querySelector('[data-approve]'),status=d.querySelector('[data-save-status]'),cycle=evidence.month;let locked=true;const ref=db.ref('appraisal_monthly/'+code+'/'+cycle);const readValues=()=>inputs.map(x=>x.value===''||!x.validity.valid?null:Number(x.value));const refresh=()=>{const values=inputs.map(x=>x.value===''||!x.validity.valid?null:Number(x.value));const total=lmAppraisalWeightedScore(values);approve.disabled=true;const completed=values.filter(v=>v!==null).length;const partial=completed?lmAppraisalWeightedScore(values.map(v=>v===null?0:v)):null;d.querySelector('#lm-appraisal-gauge').innerHTML=lmSharedRateGauge(total===null?partial:total,'lm-appraisal-preview','PERFORMANCE','APPRAISAL').replace('max-width:116px;height:91px','max-width:190px;height:149px');d.querySelector('#lm-appraisal-progress').textContent=t('المعايير المكتملة: ','Completed criteria: ')+completed+'/5 — '+(total===null?t('نتيجة جزئية','Partial score'):t('نتيجة مكتملة للمعاينة','Complete preview'));values.forEach((v,i)=>{d.querySelector('[data-weighted="'+i+'"]').textContent=(v===null?'—':(v*LM_APPRAISAL_WEIGHTS[i]/100).toFixed(2))+' / '+LM_APPRAISAL_WEIGHTS[i];});};
 inputs.forEach((x,i)=>x.addEventListener('input',()=>{if(x.value!==''&&x.validity.valid)sliders[i].value=x.value;refresh();}));sliders.forEach((x,i)=>x.addEventListener('input',()=>{inputs[i].value=x.value;refresh();}));d.scrollIntoView({block:'start'});const load=async()=>{try{const snap=await ref.once('value');if(snap.exists()){const row=snap.val();inputs.forEach((x,i)=>{x.value=row['s'+i];sliders[i].value=x.value;x.disabled=true;sliders[i].disabled=true;});status.textContent=t('معتمد — غير قابل للتعديل','Approved — locked');}else{locked=false;status.textContent=t('غير معتمد','Not approved');}refresh();}catch(err){status.textContent=err.message;}};approve.onclick=()=>{status.textContent=t('الاعتماد متوقف لحين ربط اعتماد مدير الإدارة أولاً','Approval disabled until department manager approval is connected');};load();
}
function lmAppraisalAnnualPreview(code,year,monthlyPage,scopedEmployee){
 const host=document.getElementById('hr-appraisal-view');if(!host)return;
 if(!portalIsAdmin()&&!scopedEmployee)return;
 const e=scopedEmployee||allEmployees.find(x=>String(getEmployeeCode(x))===code);if(!e)return;
 const t=hrText,esc=x=>escapeHtml(String(x??'—'));
 const d=document.createElement('section');d.className='hr-panel';d.dir=currentLang==='ar'?'rtl':'ltr';d.style.cssText='width:100%;padding:24px;min-width:0';
 const gauge=(id,top,bottom,value=null)=>lmSharedRateGauge(value,id,top,bottom).replace('max-width:116px;height:91px','max-width:190px;height:149px');
 d.innerHTML=`<div class="flex justify-between items-center gap-3 mb-4"><div><h2 class="text-xl font-bold text-sky-300">${t('سجل التقييم السنوي','Annual appraisal record')}</h2><p>${esc(getEmployeeName(e))} — ${esc(code)}</p></div><button class="portal-ghost-btn" type="button">${t('رجوع','Back')}</button></div><label class="block mb-4">${t('السنة التقييمية','Review year')} <input data-year class="hr-feature-input" type="number" min="2000" max="2100" step="1" value="${esc(year)}"></label><p class="text-sm mb-4 opacity-80">${t('السجل يعرض التقييمات النهائية المعتمدة فقط؛ لا تُحتسب الشهور الفارغة صفراً.','Only final approved reviews are shown; missing months are not zero.')}</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">${Array.from({length:12},(_,i)=>`<div class="rounded-xl border border-sky-500/20 p-3 text-center"><strong data-month="${i}"></strong><div data-month-gauge="${i}" style="display:grid;justify-items:center">${gauge('lm-annual-month-'+i,'PERFORMANCE','MONTHLY')}</div><p data-month-status="${i}" class="text-xs opacity-70">${t('جاري التحميل','Loading')}</p></div>`).join('')}</div><div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">${[[t('متوسط التقييمات الشهرية','Monthly average'),'average','ANNUAL','AVERAGE'],[t('التقييم السنوي النهائي','Final annual appraisal'),'final','FINAL','APPRAISAL']].map(([label,id,top,bottom])=>`<div class="rounded-xl border border-sky-500/20 p-4 text-center"><strong>${label}</strong><div ${id==='final'?'data-final-gauge':'data-average-gauge'} style="display:grid;justify-items:center">${gauge('lm-annual-'+id,top,bottom)}</div><p ${id==='final'?'data-final-status':'data-average-status'} class="text-xs opacity-70">${t('بانتظار الربط والاعتماد','Awaiting records and approval')}</p></div>`).join('')}</div><p class="text-sm mt-4">${t('الزيادة السنوية ترتبط حصرياً بالتقييم السنوي النهائي المعتمد، وليس المتوسط الشهري.','Annual raises depend exclusively on the approved final annual appraisal, not the monthly average.')}</p>`;
 const criteria=[t('جودة العمل','Quality'),t('الإنتاجية وتحقيق الأهداف','Productivity'),t('الحضور والانضباط','Attendance and reliability'),t('التعاون والسلوك','Teamwork and conduct'),t('المبادرة والتطوير','Initiative')];
 const panel=document.createElement('section');panel.className='rounded-xl border border-sky-500/20 p-4 mt-5';panel.innerHTML=`<h3 class="text-xl font-bold text-sky-300 mb-3">${t('نموذج التقييم السنوي المستقل','Independent annual appraisal')}</h3><p class="mb-3" data-period></p><p class="text-sm mb-4">${t('قيّم الأداء طوال السنة؛ المتوسط الشهري مرجع فقط ولا يدخل في المعادلة.','Assess the entire year; monthly average is reference only and is not part of the formula.')}</p><div data-annual-progress class="mb-3"></div>${criteria.map((label,i)=>`<div class="mb-4"><div class="flex justify-between"><label>${esc(label)}</label><span>${LM_APPRAISAL_WEIGHTS[i]}%</span></div><div class="flex items-center gap-3 mt-2"><input type="range" min="0" max="100" value="0" data-annual-slider="${i}" style="flex:1;accent-color:#38bdf8"><input type="number" min="0" max="100" step="1" data-annual-score="${i}" class="hr-feature-input" style="width:76px" placeholder="—"></div><p data-annual-weight="${i}" class="text-xs opacity-70"></p></div>`).join('')}<label>${t('مبررات التقييم السنوي وتوصيات المدير','Annual assessment rationale and manager recommendations')}<textarea class="hr-feature-input block w-full mt-2" rows="4"></textarea></label><p class="text-sm mt-3">${t('معاينة فقط — الحفظ والاعتماد السنوي غير مفعلين بعد.','Preview only — annual saving and approval are not enabled yet.')}</p>`;d.append(panel);if(portalIsAdmin())panel.querySelectorAll('input,textarea').forEach(x=>x.disabled=true);const inputs=[...panel.querySelectorAll('[data-annual-score]')],sliders=[...panel.querySelectorAll('[data-annual-slider]')];const refresh=()=>{const values=inputs.map(x=>x.value===''||!x.validity.valid?null:Number(x.value)),n=values.filter(v=>v!==null).length,total=lmAppraisalWeightedScore(values);panel.querySelector('[data-annual-progress]').textContent=t('المعايير المكتملة: ','Completed criteria: ')+n+'/5';values.forEach((v,i)=>panel.querySelector('[data-annual-weight="'+i+'"]').textContent=(v===null?'—':(v*LM_APPRAISAL_WEIGHTS[i]/100).toFixed(2))+' / '+LM_APPRAISAL_WEIGHTS[i]);d.querySelector('[data-final-gauge]').innerHTML=gauge('lm-annual-final','FINAL','APPRAISAL',n?lmAppraisalWeightedScore(values.map(v=>v??0)):null);d.querySelector('[data-final-status]').textContent=total===null?t('نتيجة جزئية غير معتمدة','Unapproved partial score'):t('نتيجة سنوية للمعاينة — غير معتمدة','Annual preview — not approved');};inputs.forEach((x,i)=>x.oninput=()=>{if(x.value!==''&&x.validity.valid)sliders[i].value=x.value;refresh();});sliders.forEach((x,i)=>x.oninput=()=>{inputs[i].value=x.value;refresh();});
 let loadSeq=0;const loadMonthly=async(y)=>{const seq=++loadSeq;const show=(i,value,label)=>{d.querySelector('[data-month-gauge="'+i+'"]').innerHTML=gauge('lm-annual-month-'+i,'PERFORMANCE','MONTHLY',value);d.querySelector('[data-month-status="'+i+'"]').textContent=label;};const avg=(value,label)=>{d.querySelector('[data-average-gauge]').innerHTML=gauge('lm-annual-average','ANNUAL','AVERAGE',value);d.querySelector('[data-average-status]').textContent=label;};for(let i=0;i<12;i++)show(i,null,t('جاري التحميل','Loading'));avg(null,t('جاري التحميل','Loading'));try{if(!portalIsAdmin())await lmPortalRequirePermission('appraisal','view');const rows=await Promise.all(Array.from({length:12},(_,i)=>db.ref('appraisal_monthly/'+code+'/'+y+'-'+String(i+1).padStart(2,'0')).once('value')));if(seq!==loadSeq||!d.isConnected)return;const scores=[];rows.forEach((snap,i)=>{const row=snap.val(),value=row?.total;if(row?.status==='APPROVED'&&typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100){scores.push(value);show(i,value,t('معتمد','Approved'));}else show(i,null,t('لا يوجد تقييم معتمد','No approved review'));});avg(scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:null,t('عدد الشهور المعتمدة: ','Approved months: ')+scores.length+'/12');}catch(err){if(seq!==loadSeq||!d.isConnected)return;for(let i=0;i<12;i++)show(i,null,t('تعذر قراءة السجل','Record unavailable'));avg(null,t('تعذر التحميل: ','Load failed: ')+(err.code||err.message));}};
 const paint=()=>{const y=Number(d.querySelector('[data-year]').value);if(!Number.isInteger(y)||y<2000||y>2100)return;panel.querySelector('[data-period]').textContent=y+'-01-01 → '+y+'-12-31';d.querySelectorAll('[data-month]').forEach((el,i)=>el.textContent=new Intl.DateTimeFormat(currentLang==='ar'?'ar-EG':'en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(y,i,1))));loadMonthly(y);};d.querySelector('[data-year]').addEventListener('change',()=>{inputs.forEach(x=>x.value='');sliders.forEach(x=>x.value=0);panel.querySelector('textarea').value='';paint();refresh();});d.querySelector('button').onclick=()=>{d.remove();if(monthlyPage)monthlyPage.hidden=false;};(monthlyPage?.parentElement||host).append(d);paint();refresh();d.scrollIntoView({block:'start'});
}
let lmAppraisalPage=1;
function lm8AppraisalFilter(page=1){
 const q=String(document.getElementById('lm8-appraisal-search')?.value||'').trim().toLowerCase();
 const d=document.getElementById('lm8-appraisal-dept')?.value||'';
 const rows=[...document.querySelectorAll('#lm-appraisal-evidence tbody tr')];
 const matches=rows.filter(r=>(!q||(/^\d+$/.test(q)?r.dataset.code===q:r.dataset.name.toLowerCase().includes(q)))&&(!d||r.dataset.dept===d));
 const pages=Math.max(1,Math.ceil(matches.length/25));lmAppraisalPage=Math.max(1,Math.min(pages,page));
 const visible=new Set(matches.slice((lmAppraisalPage-1)*25,lmAppraisalPage*25));
 rows.forEach(r=>r.hidden=!visible.has(r));
 const count=document.getElementById('lm8-appraisal-count');if(!count)return;
 count.replaceChildren(document.createTextNode(hrText('عدد النتائج: ','Results: ')+matches.length+' — '+lmAppraisalPage+'/'+pages+' '));
 if(pages>1)for(const [label,delta] of [[hrText('السابق','Previous'),-1],[hrText('التالي','Next'),1]]){
 const btn=document.createElement('button');btn.type='button';btn.className='portal-ghost-btn';btn.textContent=label;btn.disabled=lmAppraisalPage+delta<1||lmAppraisalPage+delta>pages;btn.onclick=()=>lm8AppraisalFilter(lmAppraisalPage+delta);count.append(btn);
 }
}

/* Phase 11: render the hover help as a body-level overlay, outside the clipped table. */
(function(){
 let floating=null,anchor=null;
 function close(){if(floating){floating.remove();floating=null;}anchor=null;}
 function position(){
  if(!floating||!anchor||!anchor.isConnected){close();return;}
  const a=anchor.getBoundingClientRect(),width=Math.min(260,window.innerWidth-24);
  floating.style.width=width+'px';
  const height=floating.getBoundingClientRect().height;
  // Prefer directly above the balance cell; below only when the row is near the top.
  const above=a.top-height-8,below=a.bottom+8;
  const top=above>=8?above:(below+height<=window.innerHeight-8?below:Math.max(8,above));
  floating.style.setProperty('top',Math.round(top)+'px','important');
  const left=a.left+a.width/2-width/2;
  floating.style.setProperty('left',Math.round(Math.max(12,Math.min(left,window.innerWidth-width-12)))+'px','important');
 }
 function show(el){
  if(anchor===el&&floating){position();return;}
  close();const inner=el.querySelector('.lm10-pop');if(!inner)return;
  anchor=el;floating=inner.cloneNode(true);
  floating.classList.add('lm11-floating-pop');floating.setAttribute('dir',getComputedStyle(el).direction);
  document.body.appendChild(floating);position();
 }
 document.addEventListener('mouseover',e=>{const el=e.target.closest?.('.lm10-hover');if(el)show(el);else if(anchor&&!anchor.matches(':focus-within'))close();},true);
 document.addEventListener('mouseout',e=>{if(anchor&&anchor.contains(e.target)&&(!e.relatedTarget||!anchor.contains(e.relatedTarget))&&!anchor.matches(':focus-within'))close();},true);
 document.addEventListener('focusin',e=>{const el=e.target.closest?.('.lm10-hover');if(el)show(el);},true);
 document.addEventListener('focusout',e=>{if(anchor&&anchor.contains(e.target))requestAnimationFrame(()=>{if(anchor&&!anchor.matches(':focus-within')&&!anchor.matches(':hover'))close();});},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close();},true);
 window.addEventListener('scroll',()=>{if(floating)position();},true);
 window.addEventListener('resize',()=>{if(floating)position();});
 const observer=new MutationObserver(()=>{if(anchor&&!anchor.isConnected)close();});
 observer.observe(document.body,{childList:true,subtree:true});
})();

/* Phase 13 — Leave settlement rules: read-only, no ledger or salary writes.
   The year-of-hire is cycle year 1; the partial first year and 15-day use
   benchmark are both prorated by calendar months (hire month included).
   Exception increases require verified, non-duplicated business-need refusals.
   Missing approval dates or leave ledgers are not silently inferred. */
const LM13=Object.freeze({
 date(v){return lm8Date(v);},
 number(v){const n=lm3Num(v);return n!==null&&n>=0?n:null;},
 yearMonths(hire,year){const hy=Number(hire.slice(0,4));return year<hy?0:year===hy?13-Number(hire.slice(5,7)):12;},
 dateAge(birth,year){if(!birth)return null;return year-Number(birth.slice(0,4))-(('01-01')<birth.slice(5)?1:0);},
 annual(e,hire,year){
  const f=e.hr_five_percent||{};
  if(f.enabled&&f.workStatus==='outside')return {days:0,verified:true,reason:'outside'};
  if(f.enabled&&f.workStatus==='working')return {days:45,verified:true,reason:'disability'};
  const birth=this.date(fahdEmployeeBirth(e));
  if(!birth)return {days:null,verified:false,reason:'birth missing'};
  if(this.dateAge(birth,year)>=50)return {days:30,verified:true,reason:'age'};
  // Historical in-company service: use hire date, not a current 'years of service' field.
  // Once 10 full years are completed, the 30-day entitlement applies prospectively.
  const anniversaryYear=Number(hire.slice(0,4))+10;
  const anniversaryMonth=Number(hire.slice(5,7));
  if(year>anniversaryYear || (year===anniversaryYear && anniversaryMonth===1))
   return {days:30,verified:true,reason:'company-tenure'};
  if(year===anniversaryYear)
   return {days:21,verified:true,reason:'company-tenure-transition',splitMonth:anniversaryMonth};
  // Additional verified prior service is effective no earlier than HR submission.
  // It does not alter company hire date or service years shown on the profile.
  const extra=e.hr_extra_insurance;
  if(extra?.enabled===true&&extra?.verified===true&&Number.isInteger(Number(extra.years))&&Number(extra.years)>0){
   const submitted=this.date(extra.submittedAt);
   if(!submitted)return {days:null,verified:false,reason:'insurance submission date missing'};
   const required=Math.max(0,10-Number(extra.years));
   const hireThreshold=new Date(Date.UTC(Number(hire.slice(0,4))+Math.ceil(required),Number(hire.slice(5,7))-1,Number(hire.slice(8,10)))).toISOString().slice(0,10);
   const effective=required===0?submitted:(hireThreshold>submitted?hireThreshold:submitted);
   const effectYear=Number(effective.slice(0,4)),effectMonth=Number(effective.slice(5,7));
   if(year>effectYear)return {days:30,verified:true,reason:'additional-insurance'};
   if(year===effectYear)return {days:21,verified:true,reason:'additional-insurance-transition',splitMonth:effectMonth};
  }
  const insurance=this.number(lmBField(e,['insuredYears','insuranceYears','سنوات التأمين','مدة الاشتراك التأميني']));
  const approval=this.date(lmBField(e,['insuranceApprovalDate','insuredTenureApprovalDate','تاريخ اعتماد المدة التأمينية']));
  // Approval date is mandatory for a historical entitlement increase.
  if(insurance!==null&&insurance>=10){
   if(!approval)return {days:null,verified:false,reason:'insurance approval date missing'};
   if(approval.slice(0,4)<String(year))return {days:30,verified:true,reason:'insured'};
   if(approval.slice(0,4)===String(year))return {days:21,verified:true,reason:'insured-approval-transition',splitMonth:Number(approval.slice(5,7))};
  }
  return {days:year===Number(hire.slice(0,4))?15:21,verified:true,reason:'standard'};
 },
 cap(e,settlementYear){
  const hire=this.date(lm3Hire(e)),y=Number(settlementYear);
  if(!hire||!lm19SettlementYear(e,y))return {ok:false,reason:'Settlement year / hire date requires review'};
  const from=lm19PreviousBoundary(e,y);if(from===null)return {ok:false,reason:'Settlement cycle start missing'};
  const rows=[];let entitlement=0,benchmark=0;
  for(let yr=from;yr<y;yr++){
   const months=this.yearMonths(hire,yr),a=this.annual(e,hire,yr);
   if(!a.verified)return {ok:false,reason:a.reason};
   const earned=Math.round((a.splitMonth ? (21*(a.splitMonth-1)+30*(13-a.splitMonth))/12 : a.days*months/12)*10000)/10000;
   // Settlement ceiling is based on the FULL annual rate for each calendar year
   // in the cycle, even when the employee joined midyear. Accrual remains prorated.
   // Original agreed examples: 15/21/21 => 12 days; 30/30/30 => 45 days.
   // The annual 15-day use benchmark is a ceiling rule, NOT a deduction from
   // the employee's actual recorded balance or a proration of that ceiling.
   const annualForCap=a.splitMonth
    ? (21*(a.splitMonth-1)+30*(13-a.splitMonth))/12
    : a.days;
   const yearlyCap=Math.max(0,annualForCap-15);
   const minimum=15;
   rows.push({year:yr,months,annual:a.days,earned,minimum,yearlyCap});
   entitlement+=earned;benchmark+=minimum;
  }
  let base=Math.round(rows.reduce((sum,row)=>sum+row.yearlyCap,0)*10000)/10000;
  // Explicit agreed exception: actively working employees in the 5% category
  // have a 45-day maximum for a three-calendar-year settlement cycle.
  if(e.hr_five_percent?.enabled&&e.hr_five_percent.workStatus==='working')base=Math.min(base,45);
  // Only verified business-need refusals in a dedicated record may increase the cap.
  const ledger=e.hr_leave_business_refusals;
  let exception=0,verified=true;
  if(Array.isArray(ledger)){
   const seen=new Set();
   for(const x of ledger){
    if(!x||x.verified!==true||x.reason!=='BUSINESS_NEED'||!x.requestId||!x.rejectedByUid||!x.rejectedAt||!Number.isFinite(Number(x.eligibleDays))||Number(x.eligibleDays)<0){verified=false;continue;}
    if(seen.has(x.requestId))continue;seen.add(x.requestId);
    const yr=Number(String(x.rejectedAt).slice(0,4));if(yr>=from&&yr<y)exception+=Number(x.eligibleDays);
   }
  }else if(ledger!=null)verified=false;
  exception=Math.round(exception*10000)/10000;
  return {ok:true,rows,entitlement,benchmark,base,exception,exceptionVerified:verified,cap:base+exception};
 }
});
/* Leave report: separate earned-to-date from end-of-cycle forecast.
   The report is read-only; no balances, ledger or Firebase values are changed.
   A started calendar month counts as a full accrual month (agreed leave rule).
   The selected settlement year is the cycle's END boundary, exclusive. */
function lm24AccruedInCycle(e,settlementYear,cutoffDate){
 const hire=LM13.date(lm3Hire(e)),y=Number(settlementYear);
 if(!hire||!lm19SettlementYear(e,y))return {ok:false,reason:'Settlement cycle requires review'};
 const from=lm19PreviousBoundary(e,y),today=LM13.date(cutoffDate);
 if(from===null||!today)return {ok:false,reason:'Invalid cycle or cutoff date'};
 const exclusiveEnd=`${y}-01-01`,end=today<exclusiveEnd?today:exclusiveEnd;
 let earned=0,benchmark=0,cap=0;
 for(let yr=from;yr<y;yr++){
  const firstMonth=yr===Number(hire.slice(0,4))?Number(hire.slice(5,7)):1;
  if(yr<Number(hire.slice(0,4))||yr>Number(end.slice(0,4)))continue;
  const lastMonth=yr<Number(end.slice(0,4))?12:(end===exclusiveEnd?0:Number(end.slice(5,7)));
  if(lastMonth<firstMonth)continue;
  const a=LM13.annual(e,hire,yr);
  if(!a.verified)return {ok:false,reason:a.reason};
  for(let month=firstMonth;month<=lastMonth;month++){
   const rate=a.splitMonth?(month<a.splitMonth?21:30):a.days;
   earned+=rate/12;
   benchmark+=15/12;
   cap+=Math.max(0,rate-15)/12;
  }
 }
 return {ok:true,earned:Math.round(earned*10000)/10000,benchmark:Math.round(benchmark*10000)/10000,cap:Math.round(cap*10000)/10000};
}
/* Archive recovery: retirement/end-service must be based on verified actual
   dates/status, not on a selected future report year. Read-only classification. */
let lm12ReportMode='ordinary';
function lmArchiveToday(){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}`;
}
function lmArchiveSpecial(e){
 const birthday=lm23SixtyDate(e),today=lmArchiveToday();
 const sixty=!!(birthday&&birthday<=today);
 const lifecycle=e?.hr_service_lifecycle||{};
 const ended=lm23IsArchived(e)&&!!lm8Date(lifecycle.endDate)&&lm8Date(lifecycle.endDate)<=today;
 return {sixty,ended,special:sixty||ended};
}
function lm12OpenSpecialReport(){lm12ReportMode='special';lm12OpenReport();}
function lm12OpenOrdinaryReport(){lm12ReportMode='ordinary';lm12OpenReport();}
let lm12ReportRows=[];
function lm12OpenReport(){
 const t=lm3T,esc=lm3Escape,allYears=!!document.getElementById('lm5-all-years')?.checked;
 const requestedYear=Number(document.getElementById('lm3-settlement')?.value||0);
 // Special cases are kept out of the ordinary financial report. Use the
 // same active filters but do not hide special cases because their cycle is annual.
 const reportSource=(lm12ReportMode==='special'?lm3Rows().filter(r=>{
   const q=String(document.getElementById('lm3-search')?.value||'').trim().toLowerCase();
   const dept=document.getElementById('lm3-dept')?.value||'';
   const cat=document.getElementById('lm3-category')?.value||'';
   return (!q||String(r.code)===q||String(r.name).toLowerCase().includes(q))&&(!dept||r.dept===dept)&&(!cat||r.category===cat);
 }):(lm3State.filtered||[])).filter(r=>lmArchiveSpecial(r.e).special===(lm12ReportMode==='special'));
 lm12ReportRows=reportSource.map(r=>{
  const salary=lm3Salary(r.e),balance=lm3Balance(r.e),year=allYears?Number((r.settlement||'').slice(0,4)):requestedYear;
  const specialState=lmArchiveSpecial(r.e);
  const retirement=specialState.sixty&&lm19SixtyYear(r.e)!==null&&year>=lm19SixtyYear(r.e);
  const ended=specialState.ended;
  const full=retirement||ended;
  const baseRule=full?{ok:true,entitlement:null,benchmark:0,base:null,exception:0,exceptionVerified:true,cap:null}:LM13.cap(r.e,year);
  const rule={...baseRule,retirement,ended,cutoff:ended?r.e.hr_service_lifecycle.endDate:retirement?lm23SixtyDate(r.e):null};
  const toDate=full?null:lm24AccruedInCycle(r.e,year,lmArchiveToday());
  const archivedSnapshot=ended?r.e.hr_leave_end_service_snapshot:null;
  const retirementSnapshot=retirement?r.e.hr_leave_retirement_snapshot:null;
  const effectiveBalance=ended&&archivedSnapshot&&archivedSnapshot.remainingDays!=null?Number(archivedSnapshot.remainingDays):
   retirement&&retirementSnapshot&&retirementSnapshot.remainingDays!=null?Number(retirementSnapshot.remainingDays):balance;
  // A settlement is assessed against the FULL cap at the selected cycle end,
  // not the proportional cap accrued as of the report date. Accrued-to-date
  // remains informational only. Verified business-need days increase the cap.
  const days=rule.ok&&effectiveBalance!==null?(full?effectiveBalance:Math.min(effectiveBalance,rule.cap)):null;
  const nonSettleable=rule.ok&&effectiveBalance!==null&&!full?Math.max(0,effectiveBalance-rule.cap):null;
  const hasCutoffProof=!full||(ended&&archivedSnapshot&&Number.isFinite(Number(archivedSnapshot.remainingDays)))||
    (retirement&&r.e.hr_leave_retirement_snapshot&&Number.isFinite(Number(r.e.hr_leave_retirement_snapshot.remainingDays)));
  const valid=rule.ok&&(full||toDate?.ok)&&rule.exceptionVerified&&salary!==null&&salary>=0&&effectiveBalance!==null&&effectiveBalance>=0&&hasCutoffProof;
  // Retirement/end-service full balances are only estimates until a dated leave ledger is approved.
  return {...r,year,rule,toDate,salary,balance:effectiveBalance,days,nonSettleable,hasCutoffProof,daily:salary===null?null:salary/30,total:valid?(salary/30)*days:null,valid};
 });
 const valid=lm12ReportRows.filter(r=>r.valid),sumDays=valid.reduce((n,r)=>n+r.days,0),sumMoney=valid.reduce((n,r)=>n+r.total,0);
 document.getElementById('lm12-settlement-report')?.remove();
 const overlay=document.createElement('div');overlay.id='lm12-settlement-report';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
 const cols=[t('الكود','Code'),t('اسم الموظف','Employee'),t('الإدارة','Department'),t('الرصيد الحالي','Current balance'),t('سنة التسوية','Settlement year'),t('سقف المستحق عند التسوية نهاية الدورة','Cycle-end settlement cap'),t('الرصيد المستحق حتى تاريخه','Accrued to date'),t('الاستحقاق في نهاية الدورة','Cycle-end entitlement'),t('أيام مرفوضة لحاجة العمل','Verified business-need days'),t('رصيد التسوية النهائي','Final settlement days'),t('أيام غير قابلة للتسوية','Non-settleable days'),t('الأجر اليومي','Daily wage'),t('القيمة المالية','Amount'),t('الحالة','Status')];
 const status=r=>!r.valid&&(r.rule.retirement||r.rule.ended)&&!r.hasCutoffProof?t('يلزم رصيد موثق بتاريخ القطع','Verified cutoff balance required'):r.valid?(r.rule.ended?t('إنهاء خدمة — حساب تجريبي تلقائي دون اعتماد','End of service — automatic test calculation, no approval'):t('حساب مبدئي — يحتاج اعتماد','Provisional — approval required')):t('يحتاج مراجعة: ','Review: ')+(r.rule.ok?(r.rule.exceptionVerified?t('الراتب أو الرصيد ناقص','Missing salary/balance'):t('سجل رفض غير معتمد','Unverified refusal')):r.rule.reason);
 overlay.innerHTML=`<div class="lm12-sheet"><header class="lm12-head"><div><h2>${lm12ReportMode==='special'?t('تسويات المعاش وإنهاء الخدمة','Retirement and end-of-service settlements'):t('التسويات العادية','Ordinary leave settlements')}</h2><p>${t('دورة ثلاثية قبل الستين وسنوية من يناير التالي لبلوغ الستين، مع حد التسوية والاستثناء الموثق.','Three-year cycles before age 60, annual January settlements thereafter, with caps and verified exceptions.')}</p></div><div class="lm12-actions"><button type="button" onclick="lm12OpenOrdinaryReport()">${t('التسويات العادية','Ordinary settlements')}</button><button type="button" onclick="lm12OpenSpecialReport()">${t('المعاش وإنهاء الخدمة','Retirement & end of service')}</button><button type="button" onclick="lm12Export()">${t('تصدير Excel','Export Excel')}</button><button type="button" onclick="lm12Print()">${t('طباعة','Print')}</button><button type="button" onclick="lm12Close()">${t('العودة للأرصدة','Back to balances')} ×</button></div></header>
 <div class="lm12-summary"><div>${t('الموظفون','Employees')}<strong>${lm12ReportRows.length}</strong></div><div>${t('أيام التسوية المبدئية','Provisional days')}<strong>${sumDays.toLocaleString()}</strong></div><div>${t('القيمة المبدئية','Provisional amount')}<strong>${lm3Money(sumMoney)}</strong></div><div>${t('تحتاج مراجعة','Needs review')}<strong>${lm12ReportRows.length-valid.length}</strong></div></div>
 <p class="lm12-note">${t('تنبيه: الأرصدة الحالية تعكس البيانات المسجلة ولا تمثل بالضرورة رصيد يناير التاريخي. الاستحقاق في نهاية الدورة توقع وليس رصيدًا مكتسبًا اليوم؛ رصيد التسوية محسوب بسقف نهاية الدورة؛ الاستحقاق حتى تاريخه معلوماتي فقط. والأيام غير القابلة للتسوية للإشعار السنوي في نوفمبر فقط، ولا تخصم من الرصيد. لا يتم الصرف أو تصفير الأرصدة قبل التحقق من حركة الإجازات والاعتماد. الموافقات والرفض من ESS لم يتم ربطها بعد.','Important: current recorded balances are not necessarily historical January balances. End-of-cycle entitlement is a forecast, not earned leave today; settlement days use the cycle-end cap; accrued-to-date is informational only. Non-settleable days are for the November notice only and are not deducted. No payout or reset without a verified leave ledger and approval. ESS approvals/refusals are not yet connected.')}</p>
 <div class="lm12-scroll"><table><thead><tr>${cols.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${lm12ReportRows.map(r=>`<tr><td>${esc(r.code)}</td><td>${esc(r.name)}</td><td>${esc(r.dept)}</td><td>${r.balance??'—'}</td><td>${r.year||'—'}</td><td>${r.rule.retirement||r.rule.ended?t('تسوية كاملة','Full balance'):r.rule.ok?r.rule.cap:'—'}</td><td>${r.toDate?.ok?r.toDate.earned:'—'}</td><td>${r.rule.ok&&!r.rule.retirement&&!r.rule.ended?r.rule.entitlement:'—'}</td><td>${r.rule.ok?r.rule.exception:'—'}</td><td>${r.days??'—'}</td><td>${r.nonSettleable??'—'}</td><td>${lm3Money(r.daily)}</td><td>${lm3Money(r.total)}</td><td>${esc(status(r))}</td></tr>`).join('')||`<tr><td colspan="14">${t('لا توجد نتائج','No results')}</td></tr>`}</tbody><tfoot><tr><td colspan="9">${t('إجمالي السجلات القابلة للحساب','Total calculable records')}</td><td>${sumDays}</td><td>${valid.reduce((n,r)=>n+(r.nonSettleable||0),0)}</td><td></td><td>${lm3Money(sumMoney)}</td><td>${valid.length}/${lm12ReportRows.length}</td></tr></tfoot></table></div></div>`;
 document.body.appendChild(overlay);document.body.classList.add('lm12-open');
}
function lm12Close(){document.getElementById('lm12-settlement-report')?.remove();document.body.classList.remove('lm12-open');}
function lm12Export(){
 if(!window.XLSX){showToast(lm3T('مكتبة Excel غير متاحة','Excel library unavailable'),true);return;}
 const t=lm3T;
 const headings=[t('الكود','Code'),t('اسم الموظف','Employee'),t('الإدارة','Department'),t('الرصيد الحالي','Current balance'),t('سنة التسوية','Settlement year'),t('سقف المستحق عند التسوية نهاية الدورة','Cycle-end settlement cap'),t('الرصيد المستحق حتى تاريخه','Accrued to date'),t('الاستحقاق في نهاية الدورة','Cycle-end entitlement'),t('أيام مرفوضة لحاجة العمل','Verified business-need days'),t('رصيد التسوية النهائي','Final settlement days'),t('أيام غير قابلة للتسوية','Non-settleable days'),t('الأجر اليومي','Daily wage'),t('القيمة المالية','Amount'),t('الحالة','Status')];
 const data=[headings,...lm12ReportRows.map(r=>[r.code,r.name,r.dept,r.balance??'',r.year||'',r.rule.ok?r.rule.cap:'',r.toDate?.ok?r.toDate.earned:'',r.rule.ok?r.rule.entitlement:'',r.rule.ok?r.rule.exception:'',r.days??'',r.nonSettleable??'',r.daily??'',r.total??'',r.valid?t('مبدئي','Provisional'):t('مراجعة','Review')])];
 const valid=lm12ReportRows.filter(r=>r.valid);
 data.push([t('الإجمالي','Total'),'','','','','','','','',valid.reduce((n,r)=>n+r.days,0),valid.reduce((n,r)=>n+(r.nonSettleable||0),0),'',valid.reduce((n,r)=>n+r.total,0),'']);
 const ws=XLSX.utils.aoa_to_sheet(data);ws['!cols']=headings.map((_,i)=>({wch:i===1?35:i===2?30:21}));
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Leave Settlement');
 XLSX.writeFile(wb,'LactoMisr_Leave_Settlement_'+new Date().toISOString().slice(0,10)+'.xlsx');
}
function lm12Print(){window.print();}


/* Phase 15: legacy settlement-cycle anchors, independent from original hire dates. */
function lm15LegacyEmployees(){return (allEmployees||[]).filter(e=>{const y=Number(String(lm3Hire(e)||'').slice(0,4));return y>=1950&&y<=2100;}).sort((a,b)=>String(getEmployeeCode(a)).localeCompare(String(getEmployeeCode(b)),undefined,{numeric:true}));}
function lm15OpenLegacy(){
 const t=lm3T,esc=lm3Escape;
 document.getElementById('lm15-legacy-overlay')?.remove();
 const legacy=lm15LegacyEmployees();
 const root=document.createElement('div');root.id='lm15-legacy-overlay';root.className='lm15-legacy-overlay';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
 root.innerHTML=`<div class="lm15-legacy-sheet"><header class="lm15-legacy-head"><div><h2>${t('بداية دورات التسوية المعتمدة','Approved employee settlement cycles')}</h2><p>${t('تاريخ التعيين ثابت لحساب الأقدمية. السنة المخصصة تغيّر جدول التسوية فقط، ولا تعيد حساب الأرصدة الافتتاحية أو التسويات السابقة.','Hire date remains unchanged for tenure. The override only changes the settlement schedule; opening balances and past settlements are untouched.')}</p></div><button type="button" class="portal-ghost-btn" onclick="lm15CloseLegacy()">${t('إغلاق','Close')} ×</button></header><label class="lm15-legacy-search">${t('بحث بالكود أو الاسم','Search by code or name')} <input id="lm15-legacy-search" type="search" oninput="lm15FilterLegacy()" placeholder="${t('بحث','Search')}"></label><div class="lm15-legacy-scroll"><table class="hr-feature-table"><thead><tr>${[t('الكود','Code'),t('الموظف','Employee'),t('تاريخ التعيين','Hire date'),t('بداية الدورة المعتمدة','Approved cycle start'),t('التسوية القادمة','Next settlement'),t('الإجراء','Action')].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${legacy.map(e=>{const code=String(getEmployeeCode(e)),hire=lm3Hire(e),saved=e.hr_leave_settlement_cycle?.startYear;return `<tr data-search="${esc((code+' '+getEmployeeName(e)).toLowerCase())}"><td>${esc(code)}</td><td>${esc(getEmployeeName(e))}</td><td dir="ltr">${esc(hire)}</td><td><label class="lm16-auto-label"><input type="checkbox" id="lm16-auto-${esc(code)}" ${saved==null?'checked':''} onchange="lm16ToggleYear('${esc(code)}')"> ${t('من تاريخ التعيين','From hire date')}</label><select id="lm15-year-${esc(code)}" ${saved==null?'disabled':''}>${Array.from({length:101},(_,i)=>2000+i).map(y=>`<option value="${y}" ${Number(saved)===y?'selected':''}>${y}</option>`).join('')}</select></td><td dir="ltr">${esc(lm15Next(e)||'—')}</td><td><button class="portal-ghost-btn" type="button" onclick="lm15SaveLegacy('${esc(code)}')">${t('حفظ','Save')}</button></td></tr>`;}).join('')}</tbody></table></div><p class="lm15-legacy-status" id="lm15-legacy-status">${t('التغيير يتطلب صلاحية المسؤول، ويُسجَّل في سجل التدقيق.','Administrator authorization is required; every change is audited.')}</p></div>`;
 document.body.appendChild(root);
}
function lm16ToggleYear(code){const cb=document.getElementById('lm16-auto-'+code),sel=document.getElementById('lm15-year-'+code);if(sel&&cb)sel.disabled=cb.checked;}
function lm15FilterLegacy(){const q=String(document.getElementById('lm15-legacy-search')?.value||'').trim().toLowerCase();document.querySelectorAll('#lm15-legacy-overlay tbody tr').forEach(tr=>tr.hidden=!tr.dataset.search.includes(q));}
function lm15CloseLegacy(){document.getElementById('lm15-legacy-overlay')?.remove();}
async function lm15SaveLegacy(code){
 const t=lm3T,el=document.getElementById('lm15-legacy-status');if(!el)return;
 if(!portalIsAdmin()||!portalAuth.currentUser){el.textContent=t('لا تملك صلاحية الاعتماد.','Administrator permission required.');return;}
 const e=(allEmployees||[]).find(x=>String(getEmployeeCode(x))===String(code));
 if(!e){el.textContent=t('الموظف غير موجود.','Employee not found.');return;}
 const select=document.getElementById('lm15-year-'+code);if(!select)return;
 const auto=document.getElementById('lm16-auto-'+code)?.checked;
 const year=auto?null:Number(select.value);
 const hireYear=Number(String(lm3Hire(e)||'').slice(0,4));
 if(year!==null&&(!Number.isInteger(year)||year<2000||year>2100)){el.textContent=t('سنة غير صالحة.','Invalid cycle year.');return;}
 const prev=e.hr_leave_settlement_cycle?.startYear??null;
 if(Number(prev||0)===Number(year||0)){el.textContent=t('لا يوجد تغيير للحفظ.','No changes to save.');return;}
 if(!await lmDialog(t('تأكيد تعديل بداية دورة التسوية للموظف '+code+'؟','Confirm settlement cycle change for employee '+code+'?'),true))return;
 el.textContent=t('جارٍ الحفظ...','Saving...');
 try{
  const actor=portalAuth.currentUser.uid,base=e._firebasePath||`${PORTAL_EMPLOYEE_COLLECTION}/${code}`;
  if(!base.startsWith(PORTAL_EMPLOYEE_COLLECTION+'/'))throw Error('Invalid employee path');
  const auditRef=db.ref('hr_imports/leave-cycle-audit').push();
  const updates={};
  updates[base+'/hr_leave_settlement_cycle']=year===null?null:{startYear:year,approvedByUid:actor,approvedAt:firebase.database.ServerValue.TIMESTAMP,source:'FINANCE_LEGACY_RECONCILIATION'};
  updates['hr_imports/leave-cycle-audit/'+auditRef.key]={employeeCode:code,hireDate:lm3Hire(e),oldStartYear:prev,newStartYear:year,actorUid:actor,createdAt:firebase.database.ServerValue.TIMESTAMP,reason:'FINANCE_LEGACY_RECONCILIATION'};
  await lmAuditAttachIP(updates);await db.ref().update(updates);
  e.hr_leave_settlement_cycle=year===null?null:{startYear:year,approvedByUid:actor,source:'FINANCE_LEGACY_RECONCILIATION'};
  el.textContent=t('تم الحفظ وتوثيق العملية.','Saved and audited.');lm15OpenLegacy();lm3Apply();
 }catch(err){el.textContent=t('تعذر الحفظ: ','Save failed: ')+err.message;}
}




/* Phase 24: bilingual status switch, reversible employee archive, verified date controls. */
const LM23_REASONS={resignation:['استقالة','Resignation'],retirement:['بلوغ سن التقاعد','Retirement'],abandonment:['انقطاع عن العمل','Work abandonment'],dismissal:['فصل','Dismissal'],contract_expiry:['انتهاء العقد دون تجديد','Contract expired without renewal']};
function lm22Text(ar,en){return currentLang==='en'?en:ar;}
function lm22Lifecycle(e){const v=e?.hr_service_lifecycle;return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}
function lm23Now(){const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const x=Object.fromEntries(p.map(z=>[z.type,z.value]));return `${x.year}-${x.month}-${x.day}`;}
function lm23SixtyDate(e){const b=lm19Birth(e);return b?`${Number(b.slice(0,4))+60}${b.slice(4)}`:null;}
function lm23IsArchived(e){return lm22Lifecycle(e).status==='ended';}
function lm23AlertNeeded(e){const x=lm22Lifecycle(e),d=lm23SixtyDate(e);return Boolean(d&&d<=lm23Now()&&!lm23IsArchived(e)&&!x.retirementDecision);}
function lm24El(tag,cls,txt){const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;}
// Renewal printing entry point: only a saved renewal can be selected.
function lm24HasSavedRenewal(emp){
 const x=lm22Lifecycle(emp);
 return x.status==='active'&&x.renewal==='yes'&&/^\d{4}-\d{2}-\d{2}$/.test(x.renewalStart||'')&&/^\d{4}-\d{2}-\d{2}$/.test(x.renewalEnd||'')&&x.renewalEnd>=x.renewalStart;
}
async function lm24PrintNewContract(emp){
 // The existing lifecycle actions are admin-only. Do not expand permissions for printing.
 if(!portalIsAdmin()||String(activeEmployeeCode)!==String(getEmployeeCode(emp))||!fahdCurrentBinding()||!lm24HasSavedRenewal(emp))return false;
 // Template and employee-field mapping will be provided by HR. Never print an unofficial contract.
 await lmDialog(lm22Text('نموذج عقد العمل المعتمد لم يُرفق بعد. تم حفظ التجديد، وستتاح الطباعة بعد ربط النموذج.','The approved contract template is not linked yet. The renewal is saved; printing will be available after the template is linked.'));
 return false;
}
function lm22RenderLifecycle(emp){
 const root=document.getElementById('fahd1-native'),overview=document.getElementById('fahd-tab-overview');if(!root||!overview||String(activeEmployeeCode)!==String(getEmployeeCode(emp)))return;
 let panel=document.getElementById('lm22-service-panel');if(!panel){panel=lm24El('section','lm24-panel');panel.id='lm22-service-panel';}
 if(panel.parentElement!==overview)overview.append(panel);
 panel.replaceChildren();panel.dir=currentLang==='ar'?'rtl':'ltr';
 const x=lm22Lifecycle(emp),ended=lm23IsArchived(emp);
 const head=lm24El('div','lm24-head');const title=lm24El('div','lm24-title',lm22Text('الحالة الوظيفية','Employment status'));
 const toggle=lm24El('button','lm24-toggle '+(ended?'lm24-red':'lm24-green'));toggle.type='button';toggle.setAttribute('role','switch');toggle.setAttribute('aria-checked',String(!ended));
 toggle.append(lm24El('span','lm24-switch-dot'),lm24El('span','',ended?lm22Text('منتهي الخدمة','Service ended'):lm22Text('على رأس العمل','Active employee')));
 toggle.onclick=()=>ended?lm24Restore(emp):lm22EditLifecycle(String(getEmployeeCode(emp)));
 head.append(title,toggle);panel.append(head);
 const detail=lm24El('div','lm24-details');
 if(ended){detail.textContent=lm22Text('سبب الانتهاء: ','End reason: ')+(LM23_REASONS[x.reason]?.[currentLang==='ar'?0:1]||'—')+'  ·  '+lm22Text('تاريخ الانتهاء: ','End date: ')+(x.endDate||'—');}
 else if(x.renewal==='yes'){detail.textContent=lm22Text('تجديد العمل: ','Renewed: ')+(x.renewalStart||'—')+' — '+(x.renewalEnd||'—');}
 else detail.textContent=lm22Text('السجل نشط. الضغط على الزر يفتح إجراءات إنهاء الخدمة.','Record is active. Select the switch to start service-end procedure.');
 panel.append(detail);
 const statement=lm24El('button','lm24-secondary',lm22Text('طباعة بيان الحالة الوظيفية','Print employment status statement'));statement.type='button';statement.id='lm24-print-employee-status';statement.onclick=()=>lmPrintEmployeeStatus(emp);panel.append(statement);
 if(ended&&emp.hr_leave_end_service_snapshot){const ss=emp.hr_leave_end_service_snapshot,box=lm24El('div','lm24-details');box.style.cssText='white-space:pre-line;margin-top:12px;border:1px solid #64748b;padding:12px;border-radius:12px';box.textContent=lm22Text('تقرير إنهاء الخدمة (اختباري فقط)','Service-end report (TEST ONLY)')+'\n'+lm22Text('رصيد افتتاحي: ','Opening days: ')+(ss.opening2025_2026??'—')+' | '+lm22Text('مستحق 2027: ','2027 accrual: ')+(ss.earned2027??'—')+' | '+lm22Text('إجازات معتمدة: ','Approved leave: ')+(ss.approvedLeaveDays??'—')+'\n'+lm22Text('الرصيد عند الخروج: ','Balance at exit: ')+(ss.remainingDays??'—')+' | '+lm22Text('المقابل التقديري: ','Estimated amount: ')+(ss.estimatedAmount??'—')+' EGP\n'+lm22Text('لا يوجد صرف أو خصم تسوية 15 يومًا','No payout or 15-day settlement deduction');panel.append(box);}
 if(lm23AlertNeeded(emp)){
  const alert=lm24El('div','lm24-warning',lm22Text('تنبيه سن التقاعد: بلغ الموظف الستين في ','Retirement alert: Employee reached age 60 on ')+lm23SixtyDate(emp)+lm22Text('. يرجى اختيار إنهاء الخدمة أو تجديد العمل.','. Choose service end or renewal.'));
  const renew=lm24El('button','lm24-secondary',lm22Text('تسجيل تجديد بعد الستين','Record post-60 renewal'));renew.type='button';renew.onclick=()=>lm24Renew(emp);alert.append(renew);panel.append(alert);
 }
 if(!ended){const renew=lm24El('button','lm24-secondary',lm22Text('تجديد العقد / استمرار الخدمة','Renew contract / continue service'));renew.type='button';renew.onclick=()=>lm24Renew(emp);panel.append(renew);}
 if(portalIsAdmin()&&lm24HasSavedRenewal(emp)){
  const print=lm24El('button','lm24-secondary',lm22Text('طباعة العقد الجديد','Print renewed contract'));
  print.type='button';print.id='lm24-print-renewed-contract';print.onclick=()=>lm24PrintNewContract(emp);panel.append(print);
 }
}
function lm24Modal(title,build){
 const overlay=lm24El('div','lm24-overlay');const card=lm24El('section','lm24-dialog');card.dir=currentLang==='ar'?'rtl':'ltr';card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-label',title);
 card.append(lm24El('h3','lm24-dialog-title',title));overlay.append(card);document.body.append(overlay);
 const close=()=>overlay.remove();const esc=e=>{if(e.key==='Escape'){document.removeEventListener('keydown',esc,true);close();}};document.addEventListener('keydown',esc,true);
 const done=()=>{document.removeEventListener('keydown',esc,true);close();};build(card,done);return overlay;
}
function lm24Field(card,label,options,value){const wrap=lm24El('label','lm24-field');wrap.append(lm24El('span','',label));const sel=lm24El('select');for(const [v,t] of options){const op=lm24El('option','',t);op.value=v;sel.append(op);}sel.value=value||'';wrap.append(sel);card.append(wrap);return sel;}
function lm24Date(card,label,value){
 // Single calendar control shared with the Portal-wide branded date picker.
 // No native browser date picker, duplicate calendar buttons or manual date parts.
 const wrap=lm24El('div','lm24-field');wrap.append(lm24El('span','',label));
 const input=lm24El('input','lm25-calendar-value');input.type='text';input.readOnly=true;
 input.placeholder='YYYY-MM-DD';input.dir='ltr';input.setAttribute('aria-label',label);
 input.value=/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value:'';
 wrap.append(input);card.append(wrap);
 // The shared calendar's MutationObserver attaches one trigger to this input.
 return {get value(){return input.value;},focus(){const btn=input.closest('.lm-date-shell')?.querySelector('.lm-date-trigger');if(btn)btn.focus();}};
}
function lm24Actions(card,close,onSave,saveLabel){const actions=lm24El('div','lm24-actions');const cancel=lm24El('button','lm24-secondary',lm22Text('إلغاء','Cancel'));cancel.type='button';cancel.onclick=close;const save=lm24El('button','lm24-primary',saveLabel);save.type='button';save.onclick=()=>onSave(save);actions.append(cancel,save);card.append(actions);}
/* Pilot-only dated leave accounting. Opening value represents combined 2025+2026 remainder.
   Approved request IDs are the immutable keys; no duplicate debit on refresh/approval.
   No financial transfer, payroll, or employee balance writes. */
let lmPilotLeaves={};
function lmLeaveDays(r){const a=Date.parse(String(r.startDate||'')+'T00:00:00Z'),b=Date.parse(String(r.endDate||'')+'T00:00:00Z');return Number.isFinite(a)&&Number.isFinite(b)&&b>=a?Math.round((b-a)/86400000)+1:0;}
function lmLeaveUsed(code,cutoff){return Object.values(lmPilotLeaves[String(code)]||{}).reduce((sum,r)=>sum+(r&&r.status==='Approved'&&r.type!=='unpaid'&&(!cutoff||String(r.startDate||'')<=cutoff)?lmLeaveDays(r):0),0);}
function lmLeaveEndSnapshot(emp,endDate,reason){const opening=lm3Num(lmBField(emp,['رصيد الاجازات','رصيد الإجازات','annual leave balance']));const code=String(getEmployeeCode(emp));const hire=LM13.date(lm3Hire(emp));let earned2027=0,annual=null;
 if(endDate>='2027-01-01'&&hire){const a=LM13.annual(emp,hire,Number(endDate.slice(0,4)));if(a.verified&&a.days!==null){annual=a.days;const y=Number(endDate.slice(0,4));if(y===2027)earned2027=Math.round(a.days*Number(endDate.slice(5,7))/12*10000)/10000;}}
 const used=lmLeaveUsed(code,endDate),balance=opening===null?null:Math.round((opening+earned2027-used)*10000)/10000;const salary=lm3Salary(emp);return {simulationOnly:true,reason,endDate,opening2025_2026:opening,earned2027,annualRate:annual,approvedLeaveDays:used,remainingDays:balance,benchmark15DayDeductionApplied:false,estimatedDailyWage:salary===null?null:salary/30,estimatedAmount:salary===null||balance===null?null:Math.round(salary/30*balance*100)/100,calculation:'OPENING_2025_2026_PLUS_PRORATED_2027_MINUS_APPROVED',notes:'Test-only snapshot; no payout; preserve entire employee record and history.'};}
async function lm23Save(emp,next,action){
 if(!portalIsAdmin()||!portalAuth.currentUser)throw Error(lm22Text('ليس لديك صلاحية تعديل الحالة الوظيفية.','No permission to change employment status.'));
 const code=String(getEmployeeCode(emp)),base=emp._firebasePath;
 if(!base||base!==`${PORTAL_EMPLOYEE_COLLECTION}/${code}`)throw Error('EMPLOYEE_PATH_MISSING');
 const actor=portalAuth.currentUser.uid,old=lm22Lifecycle(emp),key=db.ref(base+'/hr_service_history').push().key;
 if(!key)throw Error('HISTORY_KEY_MISSING');
 const stamp=firebase.database.ServerValue.TIMESTAMP;
 const settlement=action==='END_SERVICE_ARCHIVE'?lmLeaveEndSnapshot(emp,next.endDate,next.reason):null;
 const nextRecord={...next,updatedAt:stamp,updatedBy:actor};
 // Both lifecycle state and its audit event live under the same employee record.
 // One atomic multi-path update; if security rules deny it, no local status is changed.
 const changes={hr_service_lifecycle:nextRecord,['hr_service_history/'+key]:{action,previous:old,next,actorUid:actor,createdAt:stamp,...(settlement?{leaveSettlementSnapshot:settlement}:{})}};if(settlement)changes['hr_leave_end_service_snapshot']=settlement;await db.ref(base).update(changes);if(settlement)emp.hr_leave_end_service_snapshot=settlement;
 emp.hr_service_lifecycle={...next,updatedBy:actor};
 lm22RenderLifecycle(emp);filterEmployees();updateDashboardStats();if(typeof renderRichDashboard==='function')renderRichDashboard();
 if(typeof lm3Apply==='function'&&document.getElementById('lm3-table-body'))lm3Apply();
}
async function lm24Restore(emp){
 if(!(await lmDialog(lm22Text('تأكيد استعادة الموظف إلى العاملين؟ سيتم الاحتفاظ بتاريخ انتهاء الخدمة السابق.','Restore employee to active staff? Previous service-end history will remain.'),true)))return;
 try{const x=lm22Lifecycle(emp);await lm23Save(emp,{...x,status:'active',previousEnd:{reason:x.reason,endDate:x.endDate},restoredAt:lm23Now()},'RESTORE_EMPLOYEE');await lmDialog(lm22Text('تمت الاستعادة بنجاح.','Employee restored.'));}
 catch(e){await lmDialog(lm22Text('تعذر الاستعادة: ','Restore failed: ')+(e.message||e));}
}
function lm22EditLifecycle(code){
 const emp=allEmployees.find(e=>String(getEmployeeCode(e))===code);if(!emp)return;
 const x=lm22Lifecycle(emp);
 lm24Modal(lm22Text('إنهاء خدمة الموظف','End employee service'),(card,close)=>{
 const reason=lm24Field(card,lm22Text('سبب انتهاء الخدمة','Reason for ending service'),[['',lm22Text('اختر السبب','Select reason')],...Object.entries(LM23_REASONS).map(([k,v])=>[k,v[currentLang==='ar'?0:1]])],x.reason);
 const end=lm24Date(card,lm22Text('تاريخ انتهاء الخدمة الفعلي','Actual service-end date'),x.endDate|| (lm23AlertNeeded(emp)?lm23SixtyDate(emp):lm23Now()));
 const note=lm24El('p','lm24-note',lm22Text('لن يتم حذف بيانات الموظف أو تصفير رصيده. سيتم نقله إلى أرشيف المنتهية خدمتهم بعد التأكيد.','The employee record and leave balance will be preserved. Confirmation moves the employee to the ended-service archive.'));card.append(note);
 lm24Actions(card,close,async save=>{
 if(!reason.value){await lmDialog(lm22Text('اختر سبب انتهاء الخدمة.','Select an end-of-service reason.'));return;}
 if(!end.value||end.value>lm23Now()){await lmDialog(lm22Text('اختر تاريخ انتهاء خدمة صحيحًا، لا يتجاوز اليوم.','Choose a valid end date no later than today.'));return;}
 if(!(await lmDialog(lm22Text('تأكيد إنهاء الخدمة ونقل الموظف للأرشيف؟','Confirm end of service and archive this employee?'),true)))return;
 save.disabled=true;try{await lm23Save(emp,{...x,status:'ended',reason:reason.value,endDate:end.value,renewal:'no',retirementDecision:reason.value==='retirement'?'end':x.retirementDecision||'',decisionDate:lm23Now()},'END_SERVICE_ARCHIVE');close();await lmDialog(lm22Text('تم إنهاء الخدمة ونقل الموظف إلى الأرشيف.','Service ended and employee archived.'));}
 catch(e){save.disabled=false;await lmDialog(lm22Text('تعذر الحفظ: ','Save failed: ')+(e.message||e));}
 },lm22Text('تأكيد إنهاء الخدمة','Confirm service end'));
 });
}
function lm24Renew(emp){
 const x=lm22Lifecycle(emp);
 lm24Modal(lm22Text('تجديد العقد / استمرار العمل','Contract renewal / continued service'),(card,close)=>{
 const start=lm24Date(card,lm22Text('بداية التجديد','Renewal start date'),x.renewalStart||lm23Now());
 const end=lm24Date(card,lm22Text('نهاية التجديد','Renewal end date'),x.renewalEnd||'');
 card.append(lm24El('p','lm24-note',lm22Text('التجديد قبل الستين لا يعيد بدء دورة الثلاث سنوات. بعد الستين تستمر التسوية السنوية.','Renewal before age 60 preserves the three-year cycle; after 60, annual settlement continues.')));
 lm24Actions(card,close,async save=>{
 if(!start.value||!end.value||end.value<start.value){await lmDialog(lm22Text('أدخل تاريخي بداية ونهاية تجديد صحيحين.','Enter valid renewal start and end dates.'));return;}
 if(!(await lmDialog(lm22Text('تأكيد تسجيل التجديد مع الاحتفاظ بسجل الخدمة؟','Confirm renewal while preserving service history?'),true)))return;
 save.disabled=true;try{await lm23Save(emp,{...x,status:'active',renewal:'yes',renewalStart:start.value,renewalEnd:end.value,retirementDecision:lm23SixtyDate(emp)&&lm23SixtyDate(emp)<=lm23Now()?'renew':x.retirementDecision||'',decisionDate:lm23Now()},'RENEW_SERVICE');}
 catch(e){save.disabled=false;await lmDialog(lm22Text('تعذر الحفظ: ','Save failed: ')+(e.message||e));return;}
 close();if(String(activeEmployeeCode)===String(getEmployeeCode(emp))&&fahdCurrentBinding()&&lm24HasSavedRenewal(emp)){
  if(await lmDialog(lm22Text('تم حفظ التجديد بنجاح. هل ترغب في طباعة العقد الجديد؟','Renewal saved successfully. Print the new contract?'),true))await lm24PrintNewContract(emp);
 }else await lmDialog(lm22Text('تم حفظ التجديد بنجاح.','Renewal saved successfully.'));
 },lm22Text('حفظ التجديد','Save renewal'));
 });
}


// Phase 29: UI-only additions. No Firebase writes, ESS modifications, or changes to approval rules.
const lm29ServiceGroups=[
 {ar:'الخدمات الإدارية والمالية',en:'Administrative & financial services',items:[
  ['salary-letter','مفردات المرتب','Salary statement','طلب مفردات مرتب من ملف الموظف.','Request a salary statement.'],
  ['advance','سلفة مالية','Financial advance','طلب سلفة مالية ومتابعة إجراءاتها.','Request a financial advance.'],
  ['documents','طلب أصول أوراق من ملفي','Request original documents from my file','طلب استلام أصول أوراق من الملف الوظيفي.','Request original personnel-file documents.'],
  ['support','طلب دعم فني','Technical support request','طلب دعم فني للتطبيق أو الأجهزة.','Request IT support for apps or devices.']
 ]}
];
function lmPhase2Standalone(page){
 const el=document.getElementById('hr-'+page+'-view');if(!el)return;
 const items={
 clinic:['العيادة','Clinic','تاب مستقل مخصص لإدارة العيادة. لم يتم تفعيل قراءة أو كتابة بيانات طبية أو صلاحياتها بعد.','Dedicated clinic module. Medical data access and permissions are not enabled yet.'],
 complaints:['الشكاوى والمقترحات','Complaints & Suggestions','تاب مستقل للشكاوى والمقترحات. لحماية السرية، لن يتم عرض بيانات الشكاوى قبل اعتماد صلاحيات الوصول الخاصة بها.','Dedicated complaints module. Records will not be exposed until confidentiality permissions are reviewed.'],
 chat:['الشات','Chat','تاب مستقل للمحادثات. إرسال الرسائل وتخزينها لم يتم تفعيله بعد.','Dedicated chat module. Sending and storing messages is not enabled yet.']
 };
 const item=items[page];if(!item)return;
 el.innerHTML=`<div class="mb-5"><h1 class="text-2xl font-bold text-sky-200">${hrText(item[0],item[1])}</h1></div><div class="glass-card rounded-2xl p-6 border border-sky-500/20"><p class="text-slate-200">${hrText(item[2],item[3])}</p><p class="text-sm text-amber-200 mt-4">${hrText('الواجهة جاهزة للتوسع — لا توجد عمليات على Firebase من هذه الصفحة.','UI ready for future work — this page performs no Firebase operations.')}</p></div>`;
}
const LM_PORTAL_PERMISSION_MODULES=Object.freeze([['payroll-cycle','دورة إعداد واعتماد المرتبات','Payroll cycle approval'],['forms-library','مكتبة النماذج','Forms library'],['milk-bonus','حافز اللبن','Milk incentive'],["dashboard","لوحة التحكم","Dashboard"],["notifications","الإشعارات","Notifications"],["appraisal","تقييم الأداء","Appraisal"],["bradford","برادفورد","Bradford"],["service-center","مركز خدمات الموظفين","Service center"],["recruitment","التوظيف","Recruitment"],["complaints","الشكاوى","Complaints"],["chat","التواصل","Chat"],["disciplinary","الجزاءات","Disciplinary"],['employees','الملفات الوظيفية','Employees'],['attendance','الحضور والانصراف','Attendance'],['payroll','المرتبات','Payroll'],['leave','الإجازات','Leave'],['permissions','الأذون','Permissions'],['missions','المأموريات','Missions'],['security','بوابة الأمن','Security gate'],['visitors','الزائرين','Visitors'],['security_reports','تقارير الأمن','Security reports'],['clinic','العيادة','Clinic'],['reports','التقارير','Reports'],['decisions','القرارات','Decisions']]);
const LM_PORTAL_PERMISSION_ACTIONS=Object.freeze([['view','عرض','View'],['create','إضافة','Create'],['edit','تعديل','Edit'],['delete','حذف','Delete'],['approve','اعتماد','Approve'],['submit','إرسال للمراجعة','Submit'],['finance_approve','اعتماد الحسابات','Finance approval'],['final_approve','الاعتماد النهائي','Final approval']]);
function lmPortalEligibleAction(module,action){return !['submit','finance_approve','final_approve'].includes(action)||['payroll-cycle','milk-bonus'].includes(module);}
function lmPortalPermissionMatrix(){
 return '<div class="overflow-x-auto mt-4"><table class="w-full text-sm"><thead><tr><th>'+hrText('الوظيفة','Module')+'</th>'+LM_PORTAL_PERMISSION_ACTIONS.map(a=>'<th class="p-2">'+hrText(a[1],a[2])+'</th>').join('')+'</tr></thead><tbody>'+LM_PORTAL_PERMISSION_MODULES.map(m=>'<tr class="border-b border-slate-700"><td class="p-2">'+hrText(m[1],m[2])+'</td>'+LM_PORTAL_PERMISSION_ACTIONS.map(a=>'<td class="text-center p-2"><input type="checkbox" data-portal-module="'+m[0]+'" data-portal-action="'+a[0]+'" aria-label="'+hrText(m[1],m[2])+' '+hrText(a[1],a[2])+'" disabled></td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="text-xs text-amber-300 mt-2">'+hrText('اختر الموظف وحدد صلاحياته — التنفيذ الفعلي مرتبط بقواعد كل وظيفة','Select an employee and configure permissions — enforcement depends on module rules')+'</p>';
}
function lmPortalSetPermissionMatrix(mode){
 if(!portalIsAdmin())return;
 const boxes=[...document.querySelectorAll('#hr-accounts-view input[data-portal-module]')];
 for(const box of boxes){if(box.disabled)continue;box.checked=mode==='all'||(mode==='view'&&box.dataset.portalAction==='view');}
}
function lmPortalSelectedPermissions(){
 const permissions={};
 document.querySelectorAll('#hr-accounts-view input[data-portal-module]:checked:not(:disabled)').forEach(el=>{
 const m=el.dataset.portalModule,a=el.dataset.portalAction;
 if(!LM_PORTAL_PERMISSION_MODULES.some(x=>x[0]===m)||!LM_PORTAL_PERMISSION_ACTIONS.some(x=>x[0]===a))return;
 (permissions[m]||(permissions[m]={}))[a]=true;
 if(a!=='view')permissions[m].view=true;
 });
 if(permissions['milk-bonus']?.view||permissions['payroll-cycle']?.view)(permissions.payroll||(permissions.payroll={})).view=true;
 return permissions;
}
function lmPortalEmployeeOptions(){
 return allEmployees.map(e=>({code:String(getEmployeeCode(e)||''),name:String(getEmployeeName(e)||'')})).filter(e=>/^\d+$/.test(e.code)&&e.code!==PORTAL_ADMIN_CODE).sort((a,b)=>Number(a.code)-Number(b.code)).map(e=>'<option value="'+escapeHtml(e.code)+'">'+escapeHtml(e.code+' — '+e.name)+'</option>').join('');
}
let lmPortalAccountSelectionVersion=0;
async function lmPortalEmployeeSelected(){
 const version=++lmPortalAccountSelectionVersion;++lmScopeVersion;for(const id of ['lm-scope-mode','lm-scope-save']){const node=document.getElementById(id);if(node)node.disabled=true;}
 const code=document.getElementById('lm-portal-invite-code')?.value;
 const host=document.getElementById('lm-portal-account-status');
 const boxes=[...document.querySelectorAll('#hr-accounts-view input[data-portal-module]')];
 boxes.forEach(el=>{el.disabled=true;el.checked=false;});
 const convert=document.getElementById('lm-director-convert');if(convert)convert.hidden=true;const selector=document.getElementById('lm-portal-account-role');if(selector)selector.disabled=true;
 if(!host)return;
 host.textContent='';host.dataset.ready='0';
 if(!code||!portalIsAdmin())return;
 try{
 const [access,invite]=await Promise.all([db.ref('portal_access').once('value'),db.ref('portal_activation/'+code).once('value')]);
 if(version!==lmPortalAccountSelectionVersion||!host.isConnected)return;
 const matches=Object.entries(access.val()||{}).filter(([uid,v])=>String(v.code)===code);
 if(matches.length>1)throw Error('Duplicate account mapping');
 const account=matches[0]?.[1],pending=invite.val();
 const independent=account?.role===LM_DIRECTOR_ROLE||pending?.role===LM_DIRECTOR_ROLE;
 const permissions=account?.permissions||pending?.permissions||{};const roleSelect=document.getElementById('lm-portal-account-role');if(roleSelect){roleSelect.value=account?.role||pending?.role||'staff';roleSelect.disabled=account?.role==='security';}
 boxes.forEach(el=>{el.disabled=!lmPortalEligibleAction(el.dataset.portalModule,el.dataset.portalAction);el.checked=!el.disabled&&permissions[el.dataset.portalModule]?.[el.dataset.portalAction]===true;});
 host.dataset.ready='1';host.dataset.director=independent?'1':'0';host.dataset.role=account?.role||pending?.role||'staff';lmPortalScopeLoad();
 for(const el of boxes)el.onchange=()=>{if(el.disabled)return;const peers=boxes.filter(x=>x.dataset.portalModule===el.dataset.portalModule&&!x.disabled);if(el.dataset.portalAction==='view'&&!el.checked){peers.filter(x=>x!==el).forEach(x=>x.checked=false);if(el.dataset.portalModule==='payroll')boxes.filter(x=>['milk-bonus','payroll-cycle'].includes(x.dataset.portalModule)).forEach(x=>x.checked=false);}if(el.dataset.portalAction!=='view'&&el.checked)peers.filter(x=>x.dataset.portalAction==='view').forEach(x=>x.checked=true);if(['milk-bonus','payroll-cycle'].includes(el.dataset.portalModule)&&el.checked)boxes.filter(x=>x.dataset.portalModule==='payroll'&&x.dataset.portalAction==='view').forEach(x=>x.checked=true);};
 host.textContent=(account?hrText('حالة الحساب: ','Account status: ')+account.status:hrText('حالة التفعيل: ','Activation status: ')+(pending?.status||hrText('لم يصدر','Not issued')))+(independent?' — '+hrText('دور المدير التجاري والفني — الصلاحيات من حسابك','Director role — permissions controlled by administrator'):'');
 const convert=document.getElementById('lm-director-convert');if(convert)convert.hidden=true;

 }catch(e){if(version===lmPortalAccountSelectionVersion)host.textContent=hrText('تعذر تحميل الحساب: ','Unable to load account: ')+e.message;}
}
async function lmPortalManageAccount(action,button){
 if(!portalIsAdmin()||button.disabled||!['permissions','stop','activate','cancel'].includes(action))return;
 const code=String(document.getElementById('lm-portal-invite-code')?.value||'');
 if(!/^\d+$/.test(code)||code===PORTAL_ADMIN_CODE)return;
 if(action==='permissions'&&document.getElementById('lm-portal-account-status')?.dataset.ready!=='1')return lmDialog(hrText('انتظر تحميل الصلاحيات','Wait for permissions to load'));
 const permissions=lmPortalSelectedPermissions();

 button.disabled=true;
 try{
 if(!await lmDialog(hrText('تأكيد الإجراء للموظف ','Confirm action for employee ')+code,true))return;
 const [access,invite]=await Promise.all([db.ref('portal_access').once('value'),db.ref('portal_activation/'+code).once('value')]);
 const matches=Object.entries(access.val()||{}).filter(([uid,v])=>String(v.code)===code);
 if(matches.length>1)throw Error('Duplicate account mapping');
 const entry=matches[0],old=invite.val(),actorUid=portalAuth.currentUser.uid,stamp=firebase.database.ServerValue.TIMESTAMP,key=db.ref('portal_access_audit').push().key,updates={};
 if(action==='cancel'){
 if(entry||old?.status!=='Pending')throw Error('No pending invitation');
 updates['portal_activation/'+code+'/status']='Cancelled';
 updates['portal_activation/'+code+'/tokenHash']='';
 }else{
 if(action==='permissions'&&!entry&&old?.status==='Pending'){
 updates['portal_activation/'+code+'/permissions']=permissions;updates['portal_activation/'+code+'/role']=document.getElementById('lm-portal-account-role')?.value||old.role||'staff';
 updates['portal_activation/'+code+'/updatedAt']=stamp;
 updates['portal_activation/'+code+'/actorUid']=actorUid;
 updates['portal_activation/'+code+'/auditId']=key;
 }else{
 if(!entry||entry[0]===PORTAL_ADMIN_UID)throw Error('No eligible account');
 const path='portal_access/'+entry[0];
 if(action==='permissions'){updates[path+'/permissions']=permissions;const roleChoice=document.getElementById('lm-portal-account-role')?.value;if(entry[1].role!=='security'&&['staff',LM_DIRECTOR_ROLE].includes(roleChoice))updates[path+'/role']=roleChoice;}
 else updates[path+'/status']=action==='stop'?'Stopped':'Active';
 }
 }
 updates['portal_access_audit/'+key]={code,action:action.toUpperCase(),actorUid,createdAt:stamp};
 await db.ref().update(updates);
 if(action==='permissions')await lmPortalPublishDirectory().catch(e=>console.warn('Portal directory sync failed',e));
 await lmPortalEmployeeSelected();
 await lmDialog(hrText('تم حفظ الإجراء','Action saved'));
 }catch(e){await lmDialog(hrText('تعذر تنفيذ الإجراء: ','Action failed: ')+e.message);}
 finally{button.disabled=false;}
}
async function lmPortalIssueInvite(button){
 if(!portalIsAdmin()||button.disabled)return;
 const code=String(document.getElementById('lm-portal-invite-code')?.value||'').trim();
 if(!/^\d+$/.test(code)||code===PORTAL_ADMIN_CODE)return lmDialog(hrText('اختر الموظف','Select employee'));
 const role=document.getElementById('lm-portal-account-role')?.value||'staff';if(!['staff',LM_DIRECTOR_ROLE].includes(role))return;
 if(document.getElementById('lm-portal-account-status')?.dataset.ready!=='1')return lmDialog(hrText('انتظر تحميل الصلاحيات','Wait for permissions to load'));
 const permissions=lmPortalSelectedPermissions();
 
 if(!Object.values(permissions).some(p=>p.view))return lmDialog(hrText('حدد صلاحية عرض واحدة على الأقل','Select at least one view permission'));
 button.disabled=true;
 try{
 if(!await lmDialog((role===LM_DIRECTOR_ROLE?hrText('إصدار كود تفعيل للمدير التجاري والفني ','Issue activation for the Commercial & Technical Director '):hrText('إصدار كود تفعيل لحساب تشغيل الموظف ','Issue staff activation for '))+code,true))return;
 const [emp,access,old]=await Promise.all([db.ref('employees_v2/'+code).once('value'),db.ref('portal_access').once('value'),db.ref('portal_activation/'+code).once('value')]);
 if(!emp.exists()||Object.values(access.val()||{}).some(v=>String(v.code)===code))throw Error(hrText('الحساب غير مؤهل للإصدار','Account not eligible'));
 if(old.val()?.status==='Pending'&&Date.now()-Number(old.val().updatedAt)<86400000)throw Error(hrText('يوجد كود تفعيل صالح بالفعل','An active invitation already exists'));
 const secret=lmEssCompactToken(),tokenHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))),b=>b.toString(16).padStart(2,'0')).join('');
 const actorUid=portalAuth.currentUser.uid,updatedAt=firebase.database.ServerValue.TIMESTAMP,auditId=db.ref('portal_access_audit').push().key;
 await db.ref().update({['portal_activation/'+code]:{status:'Pending',tokenHash,role,permissions,actorUid,updatedAt,auditId},['portal_access_audit/'+auditId]:{code,action:'ISSUE',actorUid,createdAt:updatedAt}});
 await lmDialog(hrText('كود التفعيل (يظهر مرة واحدة): ','Activation code (shown once): ')+secret.toUpperCase());
 await lmPortalEmployeeSelected();
 }catch(e){await lmDialog(hrText('تعذر الإصدار: ','Issue failed: ')+e.message);}
 finally{button.disabled=false;}
}
// Scope configuration is staged separately until scoped database readers are deployed.
async function lmPortalConvertDirector(){return lmDialog(hrText('تحديد الصلاحيات يتم من المصفوفة، ولا يتم تحويل الحساب برقم الموظف','Use permission matrix rather than employee-code role conversion'));}
function lmPortalScopePanel(){
 return '<details class="glass-card rounded-2xl p-5 mt-4"><summary class="cursor-pointer text-lg font-bold text-sky-200">'+hrText('نطاق البيانات','Data scope')+'</summary><p class="text-sm text-amber-300 mt-3">'+hrText('حدد نطاق بيانات الموظفين والتابات التشغيلية؛ المرتبات الشاملة تحتاج صلاحية المرتبات صراحةً','Controls employee and operational data; company payroll requires explicit payroll access')+'</p><div class="flex flex-wrap gap-3 mt-3"><span class="text-sm text-slate-300">'+hrText('اختر الموظف من القائمة أعلى مصفوفة الصلاحيات','Select the employee above the permission matrix')+'</span><select id="lm-scope-mode" onchange="lmPortalScopeChoices()" class="bg-slate-900 rounded-xl p-3" disabled><option value="own_department">'+hrText('إدارته الحالية','Own department')+'</option><option value="all">'+hrText('جميع الإدارات','All departments')+'</option><option value="departments">'+hrText('إدارات محددة','Selected departments')+'</option><option value="employees">'+hrText('موظفون محددون','Selected employees')+'</option></select><button id="lm-scope-save" class="portal-ghost-btn" disabled onclick="lmPortalScopeSave(this)">'+hrText('حفظ نطاق البيانات','Save data scope')+'</button></div><div id="lm-scope-choices" class="mt-3"></div><p id="lm-scope-status" class="text-sm mt-3" aria-live="polite"></p></details>';
}
function lmPortalScopeChoices(selected=[]){
 const host=document.getElementById('lm-scope-choices'),mode=document.getElementById('lm-scope-mode')?.value;
 if(!host)return;host.replaceChildren();
 if(!['departments','employees'].includes(mode))return;
 const items=mode==='departments'?[...new Set(allEmployees.map(e=>String(getField(e,'الإدارة ','الإدارة')||'').trim()).filter(Boolean))].sort().map(v=>[v,v]):allEmployees.map(e=>[String(getEmployeeCode(e)||''),String(getEmployeeName(e)||'')]).filter(e=>/^\d+$/.test(e[0])).sort((a,b)=>Number(a[0])-Number(b[0])).map(e=>[e[0],e[0]+' — '+e[1]]);
 const select=document.createElement('select');select.id='lm-scope-targets';select.multiple=true;select.size=Math.min(8,Math.max(3,items.length));select.className='bg-slate-900 rounded-xl p-3 border border-slate-600 w-full';
 for(const [value,label] of items){const opt=new Option(label,value);opt.selected=selected.includes(value);select.add(opt);}
 const hint=document.createElement('p');hint.className='text-xs text-slate-400 mb-2';hint.textContent=hrText('استخدم Ctrl لاختيار أكثر من عنصر','Hold Ctrl to select multiple items');host.append(hint,select);
}
let lmScopeVersion=0;
async function lmPortalScopeLoad(){
 const version=++lmScopeVersion,code=document.getElementById('lm-portal-invite-code')?.value,mode=document.getElementById('lm-scope-mode'),save=document.getElementById('lm-scope-save'),status=document.getElementById('lm-scope-status');
 if(!mode||!save||!status)return;
 mode.disabled=save.disabled=true;status.textContent='';mode.value='own_department';lmPortalScopeChoices();
 if(!portalIsAdmin()||!/^\d+$/.test(code||''))return;
 try{
 const snap=await db.ref('portal_scope_drafts/'+code).once('value');
 if(version!==lmScopeVersion||!mode.isConnected)return;
 const v=snap.val();
 
 if(['all','own_department','departments','employees'].includes(v?.mode))mode.value=v.mode;else if(document.getElementById('lm-portal-account-role')?.value===LM_DIRECTOR_ROLE)mode.value='all';lmPortalScopeChoices(Array.isArray(v?.targets)?v.targets:[]);
 mode.disabled=save.disabled=false;
 if(v?.permissions)status.dataset.savedActions=String(Object.values(v.permissions).reduce((n,p)=>n+Object.values(p).filter(x=>x===true).length,0));else delete status.dataset.savedActions;
 status.textContent=v?hrText('نطاق محفوظ ومطبق','Saved and enforced')+(status.dataset.savedActions?' | '+hrText('الإجراءات المحفوظة: ','Saved actions: ')+status.dataset.savedActions:''):hrText('لم يتم حفظ نطاق بعد','No scope saved yet');
 }catch(e){if(version===lmScopeVersion)status.textContent=hrText('تعذر تحميل النطاق: ','Scope load failed: ')+e.message;}
}
async function lmPortalScopeSave(button){
 const code=document.getElementById('lm-portal-invite-code')?.value,mode=document.getElementById('lm-scope-mode')?.value;
 if(document.getElementById('lm-portal-account-status')?.dataset.ready!=='1')return lmDialog(hrText('انتظر تحميل الصلاحيات','Wait for permissions to load'));
 if(!portalIsAdmin()||button.disabled||!/^\d+$/.test(code||'')||!['all','own_department','departments','employees'].includes(mode))return;
 button.disabled=true;
 try{
 const targets=Array.from(document.getElementById('lm-scope-targets')?.selectedOptions||[],o=>o.value);
 if(['departments','employees'].includes(mode)&&!targets.length){button.disabled=false;return lmDialog(hrText('حدد عنصرًا واحدًا على الأقل','Select at least one item'));}
 if(targets.some(x=>/[.#$\[\]\/]/.test(x)))throw Error(hrText('اسم نطاق يحتوي حروفاً غير مدعومة؛ راجع اسم الإدارة','Invalid department key'));
 await db.ref('portal_scope_drafts/'+code).set({mode,targets,targetMap:Object.fromEntries(targets.map(x=>[x,true])),updatedBy:portalAuth.currentUser.uid,updatedAt:firebase.database.ServerValue.TIMESTAMP});
 await lmPortalPublishDirectory().catch(e=>console.warn('Portal directory sync failed',e));await lmPortalScopeLoad();
 }catch(e){await lmDialog(hrText('تعذر حفظ النطاق: ','Scope save failed: ')+e.message);if(button.isConnected)button.disabled=false;}
}
function lmAccountsPage(){
 const el=document.getElementById('hr-accounts-view');if(!el||!portalIsAdmin())return;
 el.innerHTML=`<h1 class="text-2xl font-bold text-sky-200 mb-5">${hrText('إدارة الحسابات والصلاحيات','Accounts & Access Management')}</h1><details class="glass-card rounded-2xl p-5"><summary class="cursor-pointer text-lg font-bold text-sky-200">${hrText('حسابات البورتال والصلاحيات','Portal accounts & permissions')}</summary><div class="flex flex-wrap items-center gap-3 mt-4"><select id="lm-portal-invite-code" onchange="lmPortalEmployeeSelected()" class="bg-slate-900 rounded-xl p-3 border border-slate-600"><option value="">${hrText('اختر الموظف','Select employee')}</option>${lmPortalEmployeeOptions()}</select><button class="portal-action-btn px-4 py-3 rounded-xl" onclick="lmPortalIssueInvite(this)">${hrText('إصدار كود تفعيل','Issue activation code')}</button></div><p class="text-xs text-amber-300 mt-3">${hrText('مرحلة تأسيسية: يلزم استكمال قواعد التفعيل قبل الاستخدام','Foundation: activation rules must be completed before use')}</p><div class="flex flex-wrap gap-2 mt-3"><button class="portal-ghost-btn" onclick="lmPortalSetPermissionMatrix('all')">${hrText('تحديد الكل','Select all')}</button><button class="portal-ghost-btn" onclick="lmPortalSetPermissionMatrix('view')">${hrText('عرض فقط للجميع','All view only')}</button><button class="portal-ghost-btn" onclick="lmPortalSetPermissionMatrix('none')">${hrText('إلغاء التحديد','Clear selection')}</button></div>${'<label class="block my-3">'+hrText('نوع الواجهة (لا يمنح صلاحيات)','Workspace type (does not grant permissions)')+'<select id="lm-portal-account-role" class="hr-feature-input block" disabled><option value="staff">'+hrText('حساب تشغيل','Staff workspace')+'</option><option value="commercial_technical_director">'+hrText('المدير التجاري والفني','Commercial & Technical Director')+'</option><option value="security" disabled>'+hrText('الأمن','Security')+'</option></select></label>'}${lmPortalPermissionMatrix()}${lmPortalScopePanel()}<p id="lm-portal-account-status" class="text-sm text-sky-200 mt-3" aria-live="polite"></p><button id="lm-director-convert" type="button" hidden class="portal-action-btn mt-2" onclick="lmPortalConvertDirector(this)">${hrText('تحويل إلى دور المدير التجاري والفني','Convert to Commercial & Technical Director')}</button><div class="flex flex-wrap gap-2 mt-3">${[['permissions','حفظ الصلاحيات','Save permissions'],['stop','إيقاف الحساب','Stop account'],['activate','إعادة التنشيط','Reactivate'],['cancel','إلغاء كود التفعيل','Cancel invitation']].map(a=>'<button class="portal-ghost-btn" onclick="lmPortalManageAccount(\''+a[0]+'\',this)">'+hrText(a[1],a[2])+'</button>').join('')}</div></details><details class="glass-card rounded-2xl p-5 mt-4" ontoggle="if(this.open)lmEssAccountsOpen()"><summary class="cursor-pointer text-lg font-bold text-sky-200">${hrText('إدارة حسابات ESS','ESS Account Management')}</summary><div class="mt-4"><button class="portal-ghost-btn mb-3" onclick="lmEssAccountsOpen()">${hrText('تحديث','Refresh')}</button><div id="lm-ess-account-panel"></div></div></details><div class="glass-card rounded-2xl p-5 mt-4"><h2 class="font-bold text-sky-200">${hrText('سجل الرقابة الإدارية','Administrative audit')}</h2><button class="portal-ghost-btn mt-3" onclick="showHRPage('reports');lmAuditOpen()">${hrText('فتح سجل الرقابة المركزي','Open central audit register')}</button></div>`;
}
function lm29ServiceCenter(){
 const el=document.getElementById('hr-service-center-view');if(!el)return;
 const ar=currentLang==='ar';
 el.innerHTML=`<div class="mb-5"><h1 class="text-2xl font-bold text-sky-200">${hrText('مركز خدمات الموظفين','Employee Service Center')}</h1><p class="text-sm text-slate-400 mt-2">${hrText('الخدمات التي لا تملك تابًا مستقلًا فقط. افتح القسم للاطلاع على خدماته داخل نفس الصفحة.','Only services without their own module. Expand a section to view its services on this page.')}</p></div><div class="space-y-4">${lm29ServiceGroups.map((group,gi)=>`<details class="glass-card rounded-2xl border border-sky-500/20 overflow-hidden" ${gi===0?'open':''}><summary class="cursor-pointer p-5 text-lg font-bold text-sky-200 select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400">${escapeHtml(ar?group.ar:group.en)} <span class="text-xs font-normal text-slate-400">(${group.items.length})</span></summary><div class="px-5 pb-5 grid grid-cols-1 md:grid-cols-2 gap-3">${group.items.map(([id,titleAr,titleEn,descAr,descEn])=>`<section class="rounded-xl border border-slate-600/50 bg-slate-900/30 p-4" data-service="${id}"><h3 class="font-semibold text-sky-100 mb-2">${escapeHtml(ar?titleAr:titleEn)}</h3><p class="text-sm text-slate-300">${escapeHtml(ar?descAr:descEn)}</p><p class="text-xs text-amber-200 mt-3">${hrText('الوظيفة قيد البناء — لا توجد إجراءات مفعّلة بعد','Under development — no actions enabled yet')}</p></section>`).join('')}</div></details>`).join('')}</div><div class="glass-card rounded-2xl p-5 mt-5 text-sm text-amber-200">${hrText('التفويضات واستثناء الموظف 2 معتمدة كمواصفات فقط؛ لم تُفعّل في قاعدة البيانات.','Delegation and employee 2 exception are design-approved only; no database rules changed.')}</div>`;
}

// ESS account inventory: read-only until activation rules are reviewed.
async function lmSyncChatPilot(){
 if(!portalIsAdmin())throw Error('Unauthorized');
 const [es,as,cs,rs,ds]=await Promise.all(['employees_v2','ess_accounts','lacto_connect/conversations','lacto_connect/direct_requests','lacto_connect/directory'].map(p=>db.ref(p).once('value')));
 const employees=es.val()||{},accounts=as.val()||{},existing=cs.val()||{},directory={},active={},updates={};
 const field=(e,...keys)=>{const m=Object.fromEntries(Object.entries(e||{}).map(([k,v])=>[k.trim().toLowerCase(),v]));return String(keys.map(k=>m[k.toLowerCase()]).find(v=>v!=null&&v!=='')||'');};
 for(const [code,a] of Object.entries(accounts)){const e=employees[code];if(!e||a.status!=='Active'||!a.authUid)continue;directory[code]={uid:a.authUid,name:field(e,'اسم الموظف','name'),nameEn:field(e,'emp_name _en'),department:field(e,'الإدارة','department')};active[a.authUid]=code;}
 updates['lacto_connect/directory']=directory;updates['lacto_connect/active_codes']=active;
 const oldDirectory=ds.val()||{};const adminUid=portalAuth.currentUser.uid;const oldAdmin=Object.entries(oldDirectory).find(([code,e])=>e.uid===adminUid);if(oldAdmin&&!directory[oldAdmin[0]])directory[oldAdmin[0]]=oldAdmin[1];
 const ids=Object.keys(active).filter(u=>['2','128','120'].includes(active[u]));
 const encode=u=>Array.from(u).map(c=>c.codePointAt(0).toString(16).padStart(6,'0')).join('');
 for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){const [a,b]=[ids[i],ids[j]].sort(),id='direct_'+[a,b].map(encode).join('_');if(!existing[id])updates['lacto_connect/conversations/'+id]={type:'direct',members:{[a]:true,[b]:true}};updates['lacto_connect/inbox/'+a+'/'+id]=true;updates['lacto_connect/inbox/'+b+'/'+id]=true;}
 for(const [sender,requests] of Object.entries(rs.val()||{})){if(!active[sender]&&sender!==adminUid)continue;for(const [id,req] of Object.entries(requests||{})){const target=directory[req.targetCode]?.uid;if(!target||target===sender||(!active[target]&&target!==adminUid))continue;const expected='direct_'+[sender,target].sort().map(encode).join('_');if(id!==expected)continue;const old=existing[id];if(old&&(old.type!=='direct'||Object.keys(old.members||{}).length!==2||old.members[sender]!==true||old.members[target]!==true))continue;if(!old)updates['lacto_connect/conversations/'+id]={type:'direct',members:{[sender]:true,[target]:true}};updates['lacto_connect/inbox/'+sender+'/'+id]=true;updates['lacto_connect/inbox/'+target+'/'+id]=true;updates['lacto_connect/direct_requests/'+sender+'/'+id]=null;}}
 await db.ref().update(updates);return ids.length;
}
async function lmEssAccountsOpen(){
 if(!portalIsAdmin())return;
 const host=document.getElementById('lm-ess-account-panel');if(!host)return;
 const ar=currentLang==='ar',t=(a,b)=>ar?a:b;
 host.textContent=t('جاري تحميل الحسابات...','Loading accounts...');
 try{
 const [es,as,vs]=await Promise.all(['employees_v2','ess_accounts','ess_activation'].map(p=>db.ref(p).once('value')));
 if(!portalIsAdmin()||!host.isConnected)return;
 const accounts=as.val()||{},employees=es.val()||{},invites=vs.val()||{};
 const field=(e,...keys)=>{const m=Object.fromEntries(Object.entries(e||{}).map(([k,v])=>[k.trim().toLowerCase(),v]));return String(keys.map(k=>m[k.toLowerCase()]).find(v=>v!=null&&v!=='')||'');};
 const rows=Object.entries(employees).map(([code,e])=>({code,name:field(e,ar?'اسم الموظف':'emp_name _en','اسم الموظف','name'),dept:field(e,ar?'الإدارة':'department','الإدارة'),status:accounts[code]?.status|| (accounts[code]?'Unknown':invites[code]?.status==='Pending'?'Pending':'None')}));
 host.innerHTML='<div class="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4" id="lm-ess-counts"></div><div class="flex flex-wrap gap-2 mb-3"><input id="lm-ess-search" class="hr-feature-input" placeholder="'+t('الكود أو الاسم','Code or name')+'"><select id="lm-ess-dept" class="hr-feature-input"></select><select id="lm-ess-status" class="hr-feature-input"></select></div><div class="overflow-x-auto"><table class="w-full glass-table"><thead><tr>'+[t('تحديد','Select'),t('الكود','Code'),t('الموظف','Employee'),t('الإدارة','Department'),t('الحالة','Status'),t('الإجراءات','Actions')].map(x=>'<th class="p-3">'+x+'</th>').join('')+'</tr></thead><tbody id="lm-ess-rows"></tbody></table></div>';
 const label=v=>({Active:t('نشط','Active'),None:t('بدون حساب','No account'),Pending:t('بانتظار التفعيل','Pending activation'),Inactive:t('غير نشط','Inactive'),Suspended:t('موقوف','Suspended')})[v]||v;
 const counts=host.querySelector('#lm-ess-counts');const chatSync=document.createElement('button');chatSync.className='portal-ghost-btn m-2';chatSync.textContent=t('مزامنة دليل Lacto Connect التجريبي','Sync Lacto Connect pilot');host.prepend(chatSync);chatSync.onclick=async()=>{chatSync.disabled=true;try{const n=await lmSyncChatPilot();await lmDialog(t('تمت مزامنة الدليل والحسابات التجريبية: ','Directory and pilot accounts synced: ')+n);}catch(e){await lmDialog(t('تعذر المزامنة: ','Sync failed: ')+e.message);}finally{chatSync.disabled=false;}};
 for(const [name,n] of [[t('نشط','Active'),rows.filter(x=>x.status==='Active').length],[t('بدون حساب','No account'),rows.filter(x=>x.status==='None').length],[t('حالات أخرى','Other statuses'),rows.filter(x=>!['Active','None'].includes(x.status)).length]]){const card=document.createElement('div');card.className='glass-card rounded-xl p-4';card.textContent=name+' — '+n;counts.append(card);}
 const search=host.querySelector('#lm-ess-search'),dept=host.querySelector('#lm-ess-dept'),status=host.querySelector('#lm-ess-status'),body=host.querySelector('#lm-ess-rows');
 dept.add(new Option(t('كل الإدارات','All departments'),''));status.add(new Option(t('كل الحالات','All statuses'),''));
 for(const v of [...new Set(rows.map(x=>x.dept).filter(Boolean))].sort())dept.add(new Option(v,v));
 for(const v of [...new Set(rows.map(x=>x.status))])status.add(new Option(label(v),v));
 const selected=new Set(),eligible=x=>x.code!=='2'&&!accounts[x.code]&&x.status==='None'&&/^\d+$/.test(x.code);
 const visible=()=>{const q=search.value.trim().toLowerCase();return rows.filter(x=>(!q||[x.code,x.name].some(v=>v.toLowerCase().includes(q)))&&(!dept.value||x.dept===dept.value)&&(!status.value||x.status===status.value));};
 const bar=document.createElement('div');bar.className='flex flex-wrap gap-2 mb-3';body.closest('table').parentElement.before(bar);
 const make=(label,fn)=>{const b=document.createElement('button');b.className='portal-ghost-btn p-2';b.textContent=label;b.onclick=fn;bar.append(b);return b;};
 make(t('تحديد نتائج الفلتر','Select filtered'),()=>{visible().filter(eligible).forEach(x=>selected.add(x.code));draw();});
 make(t('تحديد الكل','Select all'),()=>{rows.filter(eligible).forEach(x=>selected.add(x.code));draw();});
 make(t('إلغاء التحديد','Clear selection'),()=>{selected.clear();draw();});
 const issue=make('',()=>lmEssBulkIssue(rows.filter(x=>selected.has(x.code)&&eligible(x)),issue));
 function draw(){issue.textContent=t('إصدار للمحددين','Issue selected')+' ('+selected.size+')';issue.disabled=!selected.size;body.replaceChildren();for(const x of visible()){const tr=body.insertRow();const pick=tr.insertCell();if(eligible(x)){const c=document.createElement('input');c.type='checkbox';c.checked=selected.has(x.code);c.onchange=()=>{if(c.checked)selected.add(x.code);else selected.delete(x.code);issue.textContent=t('إصدار للمحددين','Issue selected')+' ('+selected.size+')';issue.disabled=!selected.size;};pick.append(c);}for(const v of [x.code,x.name,x.dept,label(x.status)]){const td=tr.insertCell();td.className='p-3';td.textContent=v;}const cell=tr.insertCell();if(x.code!=='2'&&!accounts[x.code]&&/^[0-9]+$/.test(x.code)){for(const action of (invites[x.code]?.status==='Pending'?['issue','cancel']:['issue'])){const b=document.createElement('button');b.className='portal-ghost-btn m-1';b.textContent=action==='cancel'?t('إلغاء الكود','Cancel code'):x.status==='Pending'?t('إعادة الإصدار','Reissue'):t('إصدار كود','Issue code');b.onclick=()=>lmEssInviteChange(x.code,action,b);cell.append(b);}}else if(x.code!=='2'&&accounts[x.code]?.authUid&&['Active','Suspended'].includes(x.status)){const b=document.createElement('button');b.className='portal-ghost-btn m-1';b.textContent=x.status==='Active'?t('إيقاف الحساب','Suspend account'):t('إعادة التنشيط','Reactivate');b.onclick=()=>lmEssSetAccountStatus(x.code,x.status,b);cell.append(b);}}}
 search.oninput=dept.onchange=status.onchange=draw;draw();
 }catch(e){host.textContent=t('تعذر تحميل الحسابات: ','Unable to load accounts: ')+e.message;}
}


async function lmEssSetAccountStatus(code,previous,button){
 const t=hrText;if(!portalIsAdmin()||code==='2'||button.disabled||!['Active','Suspended'].includes(previous))return;
 const next=previous==='Active'?'Suspended':'Active';button.disabled=true;
 try{
 if(!await lmDialog(t('تأكيد تغيير حالة الحساب للموظف ','Confirm account status change for employee ')+code,true))return;
 const snap=await db.ref('ess_accounts/'+code).once('value'),account=snap.val();
 if(!portalIsAdmin()||!account?.authUid||account.status!==previous)throw Error(t('تغيرت حالة الحساب، أعد التحميل','Account changed; reload'));
 const key=db.ref('ess_account_audit').push().key,uid=portalAuth.currentUser.uid,stamp=firebase.database.ServerValue.TIMESTAMP;
 await db.ref().update({['ess_accounts/'+code+'/status']:next,['ess_account_audit/'+key]:{code,action:next==='Active'?'REACTIVATE':'SUSPEND',actorUid:uid,createdAt:stamp}});
 await lmEssAccountsOpen();
 }catch(e){await lmDialog(t('تعذر تغيير الحالة: ','Status change failed: ')+e.message);}
 finally{button.disabled=false;}
}
let lmEssBulkBusy=false;
function lmEssCompactToken(){const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789';let out='';while(out.length<8){const b=crypto.getRandomValues(new Uint8Array(1))[0];if(b<Math.floor(256/alphabet.length)*alphabet.length)out+=alphabet[b%alphabet.length];}return out.toLowerCase();}
async function lmEssBulkIssue(rows,button){
 const t=hrText;if(lmEssBulkBusy||!portalIsAdmin()||!rows.length)return;
 lmEssBulkBusy=true;button.disabled=true;
 try{
 if(!window.XLSX)throw Error(t('مكتبة Excel غير متاحة','Excel library unavailable'));
 if(!await lmDialog(t('إصدار أكواد جديدة لعدد ','Issue new codes for ')+rows.length+t(' موظف؟',' employees?'),true))return;
 const output=[],failed=[];
 for(const x of rows){
 try{
 if(!portalIsAdmin()||x.code==='2'||!/^\d+$/.test(x.code))throw Error('Unauthorized');
 const [emp,acc,inv]=await Promise.all(['employees_v2','ess_accounts','ess_activation'].map(k=>db.ref(k+'/'+x.code).once('value')));
 if(!emp.exists()||acc.exists()||inv.val()?.status==='Pending')throw Error('Not eligible');
 const secret=lmEssCompactToken();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))),b=>b.toString(16).padStart(2,'0')).join('');
 const uid=portalAuth.currentUser.uid,stamp=firebase.database.ServerValue.TIMESTAMP,key=db.ref('ess_account_audit').push().key;
 await db.ref().update({['ess_activation/'+x.code]:{status:'Pending',tokenHash:hash,actorUid:uid,updatedAt:stamp,auditId:key},['ess_account_audit/'+key]:{code:x.code,action:'ISSUE',actorUid:uid,createdAt:stamp}});
 output.push([x.code,x.name,x.dept,secret.toUpperCase()]);
 }catch(e){failed.push(x.code+': '+e.message);}
 }
 if(output.length){
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([[t('الكود','Code'),t('الموظف','Employee'),t('الإدارة','Department'),t('كود التفعيل','Activation code')],...output]),'Activation');
 if(failed.length)XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Errors'],...failed.map(v=>[v])]),'Errors');
 XLSX.writeFile(wb,'ESS-activation-'+Date.now()+'.xlsx');
 }
 await lmDialog(t('تم الإصدار: ','Issued: ')+output.length+t(' | تعذر: ',' | Failed: ')+failed.length+(failed.length?' — '+failed.slice(0,10).join('; '):''));
 await lmEssAccountsOpen();
 }catch(e){await lmDialog(t('تعذر التنفيذ: ','Failed: ')+e.message);}
 finally{lmEssBulkBusy=false;button.disabled=false;}
}
async function lmEssInviteChange(code,action,button){
 const t=hrText;
 if(!portalIsAdmin()||code==='2'||!/^\d+$/.test(code)||!['issue','cancel'].includes(action)||button.disabled)return;
 button.disabled=true;
 try{
 if(!await lmDialog(t('تأكيد العملية للموظف ','Confirm action for employee ')+code,true))return;
 if(!portalIsAdmin())throw Error('Unauthorized');
 const [emp,account,old]=await Promise.all([db.ref('employees_v2/'+code).once('value'),db.ref('ess_accounts/'+code).once('value'),db.ref('ess_activation/'+code).once('value')]);
 if(!emp.exists()||account.exists())throw Error(t('الموظف غير مؤهل للإصدار','Employee not eligible'));
 if(action==='cancel'&&old.val()?.status!=='Pending')throw Error(t('لا يوجد كود معلق','No pending code'));
 let secret='',hash='';
 if(action==='issue'){
 secret=lmEssCompactToken();
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret));
 hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 }
 const uid=portalAuth.currentUser.uid,stamp=firebase.database.ServerValue.TIMESTAMP;
 const key=db.ref('ess_account_audit').push().key;
 const updates={};
 updates['ess_activation/'+code]={status:action==='issue'?'Pending':'Cancelled',tokenHash:hash,actorUid:uid,updatedAt:stamp,auditId:key};
 updates['ess_account_audit/'+key]={code,action:action==='issue'?'ISSUE':'CANCEL',actorUid:uid,createdAt:stamp};
 await db.ref().update(updates);
 if(secret)await lmDialog(t('كود التفعيل (يظهر مرة واحدة، صالح لمدة 24 ساعة): ','Activation code (shown once, valid for 24 hours): ')+secret.toUpperCase());
 await lmEssAccountsOpen();
 }catch(e){await lmDialog(t('تعذر تنفيذ العملية: ','Action failed: ')+e.message);}
 finally{button.disabled=false;}
}
const lm29JobDrafts=[];
function lm29Recruitment(){
 const el=document.getElementById('hr-recruitment-view');if(!el)return;
 el.innerHTML=`<h1 class="text-2xl font-bold text-sky-200 mb-2">${hrText('التوظيف والاستقطاب','Recruitment')}</h1><p class="text-slate-400 text-sm mb-5">${hrText('هيكل محلي لإعداد إعلانات الوظائف؛ لا يتم النشر أو إرسال البيانات إلى ESS أو Firebase. المسودات مؤقتة وتختفي عند تحديث الصفحة.','Local job drafting only. Nothing is published or sent to ESS/Firebase. Drafts are temporary and disappear on refresh.')}</p><div class="glass-card rounded-2xl p-5 mb-5"><h2 class="text-lg font-bold mb-4">${hrText('إضافة مسودة وظيفة','Create job draft')}</h2><form id="lm29-job-form" class="grid grid-cols-1 md:grid-cols-2 gap-4" onsubmit="lm29AddJob(event)"><label class="text-sm">${hrText('المسمى الوظيفي','Job title')}<input name="title" maxlength="120" required class="w-full mt-2 p-3 rounded-xl bg-slate-900 border border-sky-500/30"></label><label class="text-sm">${hrText('الإدارة','Department')}<input name="department" maxlength="120" required class="w-full mt-2 p-3 rounded-xl bg-slate-900 border border-sky-500/30"></label><label class="text-sm">${hrText('نوع الإعلان','Audience')}<select name="audience" class="w-full mt-2 p-3 rounded-xl bg-slate-900 border border-sky-500/30"><option value="internal">${hrText('داخلي','Internal')}</option><option value="external">${hrText('خارجي','External')}</option><option value="both">${hrText('داخلي وخارجي','Both')}</option></select></label><label class="text-sm">${hrText('عدد الشواغر','Vacancies')}<input name="count" type="number" min="1" max="1000" value="1" required class="w-full mt-2 p-3 rounded-xl bg-slate-900 border border-sky-500/30"></label><label class="text-sm">${hrText('تاريخ انتهاء الإعلان','Closing date')}<input name="deadline" type="date" required class="w-full mt-2 p-3 rounded-xl bg-slate-900 border border-sky-500/30"></label><label class="text-sm md:col-span-2">${hrText('المتطلبات','Requirements')}<textarea name="requirements" maxlength="2000" rows="3" required class="w-full mt-2 p-3 rounded-xl bg-slate-900 border border-sky-500/30"></textarea></label><div class="md:col-span-2"><button type="submit" class="portal-action-btn px-5 py-3 rounded-xl">${hrText('إضافة مسودة محلية','Add local draft')}</button></div></form></div><div class="glass-card rounded-2xl p-5"><h2 class="font-bold text-sky-200 mb-3">${hrText('مسودات هذه الجلسة','Session drafts')}</h2><div id="lm29-job-list" class="space-y-3" aria-live="polite"></div></div>`;
 lm29RenderJobs();
}
function lm29AddJob(event){
 event.preventDefault();const form=event.currentTarget;if(!form.reportValidity())return;
 const data=new FormData(form);const job={title:String(data.get('title')||'').trim(),department:String(data.get('department')||'').trim(),audience:String(data.get('audience')||''),count:Number(data.get('count')),deadline:String(data.get('deadline')||''),requirements:String(data.get('requirements')||'').trim()};
 if(!job.title||!job.department||!job.requirements||!Number.isInteger(job.count)||job.count<1||job.count>1000||!/^\d{4}-\d{2}-\d{2}$/.test(job.deadline))return;
 lm29JobDrafts.push(job);form.reset();lm29RenderJobs();
}
function lm29RenderJobs(){
 const el=document.getElementById('lm29-job-list');if(!el)return;
 el.innerHTML=lm29JobDrafts.length?lm29JobDrafts.map((j,i)=>`<div class="border border-sky-500/20 rounded-xl p-4"><div class="font-bold text-sky-200">${escapeHtml(j.title)}</div><div class="text-xs text-slate-300 mt-2">${escapeHtml(j.department)} · ${escapeHtml(j.audience)} · ${j.count} · ${escapeHtml(j.deadline)}</div><p class="text-xs text-slate-400 mt-2 whitespace-pre-wrap">${escapeHtml(j.requirements)}</p><button type="button" class="text-rose-300 text-xs mt-3 underline" onclick="lm29RemoveJob(${i})">${hrText('حذف المسودة','Delete draft')}</button></div>`).join(''):`<p class="text-slate-400 text-sm">${hrText('لا توجد مسودات حتى الآن','No drafts yet')}</p>`;
}
function lm29RemoveJob(i){if(!Number.isInteger(i)||i<0||i>=lm29JobDrafts.length)return;lm29JobDrafts.splice(i,1);lm29RenderJobs();}

// Unified Portal workflow (2026-11-05): separate alerts from attendance approvals.
let lmGpsRef=null, lmGpsCallback=null;
let lmGpsEvidence={};
function lmGpsDetach(){if(lmGpsRef&&lmGpsCallback)lmGpsRef.off('value',lmGpsCallback);lmGpsRef=null;lmGpsCallback=null;}
function lmGpsRender(){
 const panel=document.getElementById('lm-gps-review');
 if(!panel){lmGpsDetach();return;}
 lmGpsDetach();
 if(!portalIsAdmin()){panel.textContent=hrText('مراجعة البصمات متاحة لمسؤول Portal فقط','Only Portal admins can review punches');return;}
 lmGpsRef=db.ref('attendance_requests');
 lmGpsCallback=snap=>{
  const el=document.getElementById('lm-gps-review');if(!el)return;
  const rows=Object.entries(snap.val()||{}).flatMap(([code,items])=>Object.entries(items||{}).filter(([id,r])=>r&&typeof r==='object').map(([id,r])=>({code,id,r}))).sort((a,b)=>Number(b.r.createdAt||0)-Number(a.r.createdAt||0));
  lmGpsEvidence=Object.fromEntries(rows.map(({code,id,r})=>[code+':'+id,r]));
  if(!rows.length){el.textContent=hrText('لا توجد طلبات بصمة مسجلة','No punch requests recorded');return;}
  el.innerHTML=`<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr>${[hrText('الموظف','Employee'),hrText('الحركة','Punch'),hrText('التاريخ','Date'),hrText('الحالة','Status'),hrText('الدليل','Evidence'),hrText('الموقع','Location'),hrText('القرار','Decision')].map(t=>`<th class="p-2 text-start">${t}</th>`).join('')}</tr></thead><tbody>${rows.map(({code,id,r})=>{
   const status=String(r.verificationStatus||'PENDING_REVIEW');
   const pending=status==='PENDING_REVIEW'||status==='HELD';
   const selfie=typeof r.selfieData==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.selfieData)?`<button class="ess-selfie-open" data-selfie-id="${escapeHtml(code+':'+id)}"><img class="ess-selfie-thumb" src="${r.selfieData}" alt="Selfie"></button>`:'—';
   const lat=Number(r.location?.lat), lng=Number(r.location?.lng);
   const validGps=r.location&&r.location.lat!==null&&r.location.lat!==undefined&&r.location.lng!==null&&r.location.lng!==undefined&&Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180;
   const gps=validGps?`<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lat+','+lng)}" target="_blank" rel="noopener noreferrer" title="${hrText('عرض موقع البصمة على خرائط جوجل','Open punch location in Google Maps')}" aria-label="${hrText('عرض موقع البصمة على خرائط جوجل','Open punch location in Google Maps')}" class="inline-flex items-center justify-center rounded-lg border border-sky-600 px-2 py-1 text-sky-300">📍</a>`:'—';
   const buttons=pending&&/^\d+$/.test(code)&&/^[-\w]+$/.test(id)?`<button class="portal-action-btn px-3 py-1 mr-1" onclick="essReviewAttendance('${escapeHtml(code)}','${escapeHtml(id)}','APPROVED')">${hrText('اعتماد','Approve')}</button><button class="portal-ghost-btn px-3 py-1 mr-1" onclick="essReviewAttendance('${escapeHtml(code)}','${escapeHtml(id)}','REJECTED')">${hrText('رفض','Reject')}</button><button class="portal-ghost-btn px-3 py-1" onclick="essReviewAttendance('${escapeHtml(code)}','${escapeHtml(id)}','HELD')">${hrText('تعليق','Hold')}</button>`:'—';
   return `<tr class="border-t border-slate-700"><td class="p-2">${escapeHtml(code)}</td><td class="p-2">${escapeHtml(r.punchType||'—')}</td><td class="p-2">${escapeHtml(r.clientDate||'')} ${escapeHtml(r.clientTime||'')}</td><td class="p-2">${escapeHtml(status)}</td><td class="p-2">${selfie}</td><td class="p-2">${gps}</td><td class="p-2">${buttons}</td></tr>`;
  }).join('')}</tbody></table></div>`;
 };
 lmGpsRef.on('value',lmGpsCallback,e=>{const el=document.getElementById('lm-gps-review');if(el)el.textContent='Firebase: '+(e.code||e.message)});
}
const lmOriginalRenderHRFeature=renderHRFeature;
renderHRFeature=function(page){lmOriginalRenderHRFeature(page);lmGpsDetach();};
// Alerts: link to the attendance tab; other ESS requests remain visible here.
essRenderRequestPanel=function(){
 const panel=document.getElementById('ess-request-panel');if(!panel)return;
 essStopListeners();
 if(!portalIsAdmin()){panel.textContent=hrText('هذه الصفحة متاحة لمسؤول Portal فقط','Portal admin only');return;}
 panel.innerHTML=`<p class="mb-4 text-sm text-slate-300">${hrText('الطلبات مرتبة من الأقدم للأحدث حسب وقت تقديمها الأصلي. الاعتمادات من نفس السجل، دون نسخ الطلبات.','Requests are ordered oldest first by original submission time. Approvals use the original records.')}</p><div class="flex flex-wrap gap-3 mb-4"><label class="text-sm">${hrText('نوع الطلب','Request type')}<select id="lm-alert-kind" class="hr-feature-input mt-1" onchange="lmUnifiedAlertsDraw()"><option value="">${hrText('جميع الأنواع','All types')}</option>${essPaths.map(([path,ar,en])=>`<option value="${path}">${hrText(ar,en)}</option>`).join('')}</select></label><label class="text-sm">${hrText('الحالة','Status')}<select id="lm-alert-status" class="hr-feature-input mt-1" onchange="lmUnifiedAlertsDraw()"><option value="pending">${hrText('المعلقة','Pending')}</option><option value="all">${hrText('كل الحالات','All statuses')}</option><option value="closed">${hrText('المنتهية','Resolved')}</option></select></label><label class="text-sm">${hrText('بحث بالكود','Search by code')}<input id="lm-alert-code" class="hr-feature-input mt-1" oninput="lmUnifiedAlertsDraw()" placeholder="2"></label></div><div id="ess-requests-content" aria-live="polite"></div>`;
 essRequestState={};essRequestErrors={};
 for(const [path] of essPaths){
  const ref=db.ref(path);const cb=s=>{essRequestState[path]=s.val()||{};delete essRequestErrors[path];lmUnifiedAlertsDraw();};
  const err=e=>{essRequestErrors[path]=e.code||e.message;lmUnifiedAlertsDraw();};
  ref.on('value',cb,err);essRequestUnsubscribers.push(()=>ref.off('value',cb));
 }
};
function lmOpenGpsApproval(id){const section=document.getElementById('lm-gps-review-section');if(!section){showHRPage('attendance');setTimeout(()=>lmOpenGpsApproval(id),180);return;}section.hidden=false;lmGpsRender();section.scrollIntoView({behavior:'smooth',block:'start'});section.style.scrollMarginTop='20px';const button=[...section.querySelectorAll('button')].find(b=>b.getAttribute('onclick')?.includes("'"+id+"'"));if(button)setTimeout(()=>button.focus({preventScroll:true}),250);}
function lmUnifiedAlertsDraw(){
 const el=document.getElementById('ess-requests-content');if(!el)return;
 const kind=document.getElementById('lm-alert-kind')?.value||'';
 const codeFilter=(document.getElementById('lm-alert-code')?.value||'').trim();
 const statusFilter=document.getElementById('lm-alert-status')?.value||'pending';
 const alerts=[];
 for(const [path,ar,en] of essPaths){
  if(kind&&kind!==path)continue;
  for(const [code,byId] of Object.entries(essRequestState[path]||{})){
   if(codeFilter&&!String(code).includes(codeFilter))continue;
   for(const [id,r] of Object.entries(byId||{})){
    if(!r||typeof r!=='object')continue;
    const pending=lmPendingStatus(path,r);
    if(statusFilter==='pending'&&!pending||statusFilter==='closed'&&pending)continue;
    const status=String(r.verificationStatus||r.status||'—');
    alerts.push({path,code,id,r,pending,status,label:hrText(ar,en),time:Number(r.createdAt||r.timestamp||0)});
   }
  }
 }
 alerts.sort((a,b)=>a.time-b.time||a.code.localeCompare(b.code)||a.id.localeCompare(b.id));
 const errors=Object.entries(essRequestErrors);
 const warning=errors.length?`<p class="text-amber-300 mb-3">${hrText('تعذر قراءة بعض المسارات','Some paths could not be read')}: ${errors.map(([p,e])=>escapeHtml(p+': '+e)).join('، ')}</p>`:'';
 const pageFor={permission_requests:'permissions',leave_requests:'leave-balances',loan_requests:'service-center',mission_requests:'missions',suggestions_and_complaints:'complaints',attendance_requests:'attendance'};
 const dateFormat=new Intl.DateTimeFormat(currentLang==='ar'?'ar-EG':'en-GB',{dateStyle:'medium',timeStyle:'short'});
 const rows=alerts.slice(0,100).map((a,i)=>{
  const date=a.time>0?dateFormat.format(new Date(a.time)):hrText('وقت غير مسجل','No timestamp');
  const destination=pageFor[a.path]||'notifications';
  const action=a.path==='attendance_requests'?`<button type="button" class="portal-action-btn px-3 py-1" onclick="lmOpenGpsApproval('${escapeHtml(a.id)}')">${a.pending?hrText('مراجعة واعتماد','Review & approve'):hrText('فتح سجل البصمة','Open punch record')}</button>`:`<button type="button" class="portal-ghost-btn px-3 py-1" onclick="showHRPage('${destination}')">${hrText('فتح التاب المختص','Open module')}</button>`;
  return `<tr class="border-b border-slate-700/40"><td class="p-3">${i+1}</td><td class="p-3">${escapeHtml(a.label)}</td><td class="p-3">${escapeHtml(a.code)}</td><td class="p-3" dir="auto">${escapeHtml(date)}</td><td class="p-3">${escapeHtml(a.status)}</td><td class="p-3">${action}</td></tr>`;
 }).join('');
 el.innerHTML=warning+`<p class="text-sm mb-3">${statusFilter==='pending'?hrText('طلبات معلقة','Pending requests'):hrText('السجلات المطابقة','Matching records')}: <strong>${alerts.length}</strong>${alerts.length>100?' — '+hrText('عرض أول 100','Showing first 100'):''}</p>`+(alerts.length?`<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr>${[hrText('الترتيب','Order'),hrText('النوع','Type'),hrText('الموظف','Employee'),hrText('وقت التقديم','Submitted at'),hrText('الحالة','Status'),hrText('الإجراء','Action')].map(x=>`<th class="p-3 text-start border-b border-slate-600">${x}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`:`<p class="text-slate-400">${hrText('لا توجد سجلات مطابقة','No matching records')}</p>`);
}


// Attendance workspace UI: real source records, no payroll/shift calculations.
const lmAttWorkspace={rows:[],loading:false,mode:'today',shiftPlans:{},shiftPlansLoaded:false,shiftExceptions:{}};
function lmAttMode(mode){lmAttWorkspace.mode=mode==='report'?'report':'today';const filters=document.getElementById('lm-att-filters');if(filters)filters.style.display=lmAttFiltersOpen?'grid':'none';const title=document.getElementById('lm-att-mode-title');if(title)title.textContent=lmAttWorkspace.mode==='today'?hrText('حركات اليوم','Today punches'):hrText('تقرير الحضور والانصراف','Attendance history report');lmAttFilter();}
function lmAttSafe(v){return escapeHtml(String(v??''));}
function lmAttDate(r){return String(r.date||r.clientDate||r.timestamp||'').slice(0,10);}
function lmAttStamp(r){if(r.origin==='manual')return Date.parse(String(r.timestamp||''))||0;const n=Number(r.createdAt||r.approvedAt||0);return n||Date.parse(String(r.timestamp||r.clientDate||''))||0;}
function lmAttSource(r){return r.origin==='ess'?'ESS GPS':r.origin==='device'?'ZKTeco'+(r.device?' #'+r.device:''):r.origin==='manual'?hrText('يدوي','Manual'):r.origin==='schedule'?hrText('جدول الورديات','Shift plan'):r.origin==='exception'?hrText('استثناء وردية','Shift exception'):hrText('غير محدد','Unknown');}
const LM_ZK_BRIDGE='http://127.0.0.1:4371';
async function lmAuditWorkstation(){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),1500);
 try{const response=await fetch(LM_ZK_BRIDGE+'/api/workstation',{cache:'no-store',signal:controller.signal});if(!response.ok)return 'UNAVAILABLE';const v=await response.json();const ip=String(v.ip||'');return v.ok===true&&v.status==='OK'&&/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)&&ip.split('.').every(x=>Number(x)<=255)?ip:'UNAVAILABLE';}catch(e){return 'UNAVAILABLE';}finally{clearTimeout(timer);}
}
async function lmAuditAttachIP(updates){
 const keys=Object.keys(updates).filter(k=>/^(shift_audit|attendance_punch_exclusions)\/[^/]+$/.test(k));
 if(keys.length){const ip=await lmAuditWorkstation();for(const k of keys)updates[k].workstationIP=ip;}
}
async function lmZkCheckHealth(){
 const el=document.getElementById('lm-zk-health');if(!el)return;
 try{const r=await fetch(LM_ZK_BRIDGE+'/api/health',{signal:AbortSignal.timeout(3500)});if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();if(!data.ok)throw Error('Bridge unavailable');el.textContent=hrText('Bridge متصل','Bridge connected');el.className='text-xs text-emerald-300';}
 catch(e){el.textContent=hrText('Bridge غير متصل — افحص الخدمة والمتصفح','Bridge offline — check service/browser');el.className='text-xs text-amber-300';}
}
// Local ZKTeco bridge: explicit user-triggered read-only pull, staged for existing Firebase import approval.

 // Clock incident preview: no database writes; bounds are ORIGINAL device timestamps.
 let lmClockPreviewRows=[];
 function lmClockShiftStamp(value,minutes){
 const m=String(value).match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})$/);
 if(!m)return null;
 const t=Date.parse(m[1]+'T'+m[2]+'Z');
 if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,19)!==m[1]+'T'+m[2])return null;
 return new Date(t+minutes*60000).toISOString().slice(0,19).replace('T',' ');
 }
 function lmClockDevice(r){const m=String(r.source||'').trim().match(/^(?:ZKTeco\s*#?\s*)?([1-4])$/i);return m?m[1]:'';}
 function lmClockPreviewPanel(){
 return '<div class="hr-panel mt-3"><h3 class="text-sky-300 font-bold">'+hrText('معاينة تصحيح توقيت البصمات','Clock correction preview')+'</h3><p class="text-amber-200 text-xs">'+hrText('الحدود حسب التوقيت الأصلي المسجل بالجهاز. راجع البصمات قبل الاعتماد.','Bounds use original device time. Review before approval.')+'</p><div class="grid grid-cols-1 md:grid-cols-2 gap-2"><label>'+hrText('الجهاز','Device')+'<select id="lm-clock-device" class="hr-feature-input"><option value="">—</option>'+[1,2,3,4].map(n=>'<option>'+n+'</option>').join('')+'</select></label><label>'+hrText('التصحيح بالدقائق (سالب أو موجب)','Correction minutes (signed)')+'<input id="lm-clock-minutes" type="number" step="1" min="-1440" max="1440" class="hr-feature-input"></label><label>'+hrText('أول توقيت أصلي شامل','First original timestamp inclusive')+'<input id="lm-clock-from" type="date" class="hr-feature-input"><input id="lm-clock-from-time" type="text" inputmode="numeric" placeholder="HH:MM:SS (00–23)" maxlength="8" dir="ltr" class="hr-feature-input"></label><label>'+hrText('نهاية النطاق غير شاملة','End of original range exclusive')+'<input id="lm-clock-to" type="date" class="hr-feature-input"><input id="lm-clock-to-time" type="text" inputmode="numeric" placeholder="HH:MM:SS (00–23)" maxlength="8" dir="ltr" class="hr-feature-input"></label></div><button class="portal-ghost-btn mt-2" onclick="lmClockPreviewRun()">'+hrText('معاينة التصحيح','Preview correction')+'</button><div id="lm-clock-result" class="mt-2"></div></div>';
 }


 function lmClockKey(r){const d=lmClockDevice(r),t=lmClockShiftStamp(r.timestamp,0);return d&&t?JSON.stringify([d,String(r.code).trim(),t]):null;}
 function lmClockEffectiveImports(imports){
 const corrections=new Map(),found=new Set(),out={};
 for(const b of Object.values(imports||{}))for(const c of Object.values(b?.clockCorrections||{})){const k=lmClockKey(c);if(k&&!corrections.has(k)&&lmClockShiftStamp(c.proposed,0))corrections.set(k,c);}
 for(const [id,b] of Object.entries(imports||{})){if(!b||b.clockCorrections)continue;const records={};for(const [i,r] of Object.entries(b.records||{})){if(!r)continue;const k=lmClockKey(r),c=corrections.get(k);if(c){found.add(k);records[i]={...r,timestamp:c.proposed,originalTimestamp:r.timestamp};}else records[i]=r;}out[id]={...b,records};}
 for(const [k,c] of corrections)if(!found.has(k)){out['clock_'+Array.from(k).map(x=>x.charCodeAt(0).toString(16).padStart(4,'0')).join('')]={records:{0:{code:c.code,source:c.source,type:c.type,timestamp:c.proposed,originalTimestamp:c.timestamp}}};}
 return out;
 }
 let lmClockSaving=false;
 async function lmClockSave(){
 if(!portalIsAdmin()||lmClockSaving)return;
 const root=document.getElementById('lm-clock-result');const chosen=[...root.querySelectorAll('.lm-clock-choice:checked')].map(x=>lmClockCandidates[Number(x.value)]).filter(Boolean);
 if(!chosen.length)return lmDialog(hrText('حدد البصمات أولاً','Select punches first'));
 lmClockSaving=true;
 try{
 if(!await lmDialog(hrText('اعتماد تصحيح '+chosen.length+' بصمة؟ سيتم تحديث الحسابات مع حفظ الأصل.','Approve correction of '+chosen.length+' punches? Original records remain intact.'),true))return;
 const ref=db.ref('hr_imports/attendance'),existing=(await ref.once('value')).val()||{},known=new Map();
 for(const b of Object.values(existing))for(const c of Object.values(b?.clockCorrections||{}))known.set(lmClockKey(c),c.proposed);
 const corrections={};for(const x of chosen){const r={code:String(x.r.code).trim(),source:String(x.r.source),type:String(x.r.type||'Unspecified'),timestamp:x.original,proposed:x.proposed};const k=lmClockKey(r);if(!k)throw Error('Invalid punch');if(known.has(k)){if(known.get(k)!==r.proposed)throw Error('Conflicting existing correction: '+r.code+' '+r.timestamp);continue;}known.set(k,r.proposed);corrections[Object.keys(corrections).length]=r;}
 const count=Object.keys(corrections).length;
 if(count)await ref.push().set({filename:'Clock correction',recordCount:count,clockCorrections:corrections,actorCode:PORTAL_ADMIN_CODE,actorUid:portalAuth.currentUser.uid,workstationIP:await lmAuditWorkstation(),createdAt:firebase.database.ServerValue.TIMESTAMP});
 await lmAttLoad();await lmDialog(hrText('تم حفظ '+count+' تصحيح جديد.','Saved '+count+' new corrections.'));
 }catch(e){await lmDialog(hrText('تعذر حفظ التصحيح: ','Correction failed: ')+e.message);}finally{lmClockSaving=false;}
 }

 let lmClockCandidates=[];
 function lmClockSelectionCount(){
 const root=document.getElementById('lm-clock-result');if(!root)return;
 const boxes=[...root.querySelectorAll('.lm-clock-choice')];
 const count=root.querySelector('#lm-clock-selected-count');if(count)count.textContent=String(boxes.filter(x=>x.checked).length);const summary=root.querySelector('#lm-clock-review-summary');if(summary){const chosen=boxes.filter(x=>x.checked).map(x=>lmClockCandidates[Number(x.value)]).filter(Boolean);summary.textContent=hrText('الموظفون المحددون: ','Selected employees: ')+new Set(chosen.map(x=>String(x.r.code))).size+' · '+hrText('بصمات تنتقل إلى تاريخ مختلف: ','Punches moving to another date: ')+chosen.filter(x=>x.original.slice(0,10)!==x.proposed.slice(0,10)).length;}
 }
 function lmClockSelectGroup(group,checked){
 const root=document.getElementById('lm-clock-result');if(!root)return;
 root.querySelectorAll('.lm-clock-choice').forEach(x=>{if(group==='all'||x.dataset.group===String(group))x.checked=checked;});lmClockSelectionCount();
 }
 function lmClockPreviewRun(){
 if(!portalIsAdmin())return;
 lmClockCandidates=[];
 const out=document.getElementById('lm-clock-result');if(!out)return;
 const get=id=>document.getElementById(id)?.value||'';
 const norm=id=>{const d=get(id),t=get(id+'-time').trim();return /^\d{2}:\d{2}(:\d{2})?$/.test(t)?lmClockShiftStamp(d+' '+(t.length===5?t+':00':t),0):null;};
 const dev=get('lm-clock-device'),from=norm('lm-clock-from'),to=norm('lm-clock-to'),raw=get('lm-clock-minutes'),minutes=Number(raw);
 if(!dev||!from||!to||from>=to||!raw||!Number.isInteger(minutes)||!minutes||Math.abs(minutes)>1440){out.textContent=hrText('راجع الجهاز والنطاق ومعامل التصحيح','Check device, bounds and correction');return;}
 const rows=lmClockPreviewRows.filter(r=>lmClockDevice(r)===dev).map(r=>({r,original:lmClockShiftStamp(r.timestamp,0)})).filter(x=>x.original&&x.original>=from&&x.original<to);

 const esc=hrEscape;
 const seen=new Set();
 lmClockCandidates=rows.filter(x=>{const k=JSON.stringify([dev,String(x.r.code),x.original,String(x.r.type||'')]);if(seen.has(k))return false;seen.add(k);return true;}).map(x=>({...x,proposed:lmClockShiftStamp(x.original,minutes)}));
 const groups=new Map();
 lmClockCandidates.forEach((x,i)=>{const code=String(x.r.code);if(!groups.has(code))groups.set(code,[]);groups.get(code).push({x,i});});
 out.innerHTML='<p>'+hrText('البصمات المطابقة','Matching punches')+': '+lmClockCandidates.length+' · '+hrText('الموظفون','Employees')+': '+groups.size+' · '+hrText('المحدد','Selected')+': <b id="lm-clock-selected-count">0</b></p><div class="flex gap-2 flex-wrap my-2"><button type="button" class="portal-ghost-btn" onclick="lmClockSelectGroup(\'all\',true)">'+hrText('تحديد الكل للمراجعة','Select all for review')+'</button><button type="button" class="portal-ghost-btn" onclick="lmClockSelectGroup(\'all\',false)">'+hrText('إلغاء التحديد','Clear selection')+'</button></div><p class="text-xs text-amber-200">'+hrText('حدد البصمات المتأثرة فقط ثم اعتمد التصحيح. البصمات الأخرى من السحب الحالي فقط.','Select affected punches and approve. Other punches are from the current pull only.')+'</p><div style="max-height:480px;overflow:auto">'+[...groups].map(([code,items],g)=>{
 const other=lmClockPreviewRows.filter(r=>String(r.code)===code&&!items.some(({x})=>lmClockDevice(r)===dev&&lmClockShiftStamp(r.timestamp,0)===x.original));
 return '<div class="hr-panel my-2"><label><input type="checkbox" onchange="lmClockSelectGroup('+g+',this.checked)"> '+esc(code)+' — '+esc(lmBilingualName(code))+' ('+items.length+')</label><table class="hr-feature-table"><thead><tr><th>✓</th><th>Device</th><th>Original</th><th>Proposed</th></tr></thead><tbody>'+items.map(({x,i})=>'<tr><td><input type="checkbox" class="lm-clock-choice" data-group="'+g+'" value="'+i+'" onchange="lmClockSelectionCount()"></td><td>'+esc(dev)+'</td><td>'+esc(x.original)+'</td><td>'+esc(x.proposed)+'</td></tr>').join('')+'</tbody></table>'+(other.length?'<details><summary>'+hrText('بصمات أخرى في السحب','Other pulled punches')+' ('+other.length+')</summary>'+other.map(r=>'<p class="text-xs">'+esc(r.source)+' — '+esc(r.timestamp)+'</p>').join('')+'</details>':'')+'</div>';
 }).join('')+'</div><p id="lm-clock-review-summary" class="text-sky-300 mt-2"></p><button type="button" class="portal-action-btn mt-2" onclick="lmClockSave()">'+hrText('اعتماد وحفظ التصحيح','Approve and save correction')+'</button>';
 lmClockSelectionCount();
 }

async function lmZkPull(){
 const status=document.getElementById('lm-zk-status'),button=document.getElementById('lm-zk-pull');
 if(!portalIsAdmin()){status.textContent=hrText('يلزم حساب الإدارة','Admin required');return;}
 const from=document.getElementById('lm-zk-from')?.value,to=document.getElementById('lm-zk-to')?.value;
 if(!from||!to||from>to){status.textContent=hrText('راجع تاريخ البداية والنهاية','Check date range');return;}
 const matching=lmV5MatchingEmployees();
 const allowed=new Set(matching.map(e=>String(getEmployeeCode(e))));
 const allCodes=new Set((allEmployees||[]).map(e=>String(getEmployeeCode(e))));
 const devices=[...document.querySelectorAll('.lm-zk-device:checked')].map(e=>e.value);
 if(!devices.length){status.textContent=hrText('اختر جهازًا واحدًا على الأقل','Select a device');return;}
 lmClockPreviewRows=[];lmClockCandidates=[];const oldClock=document.getElementById('lm-clock-result');if(oldClock)oldClock.textContent='';button.disabled=true;status.textContent=hrText('جاري سحب السجلات...','Pulling records...');
 try{
  const qs=new URLSearchParams({from,to,devices:devices.join(',')});
  const res=await fetch(LM_ZK_BRIDGE+'/api/punches?'+qs,{signal:AbortSignal.timeout(180000)});
  if(!res.ok)throw Error('Bridge HTTP '+res.status);
  const data=await res.json();if(!Array.isArray(data.records))throw Error('Invalid bridge response');
  if(!Array.isArray(allEmployees)||!allEmployees.length)throw Error('Employee directory not loaded');
  const deviceResults=Array.isArray(data.devices)?data.devices:[];
  const incomplete=devices.some(id=>{const matches=deviceResults.filter(d=>d&&String(d.id)===String(id));return matches.length!==1||matches[0].ok!==true;});
  const clockWarning=!incomplete&&(data.complete!==true||deviceResults.some(d=>d?.clock?.status&&d.clock.status!=='OK'));
  const valid=data.records.filter(r=>allCodes.has(String(r.code||'').trim()));
  const rows=valid.filter(r=>allowed.has(String(r.code||'').trim()));
  const unknown=data.records.length-valid.length,filtered=valid.length-rows.length;
  const unique=new Map();for(const r of rows){const key=[String(r.code).trim(),String(r.timestamp).trim(),String(r.type||'')].join('|');if(!unique.has(key))unique.set(key,r);}
  const duplicates=rows.length-unique.size;
  const clean=[...unique.values()];
  const parsed=clean.length?hrImportRows('attendance',clean):{result:[],errors:[]};
  lmClockPreviewRows=incomplete?[]:rows.map(r=>({...r}));
  hrImportState.attendance={records:incomplete?[]:parsed.result,errors:parsed.errors,filename:'ZKTeco_'+from+'_'+to+'.csv'};
  const preview=document.getElementById('hr-import-preview-attendance');
  if(preview)preview.innerHTML='<p>'+hrEscape(hrText('معاينة السحب','Pull preview'))+': '+parsed.result.length+' / '+data.records.length+'</p><p class="text-xs text-amber-200">'+hrText('أكواد غير موجودة','Unknown employee codes')+': '+unknown+' · '+hrText('خارج الفلاتر','Filtered out')+': '+filtered+' · '+hrText('مكرر مطابق','Exact duplicates')+': '+duplicates+' · '+hrText('أخطاء البيانات','Validation errors')+': '+parsed.errors.length+'</p>'+(parsed.errors.length?'<p class="text-rose-300">'+parsed.errors.slice(0,10).map(hrEscape).join('; ')+'</p>':'')+'<div class="overflow-x-auto"><table class="hr-feature-table"><thead><tr><th>Code</th><th>Timestamp</th><th>Source</th></tr></thead><tbody>'+parsed.result.slice(0,30).map(r=>'<tr><td>'+hrEscape(r.code)+'</td><td>'+hrEscape(r.timestamp)+'</td><td>'+hrEscape(r.source)+'</td></tr>').join('')+'</tbody></table></div>'+(!incomplete&&parsed.result.length&&!parsed.errors.length?'<button class="portal-action-btn px-4 py-2 mt-3 rounded-xl" onclick="hrCommitImport(\'attendance\')">'+hrText('مراجعة وحفظ الدفعة في Firebase','Review and save to Firebase')+'</button>':'');
  if(preview&&!incomplete&&lmClockPreviewRows.length){preview.insertAdjacentHTML('beforeend',lmClockPreviewPanel());for(const id of ['lm-clock-from-time','lm-clock-to-time'])lmPortalTimePicker(document.getElementById(id),{hour24:true,seconds:true});}
  status.textContent=(incomplete?hrText('تحذير: سحب غير مكتمل، الحفظ معطل. ','Warning: incomplete pull; saving disabled. '):'')+(clockWarning?hrText('تنبيه: راجع حالة ساعة الأجهزة أو مؤشر اكتمال Bridge. ','Warning: check device clocks or Bridge completion flag. '):'')+deviceResults.filter(Boolean).map(d=>'#'+d.id+': '+(d.ok?d.count+' OK':hrText('خطأ: ','Error: ')+d.error)+(d.clock?.status?' ['+d.clock.status+']':'')).join(' | ');
  document.getElementById('lm-zk-devices-status').textContent=status.textContent;
 }catch(e){hrImportState.attendance={records:[],errors:[String(e.message||e)],filename:''};status.textContent=hrText('تعذر السحب: ','Pull failed: ')+e.message;}
 finally{button.disabled=false;}
}
// V5.5: central bilingual read-only display resolver. Never mutate Firebase records.
function lmBilingualEmployee(code){return (allEmployees||[]).find(e=>String(getEmployeeCode(e))===String(code))||null;}
function lmBilingualField(record,keys){if(!record)return '';const normalized=Object.keys(record);for(const key of keys){const found=normalized.find(k=>k.trim()===key.trim());const value=found===undefined?'':record[found];if(value!==null&&value!==undefined&&String(value).trim()&&String(value).trim()!=='--')return String(value).trim();}return '';}
function lmBilingualName(code,fallback=''){const e=lmBilingualEmployee(code);if(!e)return String(fallback||'—');const keys=currentLang==='ar'?['اسم الموظف','name_ar']:['emp_name _en','employee_name_en','name_en'];return lmBilingualField(e,keys)||String(fallback||'—');}
function lmBilingualDepartment(e){return lmBilingualField(e,currentLang==='ar'?['الإدارة','department_ar']:['department','department_en'])||'—';}
function lmBilingualRequestText(r,arKeys,enKeys){return lmBilingualField(r,currentLang==='ar'?arKeys:enKeys)||lmBilingualField(r,currentLang==='ar'?enKeys:arKeys)||'—';}
function lmBilingualStatus(value){const v=String(value||'Pending');const m={Pending:['قيد الانتظار','Pending'],Approved:['معتمد','Approved'],Rejected:['مرفوض','Rejected'],ManagerApproved:['معتمد من المدير','Manager approved'],HRApproved:['معتمد من الموارد البشرية','HR approved']};return m[v]?m[v][currentLang==='ar'?0:1]:v;}
function lmBilingualLeaveType(value){const v=String(value||'');const m={annual:['اعتيادية','Annual'],sick:['مرضية','Sick'],emergency:['عارضة','Emergency'],unpaid:['بدون أجر','Unpaid'],casual:['عارضة','Emergency'],maternity:['وضع','Maternity']};return m[v.toLowerCase()]?m[v.toLowerCase()][currentLang==='ar'?0:1]:(v||'—');}
function lmBilingualSearch(code,record){const e=lmBilingualEmployee(code);return [code,record?.name,record?.destination,record?.purpose,e&&lmBilingualField(e,['اسم الموظف']),e&&lmBilingualField(e,['emp_name _en'])].join(' ').toLowerCase();}
// V5: normalized bilingual department matching; source is the live Firebase employee directory.
function lmV5Dept(emp){
 const fields=['الإدارة ','الإدارة','department ','department','departmentAr','department_ar','dept'];
 const first=(names)=>names.map(k=>String(emp?.[k]??'').trim()).find(v=>v&&v!=='--')||'';
 return {ar:first(fields.slice(0,2)),en:first(fields.slice(2))};
}
function lmV5Norm(v){return String(v??'').normalize('NFKC').trim().toLocaleLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s+/g,' ');}
function lmV5DeptGroups(){
 const map=new Map();
 for(const e of (allEmployees||[])){
  const d=lmV5Dept(e),key=lmV5Norm(d.ar||d.en);if(!key)continue;
  if(!map.has(key))map.set(key,{key,ar:d.ar,en:d.en,codes:new Set()});
  const item=map.get(key);if(!item.ar&&d.ar)item.ar=d.ar;if(!item.en&&d.en)item.en=d.en;
  item.codes.add(String(getEmployeeCode(e)));
 }
 return [...map.values()].sort((a,b)=>(a.ar||a.en).localeCompare(b.ar||b.en,'ar'));
}
function lmV5MatchingEmployees(){
 const dept=document.getElementById('lm-zk-dept')?.value||'',search=lmV5Norm(document.getElementById('lm-zk-search')?.value||'');
 const selected=lmV5DeptGroups().find(d=>d.key===dept);
 return (allEmployees||[]).filter(e=>{
  const code=String(getEmployeeCode(e)||'').trim();if(!code)return false;
  if(selected&&!selected.codes.has(code))return false;
  return !search||lmV5Norm(code).includes(search)||lmV5Norm(getEmployeeName(e)).includes(search)||lmV5Norm(e['اسم الموظف ']||e['اسم الموظف']||'').includes(search)||lmV5Norm(e['emp_name _en']||'').includes(search);
 });
}
function lmV5RefreshEmployeeHints(){
 const el=document.getElementById('lm-zk-employee-hints');if(!el)return;
 const matches=lmV5MatchingEmployees();el.innerHTML=matches.slice(0,100).map(e=>'<option value="'+hrEscape(getEmployeeCode(e))+'">'+hrEscape(getEmployeeName(e))+'</option>').join('');
 const count=document.getElementById('lm-zk-match-count');if(count)count.textContent=matches.length+' '+hrText('موظف مطابق','matching employees');
}
function lmZkPopulate(){
 const dep=document.getElementById('lm-zk-dept');if(!dep)return;
 const old=dep.value;
 dep.innerHTML='<option value="">'+hrText('جميع الإدارات','All departments')+'</option>'+lmV5DeptGroups().map(d=>'<option value="'+hrEscape(d.key)+'">'+hrEscape((currentLang==='ar'?d.ar||d.en:d.en||d.ar))+'</option>').join('');
 dep.value=old;lmV5RefreshEmployeeHints();
}
function lmZkModal(kind){
 const overlay=document.getElementById('lm-zk-overlay');if(!overlay)return;
 overlay.hidden=false;overlay.style.display='flex';
 document.getElementById('lm-zk-pull-view').hidden=kind!=='pull';
 document.getElementById('lm-zk-import-view').hidden=kind!=='import';
 if(kind==='pull'){lmZkPopulate();lmZkCheckHealth();}const panel=overlay.firstElementChild;if(panel)panel.dir=currentLang==='ar'?'rtl':'ltr';
}
function lmZkClose(){const el=document.getElementById('lm-zk-overlay');if(el){el.hidden=true;el.style.display='none';}}
function lmZkClear(){const d=document.getElementById('lm-zk-dept'),q=document.getElementById('lm-zk-search');if(d)d.value='';if(q)q.value='';lmV5RefreshEmployeeHints();}
function lmAttendanceExempt(policies,code,date){
 const history=policies?.[String(code)]||{};
 const key=Object.keys(history).filter(k=>k<=date).sort().pop();
 return !!key&&history[key]?.exempt===true;
}
async function lmAttendancePolicyOpen(){
 if(!portalIsAdmin())return;
 document.getElementById('lm-att-policy-dialog')?.remove();
 const d=document.createElement('dialog');d.id='lm-att-policy-dialog';d.dir=currentLang==='ar'?'rtl':'ltr';d.style.cssText='margin:auto;width:min(850px,94vw);max-height:85vh;overflow:auto;padding:20px;border:1px solid #64748b;border-radius:14px;background:#101d35;color:#e2e8f0';
 d.innerHTML=`<div class="flex justify-between items-center gap-3 mb-4"><strong class="text-lg text-sky-300">${hrText('سياسات الحضور واستثناءات المديرين','Attendance policies and manager exemptions')}</strong><button type="button" data-close class="portal-ghost-btn px-3 py-2 rounded-xl" aria-label="Close">✕</button></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:12px"><label style="grid-column:1/-1">${hrText('الموظف','Employee')}<select data-employee class="hr-feature-input w-full mt-2"></select></label><label>${hrText('تاريخ السريان','Effective date')}<input data-date type="date" class="hr-feature-input w-full mt-2"></label><label>${hrText('الإجراء','Action')}<select data-mode class="hr-feature-input w-full mt-2"><option value="true">${hrText('تفعيل الاستثناء','Enable exemption')}</option><option value="false">${hrText('إلغاء الاستثناء','End exemption')}</option></select></label></div><div class="flex flex-wrap gap-2 mt-4"><button type="button" data-save class="portal-action-btn px-5 py-2 rounded-xl">${hrText('حفظ','Save')}</button><button type="button" data-cancel class="portal-ghost-btn px-5 py-2 rounded-xl">${hrText('إلغاء','Cancel')}</button></div><p data-status class="text-sm text-sky-300 mt-3" aria-live="polite"></p><div class="mt-4"><strong class="text-sm">${hrText('سجل الاستثناءات','Exemption history')}</strong><div data-history class="overflow-x-auto mt-2"></div></div>`;
 document.body.append(d);d.querySelector('[data-close]').onclick=()=>d.close();d.querySelector('[data-cancel]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove());d.showModal();
 const select=d.querySelector('[data-employee]'),date=d.querySelector('[data-date]'),save=d.querySelector('[data-save]'),status=d.querySelector('[data-status]'),history=d.querySelector('[data-history]');
 date.value=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 select.add(new Option(hrText('اختر الموظف','Select employee'),''));
 for(const e of allEmployees){const c=String(getEmployeeCode(e));if(/^\d+$/.test(c))select.add(new Option(c+' — '+getEmployeeName(e)+' — '+getEmployeeJob(e),c));}
 let policies={};const draw=()=>{history.replaceChildren();const table=document.createElement('table');table.className='hr-feature-table w-full';const head=table.createTHead().insertRow();for(const label of [hrText('الكود','Code'),hrText('الموظف','Employee'),hrText('تاريخ السريان','Effective date'),hrText('الحالة','Status')]){const th=document.createElement('th');th.textContent=label;head.append(th);}const body=table.createTBody();for(const [c,events] of Object.entries(policies)){for(const [day,p] of Object.entries(events).sort((a,b)=>b[0].localeCompare(a[0]))){const emp=allEmployees.find(e=>String(getEmployeeCode(e))===c);const row=body.insertRow();for(const value of [c,emp?getEmployeeName(emp):'',day,p.exempt?hrText('استثناء','Exempt'):hrText('إنهاء الاستثناء','Exemption ended')])row.insertCell().textContent=value;}}if(!body.rows.length){const cell=body.insertRow().insertCell();cell.colSpan=4;cell.textContent=hrText('لا توجد استثناءات مسجلة','No recorded exemptions');}history.append(table);};
 const load=async()=>{policies=(await db.ref('attendance_policies').once('value')).val()||{};draw();};
 save.disabled=true;try{await load();save.disabled=false;}catch(e){status.textContent=e.message;return;}
 save.onclick=async()=>{const c=select.value,day=date.value,exempt=d.querySelector('[data-mode]').value==='true';if(!c||!day)return;if(!confirm(hrText('تأكيد تسجيل السياسة بتاريخ السريان المحدد؟','Confirm policy effective on selected date?')))return;save.disabled=true;try{await db.ref('attendance_policies/'+c+'/'+day).set({exempt,actorUid:firebase.auth().currentUser.uid,createdAt:firebase.database.ServerValue.TIMESTAMP});await load();status.textContent=hrText('تم الحفظ','Saved');lmPayAutoSchedule();}catch(e){status.textContent=e.message;}finally{save.disabled=false;}};
}
function lmAttWorkspaceLayout(){
 const d=document.getElementById('hr-attendance-view');if(!d)return;
 const imp=d.querySelector('#hr-import-file-attendance')?.closest('.hr-panel');if(!imp)return;
 const heading=d.querySelector('h1');const subtitle=heading?.nextElementSibling;
 if(subtitle)subtitle.textContent=hrText('إدارة البصمات وسجلات الحضور','Fingerprint and attendance management');
 let toolbar=d.querySelector('#lm-att-toolbar');
 if(!toolbar){
  toolbar=document.createElement('section');toolbar.id='lm-att-toolbar';toolbar.className='hr-panel mb-4';
  toolbar.innerHTML=`<div class="flex flex-wrap justify-between items-center gap-3"><div><h2 class="font-bold text-sky-300 text-lg">${hrText('إدارة البصمات','Fingerprint management')}</h2><span id="lm-zk-health" class="text-xs text-amber-300">${hrText('جاري فحص Bridge','Checking bridge')}</span></div><div class="flex flex-wrap gap-2"><button type="button" class="portal-action-btn px-3 py-2 rounded-xl" onclick="lmZkModal('pull')">${hrText('سحب البصمات','Pull punches')}</button><button type="button" class="portal-ghost-btn px-3 py-2 rounded-xl" onclick="lmZkModal('import')">${hrText('استيراد Excel / CSV','Import Excel / CSV')}</button><button type="button" class="portal-action-btn px-3 py-2 rounded-xl" onclick="lmManualPunchOpen()">${hrText('إضافة بصمة يدويًا','Add manual punch')}</button><button type="button" class="portal-ghost-btn px-3 py-2 rounded-xl" onclick="lmExcludePunchOpen()">${hrText('مسح البصمة','Exclude punch')}</button><button type="button" id="lm-att-policy-button" class="portal-action-btn px-3 py-2 rounded-xl" onclick="lmAttendancePolicyOpen()">${hrText('سياسات الحضور واستثناءات المديرين','Attendance policies and manager exemptions')}</button><button type="button" class="portal-ghost-btn px-3 py-2 rounded-xl" id="lm-att-toggle-filters" aria-controls="lm-att-filters" aria-expanded="false" onclick="lmAttShowFilters()">${hrText('فلاتر التقرير','Report filters')}</button><button type="button" class="portal-ghost-btn px-3 py-2 rounded-xl" onclick="lmAttExport()">${hrText('تصدير CSV','Export CSV')}</button><button type="button" class="portal-action-btn px-3 py-2 rounded-xl" onclick="lmV5ShiftOpen()">${hrText('إدارة الورديات','Shift management')}</button></div></div>`;
  if(heading)heading.after(toolbar);else d.prepend(toolbar);
 }
 imp.style.display='none';
 let overlay=document.getElementById('lm-zk-overlay');
 if(!overlay){
  overlay=document.createElement('div');overlay.id='lm-zk-overlay';overlay.hidden=true;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.style.cssText='display:none;position:fixed;inset:0;z-index:99999;background:rgba(2,8,23,.82);align-items:center;justify-content:center;padding:18px';
  overlay.innerHTML=`<div style="background:#0d1a30;color:#e2e8f0;border:1px solid #2b638a;border-radius:18px;padding:20px;width:min(920px,96vw);max-height:90vh;overflow:auto;direction:${currentLang==='ar'?'rtl':'ltr'}"><div class="flex justify-between items-center mb-4"><h2 class="text-lg font-bold text-sky-300">${hrText('إدارة استيراد البصمات','Fingerprint import')}</h2><button type="button" class="portal-ghost-btn" onclick="lmZkClose()" aria-label="Close">✕</button></div><div id="lm-zk-pull-view"><p class="text-xs text-slate-400 mb-3">${hrText('تحديد الجهاز يعني تضمينه في السحب؛ لا يقطع الاتصال الفعلي بالجهاز.','Device selection controls the pull, not physical connection.')}</p><div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-4">${[1,2,3,4].map(i=>`<label class="hr-panel p-3 text-center"><input class="lm-zk-device" type="checkbox" value="${i}" checked> ${hrText('جهاز','Device')} ${i}</label>`).join('')}</div><p id="lm-zk-devices-status" class="text-xs text-sky-300 mb-3"></p><div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3"><label>${hrText('من تاريخ','From')}<input id="lm-zk-from" class="hr-feature-input w-full" type="date"></label><label>${hrText('إلى تاريخ','To')}<input id="lm-zk-to" class="hr-feature-input w-full" type="date"></label><label>${hrText('الإدارة','Department')}<select id="lm-zk-dept" class="hr-feature-input w-full" onchange="lmV5RefreshEmployeeHints()"></select></label><label>${hrText('كود الموظف أو اسمه','Employee code or name')}<input id="lm-zk-search" class="hr-feature-input w-full" list="lm-zk-employee-hints" placeholder="109" oninput="lmV5RefreshEmployeeHints()"><datalist id="lm-zk-employee-hints"></datalist><small id="lm-zk-match-count" class="text-sky-300"></small></label></div><div class="flex flex-wrap gap-2"><button type="button" id="lm-zk-pull" class="portal-action-btn px-4 py-2" onclick="lmZkPull()">${hrText('سحب من الأجهزة المحددة','Pull selected devices')}</button><button type="button" class="portal-ghost-btn" onclick="lmZkCheckHealth()">${hrText('فحص Bridge','Check bridge')}</button><button type="button" class="portal-ghost-btn" onclick="lmZkClear()">${hrText('مسح فلاتر الموظفين','Clear employee filters')}</button></div><p id="lm-zk-status" class="text-xs text-sky-300 mt-3" aria-live="polite"></p><div id="lm-zk-preview-holder" class="mt-3"></div></div><div id="lm-zk-import-view" hidden></div></div>`;
  overlay.addEventListener('click',e=>{if(e.target===overlay)lmZkClose()});
  document.body.append(overlay);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')lmZkClose()});
 }
 document.getElementById('lm-zk-import-view').append(imp);imp.style.display='';
 const preview=imp.querySelector('#hr-import-preview-attendance');if(preview)document.getElementById('lm-zk-preview-holder').append(preview);
 const f=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'});const parts=f.formatToParts(new Date());const v=k=>parts.find(x=>x.type===k).value;const today=v('year')+'-'+v('month')+'-'+v('day');
 for(const id of ['lm-zk-from','lm-zk-to']){const el=document.getElementById(id);if(el&&!el.value)el.value=today;}
 lmZkPopulate();lmZkCheckHealth();
 let ws=d.querySelector('#lm-att-workspace');
 if(!ws){ws=document.createElement('section');ws.id='lm-att-workspace';ws.className='hr-panel mb-5';ws.innerHTML=`<div class="flex flex-wrap justify-between items-center gap-3 mb-4"><div><h2 class="font-bold text-sky-300 text-lg" id="lm-att-mode-title">${hrText('حركات اليوم','Today punches')}</h2><p class="text-xs text-slate-400">${hrText('السجلات الأصلية؛ المعالجة النهائية للورديات لاحقًا','Original records; shift pairing pending')}</p></div><div class="flex gap-2"><button class="portal-ghost-btn" onclick="lmAttMode('today')">${hrText('اليوم','Today')}</button><button class="portal-ghost-btn" onclick="lmAttMode('report')">${hrText('كل السجلات','All records')}</button></div></div><div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4" id="lm-att-kpis"></div><div id="lm-att-filters" style="display:none" class="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4"><label>${hrText('الإدارة','Department')}<select id="lm-att-dept" class="hr-feature-input w-full" onchange="lmAttFilter()"></select></label><label>${hrText('كود الموظف','Employee code')}<input id="lm-att-code" class="hr-feature-input w-full" oninput="lmAttDebouncedFilter()"></label><label>${hrText('من تاريخ','From')}<input id="lm-att-from" type="date" class="hr-feature-input w-full" onchange="lmAttDebouncedFilter()"></label><label>${hrText('إلى تاريخ','To')}<input id="lm-att-to" type="date" class="hr-feature-input w-full" onchange="lmAttDebouncedFilter()"></label><label>${hrText('المصدر','Source')}<select id="lm-att-source" class="hr-feature-input w-full" onchange="lmAttFilter()"><option value="all">${hrText('الكل','All')}</option><option value="device">ZKTeco</option><option value="ess">ESS</option><option value="manual">${hrText('يدوي','Manual')}</option></select></label><div class="flex items-end gap-2"><button type="button" class="portal-action-btn" onclick="lmAttFilter()">${hrText('تطبيق الفلتر','Apply filters')}</button><button type="button" class="portal-ghost-btn" onclick="lmAttResetFilters()">${hrText('مسح','Reset')}</button></div></div><section id="lm-att-hours-summary" class="rounded-xl border border-sky-500/20 p-4 mb-4" aria-live="polite"></section><span id="lm-att-count" class="text-xs text-slate-400"></span><div id="lm-att-table" aria-live="polite" class="overflow-x-auto text-sm text-slate-300 mt-3">${hrText('جاري التحميل','Loading')}</div>`;toolbar.after(ws);}
 if(!document.getElementById('lm-gps-review-section')){
 const approval=document.createElement('section');approval.id='lm-gps-review-section';approval.className='glass-card rounded-2xl p-5 mb-5';approval.hidden=true;
 approval.innerHTML=`<div class="flex flex-wrap items-center justify-between gap-3 mb-3"><h2 class="font-bold text-sky-300">${hrText('مراجعة واعتماد بصمات GPS','GPS punch review & approval')}</h2><button type="button" class="portal-ghost-btn px-3 py-2 rounded-xl" onclick="lmGpsRender()">${hrText('تحديث','Refresh')}</button></div><div id="lm-gps-review" aria-live="polite">${hrText('جاري تحميل البصمات...','Loading punches...')}</div>`;
 ws.before(approval);
 const reviewButton=document.createElement('button');reviewButton.type='button';reviewButton.id='lm-gps-review-toggle';reviewButton.className='portal-ghost-btn mb-3';reviewButton.textContent=hrText('مراجعة طلبات حضور التطبيق','Review app attendance requests');reviewButton.onclick=()=>{approval.hidden=!approval.hidden;if(!approval.hidden)lmGpsRender();};approval.before(reviewButton);
 }
 // Keep the attendance controls above all legacy attendance records, even after re-render.
 const review=d.querySelector('#lm-gps-review-section');
 const topAnchor=heading||d.firstElementChild;
 if(topAnchor){
  let position=topAnchor;
  for(const panel of [toolbar,ws,d.querySelector('#lm-gps-review-toggle'),review]){
   if(panel&&panel!==position){position.after(panel);position=panel;}
  }
 }
 if(review&&!review.hidden)lmGpsRender();
 const reportDept=document.getElementById('lm-att-dept');if(reportDept){reportDept.innerHTML='<option value="">'+hrText('كل الإدارات','All departments')+'</option>'+lmV5DeptGroups().map(d=>'<option value="'+hrEscape(d.key)+'">'+hrEscape(currentLang==='ar'?d.ar||d.en:d.en||d.ar)+'</option>').join('');}
 setTimeout(()=>{if(document.getElementById('lm-att-table'))lmAttLoad();},0);
}

// Stage 1: create-only admin manual punch; never modifies ZKTeco source records.
function lmManualPunchOpen(){
 if(!portalIsAdmin()||String(currentUserData?.code)!=='778'||portalAuth.currentUser?.uid!==PORTAL_ADMIN_UID){lmDialog(hrText('هذه العملية متاحة لحساب الإدارة 778 فقط','Only admin account 778 may add punches'));return;}
 if(document.getElementById('lm-manual-overlay'))return;
 const el=document.createElement('div');el.id='lm-manual-overlay';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.style.cssText='position:fixed;inset:0;z-index:100001;background:rgba(2,8,23,.85);display:flex;align-items:center;justify-content:center;padding:16px';
 el.innerHTML=`<form id="lm-manual-form" class="hr-panel" style="width:min(480px,96vw);max-height:90vh;overflow:auto;padding:24px" dir="${currentLang==='ar'?'rtl':'ltr'}"><h2 class="font-bold text-lg text-sky-300 mb-4">${hrText('إضافة بصمة يدويًا','Add manual punch')}</h2><div class="grid gap-3"><label>${hrText('كود الموظف','Employee code')}<input required id="lm-manual-code" inputmode="numeric" pattern="[0-9]+" class="hr-feature-input w-full" placeholder="880"></label><label>${hrText('التاريخ','Date')}<input required id="lm-manual-date" type="date" class="hr-feature-input w-full"></label><label>${hrText('الوقت','Time')}<div class="grid grid-cols-3 gap-2" dir="ltr" aria-label="${hrText('الساعة والدقيقة والثانية','Hours minutes seconds')}"><div><span class="text-xs text-slate-400">HH</span><select id="lm-manual-hh" class="hr-feature-input w-full" aria-label="Hours">${Array.from({length:24},(_,i)=>`<option value="${String(i).padStart(2,'0')}">${String(i).padStart(2,'0')}</option>`).join('')}</select></div><div><span class="text-xs text-slate-400">MM</span><select id="lm-manual-mm" class="hr-feature-input w-full" aria-label="Minutes">${Array.from({length:60},(_,i)=>`<option value="${String(i).padStart(2,'0')}">${String(i).padStart(2,'0')}</option>`).join('')}</select></div><div><span class="text-xs text-slate-400">SS</span><select id="lm-manual-ss" class="hr-feature-input w-full" aria-label="Seconds">${Array.from({length:60},(_,i)=>`<option value="${String(i).padStart(2,'0')}">${String(i).padStart(2,'0')}</option>`).join('')}</select></div></div><p class="text-xs text-slate-400">${hrText('وقت دقيق حتى الثانية — اختيار مباشر بدون لفات','Second-accurate time — direct selection, no wheel scrolling')}</p></label><label>${hrText('الحركة','Punch type')}<select id="lm-manual-type" class="hr-feature-input w-full"><option value="IN">${hrText('حضور','Check-in')}</option><option value="OUT">${hrText('انصراف','Check-out')}</option></select></label><label>${hrText('سبب الإضافة (إجباري)','Reason (required)')}<textarea required minlength="8" maxlength="500" id="lm-manual-reason" class="hr-feature-input w-full" rows="3"></textarea></label></div><p id="lm-manual-status" role="status" class="text-xs text-amber-300 my-3"></p><div class="flex gap-2"><button class="portal-action-btn px-4 py-2" type="submit">${hrText('حفظ البصمة','Save punch')}</button><button class="portal-ghost-btn px-4 py-2" type="button" id="lm-manual-cancel">${hrText('إلغاء','Cancel')}</button></div></form>`;
 document.body.append(el);el.querySelector('#lm-manual-cancel').onclick=()=>el.remove();el.addEventListener('click',e=>{if(e.target===el)el.remove()});el.querySelector('#lm-manual-form').addEventListener('submit',lmManualPunchSave);
 const now=new Date();el.querySelector('#lm-manual-date').value=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);const cairoClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(now).split(':');['hh','mm','ss'].forEach((part,i)=>{el.querySelector('#lm-manual-'+part).value=cairoClock[i]||'00'});el.querySelector('#lm-manual-code').focus();
}
async function lmManualPunchSave(e){
 e.preventDefault();const form=e.currentTarget,status=document.getElementById('lm-manual-status'),btn=form.querySelector('[type=submit]');
 if(!portalIsAdmin()||String(currentUserData?.code)!=='778'||portalAuth.currentUser?.uid!==PORTAL_ADMIN_UID){status.textContent=hrText('غير مصرح','Unauthorized');return;}
 const code=document.getElementById('lm-manual-code').value.trim(),date=document.getElementById('lm-manual-date').value,time=['hh','mm','ss'].map(part=>document.getElementById('lm-manual-'+part).value).join(':'),punchType=document.getElementById('lm-manual-type').value,reason=document.getElementById('lm-manual-reason').value.trim();
 if(!/^\d{1,12}$/.test(code)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)||!['IN','OUT'].includes(punchType)||reason.length<8){status.textContent=hrText('راجع البيانات والسبب (8 أحرف على الأقل)','Check fields and reason (minimum 8 characters)');return;}
 btn.disabled=true;try{
  const employee=(allEmployees||[]).find(x=>String(x.code||'').trim()===code);if(!employee)throw Error(hrText('كود الموظف غير موجود','Employee code not found'));
  const existing=(lmAttWorkspace.rows||[]).filter(r=>String(r.code)===code&&lmAttDate(r)===date).sort((a,b)=>lmAttStamp(a)-lmAttStamp(b));
  if(existing.some(r=>lmAttTime(r).padEnd(8,':00').slice(0,8)===time))throw Error(hrText('توجد بصمة بنفس الوقت','A punch already exists at that time'));
  if(punchType==='OUT'){
   const sameDayIn=existing.some(r=>r.reportPunch==='IN'||lmAttTime(r).padEnd(8,':00').slice(0,8)<time);
   const prev=new Date(date+'T12:00:00Z');prev.setUTCDate(prev.getUTCDate()-1);const previousDate=prev.toISOString().slice(0,10);
   const previousPlan=(lmAttWorkspace.shiftPlans||{})[lmV5ShiftKey(code,previousDate)];
   const overnight=previousPlan?.kind==='WORK'&&!previousPlan?.cancelled&&String(previousPlan?.pattern||'').toLowerCase()==='night'&&['B','C','D'].includes(String(previousPlan?.shift||'').toUpperCase())&&Number(time.slice(0,2))<12;
   const previousRows=(lmAttWorkspace.rows||[]).filter(r=>String(r.code)===code&&String(r.reportWorkday||lmAttDate(r))===previousDate);
   const overnightIn=overnight&&previousRows.some(r=>r.reportPunch==='IN'||String(r.punch||'').toUpperCase()==='IN'||(r.reportPairStatus==='SINGLE_PUNCH'&&lmAttTime(r)>='20:00'))&&!previousRows.some(r=>r.reportPunch==='OUT'||String(r.punch||'').toUpperCase()==='OUT');
   if(!sameDayIn&&!overnightIn)throw Error(hrText('لا يمكن إضافة انصراف دون حضور سابق مطابق في نفس اليوم أو وردية ليلية معتمدة في اليوم السابق.','Checkout requires a matching prior check-in or an approved overnight shift on the previous day.'));
  }
  if(!await lmDialog(hrText('تأكيد حفظ البصمة اليدوية؟ سيتم تسجيل السبب والمسؤول ولا يمكن تعديل السجل.','Confirm immutable manual punch with audit?'),true))return;
  const ref=db.ref('manual_attendance_punches').push();await ref.set({code,date,time,punchType,reason,source:'MANUAL_ADMIN',actorCode:'778',actorUid:portalAuth.currentUser.uid,workstationIP:await lmAuditWorkstation(),createdAt:firebase.database.ServerValue.TIMESTAMP});
  document.getElementById('lm-manual-overlay')?.remove();await lmAttLoad();await lmDialog(hrText('تم حفظ البصمة اليدوية وإعادة تحميل التقرير','Manual punch saved; report refreshed'));
 }catch(err){status.textContent=hrText('تعذر الحفظ: ','Save failed: ')+(err.message||err.code);}finally{btn.disabled=false;}
}
function lmPunchExclusionKey(r){return encodeURIComponent(String(r.code)+'|'+lmAttDate(r)+'T'+(lmAttTime(r).length===5?lmAttTime(r)+':00':lmAttTime(r))).replace(/\./g,'%2E');}
function lmPunchExcluded(r, exclusions){return ['device','manual'].includes(r.origin)&&!!exclusions[lmPunchExclusionKey(r)];}
async function lmExcludePunchOpen(){
 if(!portalIsAdmin()||String(currentUserData?.code)!=='778'||portalAuth.currentUser?.uid!==PORTAL_ADMIN_UID)return;
 if(!lmAttWorkspace.exclusionsReady)return lmDialog(hrText('تعذر قراءة سجل الاستبعاد','Exclusion ledger unavailable'));
 const rows=lmAttWorkspace.rows.filter(r=>['device','manual'].includes(r.origin));
 if(document.getElementById('lm-exclude-overlay'))return;
 const el=document.createElement('div');el.id='lm-exclude-overlay';el.style.cssText='position:fixed;inset:0;z-index:100002;background:#000b;display:grid;place-items:center';
 el.innerHTML=`<section class="hr-panel" style="padding:24px;width:min(1100px,96vw);max-height:90vh;overflow:auto;background:var(--panel-bg,#102038);color:inherit;border-radius:18px"><div class="flex justify-between items-center mb-4"><h2 class="text-xl font-bold">${hrText('مسح البصمات المحددة','Exclude selected punches')}</h2><button id="lm-exclude-close" class="portal-ghost-btn">✕</button></div><div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4"><label>${hrText('الإدارة','Department')}<select id="ex-dept" class="hr-feature-input w-full"></select></label><label>${hrText('الموظف','Employee')}<select id="ex-emp" class="hr-feature-input w-full"></select></label><label>${hrText('من','From')}<input id="ex-from" type="date" class="hr-feature-input w-full"></label><label>${hrText('إلى','To')}<input id="ex-to" type="date" class="hr-feature-input w-full"></label></div><label><input type="checkbox" id="ex-all"> ${hrText('تحديد كل النتائج','Select all results')}</label><span id="ex-count" class="mx-3"></span><div style="max-height:45vh;overflow:auto"><table class="hr-feature-table w-full"><thead><tr>${['',hrText('الكود','Code'),hrText('الموظف','Employee'),hrText('التاريخ','Date'),hrText('الوقت','Time'),hrText('الحركة','Punch')].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody id="lm-exclude-list"></tbody></table></div><textarea id="lm-exclude-reason" class="hr-feature-input w-full mt-4" placeholder="${hrText('سبب الاستبعاد (8 أحرف على الأقل)','Reason (at least 8 characters)')}"></textarea><button id="lm-exclude-save" class="portal-action-btn px-4 py-2 mt-3">${hrText('تأكيد المسح','Confirm exclusion')}</button></section>`;
 document.body.append(el);const list=el.querySelector('#lm-exclude-list'),dept=el.querySelector('#ex-dept'),emp=el.querySelector('#ex-emp'),from=el.querySelector('#ex-from'),to=el.querySelector('#ex-to'),all=el.querySelector('#ex-all');
 const departments=lmV5DeptGroups();const option=(select,value,label)=>select.add(new Option(label,value));
 option(dept,'',hrText('كل الإدارات','All departments'));departments.forEach(d=>option(dept,d.key,hrText(d.ar||d.en,d.en||d.ar)));
 function employees(){emp.replaceChildren();option(emp,'',hrText('كل الموظفين','All employees'));const d=departments.find(x=>x.key===dept.value);for(const e of allEmployees||[]){const c=String(getEmployeeCode(e)||'').trim();if(c&&(!d||d.codes.has(c)))option(emp,c,c+' — '+lmAttEmployeeName({code:c}));}}
 function render(){list.replaceChildren();all.checked=false;const d=departments.find(x=>x.key===dept.value);let n=0;rows.forEach((r,i)=>{const c=String(r.code),date=lmAttDate(r);if((d&&!d.codes.has(c))||(emp.value&&emp.value!==c)||(from.value&&date<from.value)||(to.value&&date>to.value))return;const tr=document.createElement('tr'),td=tr.insertCell(),cb=document.createElement('input');cb.type='checkbox';cb.value=String(i);td.append(cb);for(const v of [c,lmAttEmployeeName(r),date,lmAttTime(r),lmAttPunchLabel(r)])tr.insertCell().textContent=v;list.append(tr);n++;});el.querySelector('#ex-count').textContent=n+' '+hrText('بصمة','punches');}
 dept.onchange=()=>{employees();render();};emp.onchange=from.onchange=to.onchange=render;all.onchange=()=>list.querySelectorAll('input').forEach(x=>x.checked=all.checked);employees();render();
 el.querySelector('#lm-exclude-close').onclick=()=>el.remove();
 el.querySelector('#lm-exclude-save').onclick=async()=>{const reason=el.querySelector('textarea').value.trim(),chosen=[...list.querySelectorAll('input:checked')].map(x=>rows[Number(x.value)]);if(reason.length<8||!chosen.length)return lmDialog(hrText('حدد بصمة واكتب السبب','Select a punch and enter a reason'));if(!await lmDialog(hrText('تأكيد الاستبعاد من الحسابات؟','Confirm exclusion from calculations?'),true))return;const btn=el.querySelector('#lm-exclude-save');btn.disabled=true;try{const updates={};for(const r of chosen)updates['attendance_punch_exclusions/'+lmPunchExclusionKey(r)]={code:String(r.code),date:lmAttDate(r),time:lmAttTime(r),sourceId:String(r.id),reason,actorCode:'778',actorUid:portalAuth.currentUser.uid,createdAt:firebase.database.ServerValue.TIMESTAMP};await lmAuditAttachIP(updates);await db.ref().update(updates);el.remove();await lmAttLoad();}catch(e){await lmDialog(String(e.message||e));}finally{btn.disabled=false;}};
}
// Session-only normalized attendance cache; always revalidate Firebase before reuse.
let lmAttReadCache=null;
let lmAttHolidayRanges=null, lmAttTemporaryHours=[];
function weeklyRestPlaceholder(plan,date){return ['A','B'].includes(plan?.shift||'A')&&[5,6].includes(new Date(date+'T12:00:00Z').getUTCDay());}
function lmTemporaryHoursRules(records,today){
 const rules=new Map(Object.entries(records).filter(([k,d])=>d.status==='REGISTERED'&&d.documentType==='decision'&&d.temporaryHours?.approved).map(([k,d])=>[k,{...d.temporaryHours,id:k}]));
 const corrections=Object.entries(records).filter(([k,d])=>d.status==='REGISTERED'&&d.temporaryHoursCorrection?.approved&&d.temporaryHoursCorrection.effectiveDate<=today).sort((a,b)=>(Number(a[1].createdAt)||0)-(Number(b[1].createdAt)||0)||a[0].localeCompare(b[0]));
 const seen=new Set();for(const [id,d] of corrections){const c=d.temporaryHoursCorrection,x=rules.get(c.originalId);if(!x||seen.has(c.originalId))continue;seen.add(c.originalId);const oldTo=x.to<c.effectiveDate?x.to:lmV5ShiftAdd(c.effectiveDate,-1);rules.delete(c.originalId);if(x.from<=oldTo)rules.set(c.originalId,{...x,to:oldTo});if(c.action==='replace')rules.set(id,{...x,...c.replacement,id});}return [...rules.values()];
}
async function lmDecisionCorrectHours(key,action,reason,effectiveDate,from,to,start,end){
 const t=hrText;if(!portalIsAdmin())return;
 try{
 const records=(await db.ref('administrative_decisions').once('value')).val()||{},d=records[key],x=d?.temporaryHours,today=essCairoDay(Date.now());
 if(d?.status!=='REGISTERED'||!x?.approved||!reason.trim()||!effectiveDate||effectiveDate!==today||effectiveDate>x.to||!['cancel','replace'].includes(action))throw Error(t('راجع السبب وتاريخ السريان؛ التصحيح من اليوم فقط وقبل انتهاء الفترة','Check reason and effective date; correction starts today before expiry'));
 if(Object.values(records).some(v=>v.status==='REGISTERED'&&v.temporaryHoursCorrection?.originalId===key))throw Error(t('سبق تصحيح القرار','Already corrected'));
 const replacement=action==='replace'?{from,to,start,end,reason:reason.trim()}:null;
 if(replacement&&(!from||!to||from<effectiveDate||from>to||!start||!end||start===end))throw Error(t('راجع المواعيد والفترة البديلة','Check replacement dates and times'));
 if(replacement&&lmTemporaryHoursRules(records,today).some(v=>v.id!==key&&v.from<=to&&v.to>=from&&(v.shift==='ALL'||x.shift==='ALL'||v.shift===x.shift)&&lmTemporaryHoursOverlap(v,x)))throw Error(t('توجد فترة متعارضة','Overlapping period'));
 if(!await lmDialog(t('تأكيد إصدار قرار تصحيحي مستقل اعتبارًا من ','Confirm independent corrective decision effective ')+effectiveDate+' | '+reason,true))return;
 const year=today.slice(0,4),uid=portalAuth.currentUser.uid,ip=await lmAuditWorkstation(),stamp=firebase.database.ServerValue.TIMESTAMP;
 let n=Math.max(0,...Object.values(records).filter(v=>v.year===year).map(v=>Number(v.number)||0)),saved;
 for(let i=0;i<20;i++){const number=String(++n),id=year+'-'+number,record={number,year,issued:today,title:t('تصحيح مواعيد العمل — ','Working hours correction — ')+key,body:reason.trim()+(replacement?' | '+from+' → '+to+' | '+start+'–'+end:''),authority:d.authority||'',documentType:'decision',type:'general',status:'REGISTERED',testMode:year==='2026',requiresAcknowledgement:true,createdBy:uid,createdAt:stamp,updatedBy:uid,updatedAt:stamp,workstationIP:ip||'',original:'',from:'',to:'',recitals:'',recall:false,executionEffect:'none',reviewVersion:2,revision:1,temporaryHoursCorrection:{approved:true,originalId:key,action,effectiveDate,reason:reason.trim(),...(replacement?{replacement}:{})}};
 const res=await db.ref('administrative_decisions/'+id).transaction(old=>old===null?{...record,history:{1:record}}:undefined,undefined,false);if(res.committed){saved={id,record:res.snapshot.val()};break;}}
 if(!saved)throw Error('NUMBER_CONFLICT');
 lmAttReadCache=null;await lmDecisionLoad();try{await lmAttAfterShiftSave();await lmDecisionAudit('DECISION_REGISTER',saved.id,saved.record,ip);await lmDecisionDeliver(saved.id,saved.record);}catch(e){await lmDialog(t('تم التسجيل؛ راجع التحديث أو الإرسال: ','Registered; check refresh or delivery: ')+(e.code||e.message));return;}await lmDialog(t('تم تسجيل التصحيح رقم ','Correction registered: ')+saved.id);
 }catch(e){await lmDialog(t('تعذر التصحيح: ','Correction failed: ')+(e.code||e.message));}
}

function lmTemporaryHoursMatches(r,emp,code){
 if(r.scope==='ALL')return true;
 if(r.scope==='DEPARTMENTS')return !!emp&&Array.isArray(r.departments)&&r.departments.includes(lmV5ShiftDept(emp));
 return (r.codes||[]).includes(String(code));
}
function lmTemporaryHoursOverlap(a,b){
 if(a.scope==='ALL'||b.scope==='ALL')return true;
 if(a.scope==='DEPARTMENTS'&&b.scope==='DEPARTMENTS')return (a.departments||[]).some(d=>(b.departments||[]).includes(d));
 return allEmployees.some(e=>lmTemporaryHoursMatches(a,e,getEmployeeCode(e))&&lmTemporaryHoursMatches(b,e,getEmployeeCode(e)))||(a.scope!=='DEPARTMENTS'&&b.scope!=='DEPARTMENTS'&&(a.codes||[]).some(c=>(b.codes||[]).includes(c)));
}
function lmTemporaryHoursFor(rules,code,date,shift,emp){return rules.find(r=>r.from<=date&&date<=r.to&&lmTemporaryHoursMatches(r,emp,code)&&(r.shift==='ALL'||r.shift===shift))||null;}
function lmDecisionCorrectionRanges(records,today){
 const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
 const ranges=new Map(Object.entries(records||{}).filter(([,d])=>d?.type==='holiday'&&d.status==='REGISTERED'&&valid(d.from)&&valid(d.to)&&d.from<=d.to).map(([k,d])=>[k,{from:d.from,to:d.to}]));
 const changes=Object.entries(records||{}).filter(([,d])=>d?.status==='REGISTERED'&&d.documentType==='decision'&&d.holidayCorrection?.approved===true&&valid(d.holidayCorrection.effectiveDate)&&d.holidayCorrection.effectiveDate<=today).sort((a,b)=>(Number(a[1].createdAt)||0)-(Number(b[1].createdAt)||0)||a[0].localeCompare(b[0]));
 const used=new Set();
 for(const [,d] of changes){const c=d.holidayCorrection;if(!ranges.has(c.originalId)||used.has(c.originalId))continue;if(c.action==='cancel'){ranges.delete(c.originalId);used.add(c.originalId);}else if(c.action==='replace'&&valid(c.from)&&valid(c.to)&&c.from<=c.to){ranges.set(c.originalId,{from:c.from,to:c.to});used.add(c.originalId);}}
 return [...ranges.values()];
}
function lmHolidayRanges(records){return lmDecisionCorrectionRanges(records,essCairoDay(Date.now()));}
function lmIsHoliday(date,ranges){return !!ranges?.some(d=>d.from<=date&&date<=d.to);}

function lmApprovedLeaveOverlay(plans,exceptions,leaves){
 const p={...plans},e={...exceptions};
 for(const [code,requests] of Object.entries(leaves||{}))for(const r of Object.values(requests||{})){
 if(r?.status!=='Approved'||!lmV5ShiftDay(r.startDate)||!lmV5ShiftDay(r.endDate)||r.startDate>r.endDate)continue;
 for(let day=r.startDate;day<=r.endDate;day=lmV5ShiftAdd(day,1)){
 const key=lmV5ShiftKey(code,day),base=p[key];
 p[key]={...(base||{code,date:day,shift:'A',pattern:'short',defaulted:true}),kind:'LEAVE',cancelled:false};
 if(e[key]?.kind==='CANCEL')delete e[key];
 }
 }
 return {plans:p,exceptions:e};
}
function lmAttRebuildCalendar(uniqueRows){
 const exceptionRows=Object.entries(lmAttWorkspace.shiftExceptions||{}).filter(([key,e])=>e&&e.code&&e.date&&['CANCEL','CANCEL_REST','REST','RECALL'].includes(String(e.kind||''))).map(([key,e])=>({id:'exception:'+key,code:String(e.code),date:String(e.date),time:'',origin:'exception',status:'EXCEPTION',exceptionKind:String(e.kind),exceptionReason:String(e.reason||''),reportWorkday:String(e.date)}));

 lmAttWorkspace.rows=uniqueRows.concat(exceptionRows);
 lmAttClassify();
 const observed=new Set(uniqueRows.filter(r=>['device','manual','ess'].includes(r.origin)).map(r=>String(r.code)+'|'+String(r.reportWorkday||lmAttDate(r))));
 const exceptionKeys=new Set(exceptionRows.map(r=>String(r.code)+'|'+String(r.date)));
 const scheduleRows=Object.entries(lmAttWorkspace.shiftPlans||{}).filter(([key,p])=>p&&p.code&&p.date)
  .filter(([key,p])=>!observed.has(String(p.code)+'|'+String(p.date))&&!exceptionKeys.has(String(p.code)+'|'+String(p.date)))
  .map(([key,p])=>({id:'schedule:'+key,code:String(p.code),date:String(p.date),time:'',origin:'schedule',status:'SCHEDULED',scheduleShift:String(p.shift||''),schedulePattern:String(p.pattern||''),scheduleKind:String(p.kind||'WORK'),reportWorkday:String(p.date)}));

 lmAttWorkspace.rows=lmAttWorkspace.rows.concat(scheduleRows).sort((a,b)=>lmAttStamp(b)-lmAttStamp(a));
}
async function lmAttAfterShiftSave(){
 lmAttReadCache=null;
 if(!document.getElementById('lm-att-table'))return;
 // Wait for an in-flight read before fetching the newly committed plans.
 while(lmAttWorkspace.loading)await new Promise(resolve=>setTimeout(resolve,50));
 await lmAttLoad();
}
function lmUnifiedEssPunchRows(data){
 const rows=[];
 for(const [code,requests] of Object.entries(data||{})){
  if(!/^\d+$/.test(code)||!requests||typeof requests!=='object')continue;
  for(const [id,r] of Object.entries(requests)){
   if(!r||typeof r!=='object'||String(r.code)!==code||!/^[-\w]+$/.test(id)||!['IN','OUT'].includes(r.punchType))continue;
   rows.push({id,code,date:r.clientDate,time:r.clientTime,punch:r.punchType,status:r.verificationStatus||'PENDING_REVIEW',origin:'ess',location:r.location||null,createdAt:r.createdAt,missionId:r.missionId||null});
  }
 }
 return rows;
}
async function lmAttLoad(){
 const el=document.getElementById('lm-att-table');if(!el||lmAttWorkspace.loading)return;
 if(!portalIsAdmin()){el.textContent=hrText('غير مصرح بعرض السجلات','Not authorized');return;}
 lmAttWorkspace.loading=true;el.textContent=hrText('جاري قراءة سجلات Firebase','Reading Firebase records');
 const rows=[],errors=[];lmAttWorkspace.exclusionsReady=false;lmAttHolidayRanges=null;
 const cacheUid=portalAuth.currentUser?.uid;let cacheSignature=null;
 const add=(r)=>{if(r&&typeof r==='object')rows.push(r)};
 try{
  const jobs=[['attendance_requests','ess'],['hr_imports/attendance','imports'],['shift_plans','plans'],['shift_exceptions','exceptions'],['manual_attendance_punches','manual'],['attendance_punch_exclusions','exclusions'],['leave_requests','leaves'],['mission_requests','missions'],['administrative_decisions','holidays']];
  const results=await Promise.allSettled(jobs.map(([path])=>db.ref(path).once('value')));
  lmAttWorkspace.missions=results[jobs.findIndex(x=>x[1]==='missions')]?.value?.val()||{};
  const holidayResult=results[jobs.length-1];lmAttTemporaryHours=[];if(holidayResult.status==='fulfilled'){const records=holidayResult.value.val()||{};lmAttHolidayRanges=lmHolidayRanges(records);lmAttTemporaryHours=lmTemporaryHoursRules(records,essCairoDay(Date.now()));}
  if(cacheUid&&results.every(res=>res.status==='fulfilled')){
   cacheSignature=JSON.stringify(results.map(res=>res.value.val()));
   if(lmAttReadCache?.uid===cacheUid&&lmAttReadCache.signature===cacheSignature){
    const cached=lmAttReadCache;
    lmAttWorkspace.rows=cached.rows.map(r=>({...r}));lmAttWorkspace.shiftPlans=JSON.parse(cached.plans);lmAttWorkspace.shiftExceptions=JSON.parse(cached.exceptions);lmAttWorkspace.exclusions=JSON.parse(cached.exclusions);lmAttWorkspace.shiftPlansLoaded=true;lmAttWorkspace.exclusionsReady=true;try{await lmPublishManagerAttendance();}catch(e){errors.push('manager_attendance_results: '+(e.code||e.message));}lmAttWorkspace.loading=false;lmAttFilter();if(errors.length){const warn=document.getElementById('lm-att-count');if(warn)warn.textContent=errors.join(', ');}return;
   }
  }
  lmAttReadCache=null;
  results.forEach((res,i)=>{
   const [path,kind]=jobs[i];if(res.status!=='fulfilled'){errors.push(path);return;}
   const val=res.value.val()||{};
   if(kind==='leaves')return;
   if(kind==='missions'){lmAttWorkspace.missions=val;return;}
   if(kind==='exclusions'){lmAttWorkspace.exclusions=val;lmAttWorkspace.exclusionsReady=true;return;}
   if(kind==='plans'){lmAttWorkspace.shiftPlans=val;lmAttWorkspace.shiftPlansLoaded=true;return;}
   if(kind==='exceptions'){lmAttWorkspace.shiftExceptions=val;return;}
   if(kind==='manual')Object.entries(val).forEach(([id,r])=>{if(r&&r.code&&r.date&&r.time)add({id,code:String(r.code),date:r.date,time:r.time,timestamp:r.date+'T'+(r.time.length===5?r.time+':00':r.time),punch:r.punchType,status:'MANUAL',origin:'manual',createdAt:r.createdAt,manualReason:r.reason});});
   if(kind==='ess')lmUnifiedEssPunchRows(val).forEach(add);
   if(kind==='approved')Object.entries(val).forEach(([id,r])=>{if(!val||typeof r!=='object')return; /* Approved ledger is an approval of an ESS request, not a second punch. */});
   if(kind==='imports')Object.entries(lmClockEffectiveImports(val)).forEach(([batchId,batch])=>Object.entries(batch?.records||{}).forEach(([i,r])=>{if(!r||typeof r!=='object')return;const source=String(r.source||'').toLowerCase();add({id:batchId+':'+i,code:String(r.code||''),date:String(r.timestamp||'').slice(0,10),timestamp:r.timestamp,punch:r.type,status:'IMPORTED',origin:/zkteco|device|finger|zk|[1-4]/.test(source)?'device':'unknown',device:/^[1-4]$/.test(source)?source:'',createdAt:Date.parse(String(r.timestamp||''))||0});}));
  });
  const lr=results[jobs.findIndex(x=>x[1]==='leaves')];if(lr?.status==='fulfilled'){const overlay=lmApprovedLeaveOverlay(lmAttWorkspace.shiftPlans,lmAttWorkspace.shiftExceptions,lr.value.val());lmAttWorkspace.shiftPlans=overlay.plans;lmAttWorkspace.shiftExceptions=overlay.exceptions;}
 }catch(e){errors.push(e.message||'read failed')}
 const seenPunches=new Set();
 const uniqueRows=rows.filter(r=>{if(lmPunchExcluded(r,lmAttWorkspace.exclusions||{}))return false;if(r.origin!=='device')return true;const key=String(r.code)+'|'+String(r.timestamp||r.date+' '+r.time);if(seenPunches.has(key))return false;seenPunches.add(key);return true;});
 lmAttRebuildCalendar(uniqueRows);
 if(!errors.length&&portalIsAdmin()){
  try{
   const evidence={};
   for(const row of lmAttSharedEvidence(lmAttWorkspace.rows)){
    if(!evidence[row.code])evidence[row.code]={};
    evidence[row.code][row.date]={punches:row.punches};
   }
   await db.ref('attendance_evidence').set(evidence);


  }catch(e){errors.push('attendance_evidence: '+(e.code||e.message));}
 }
 if(errors.every(x=>x.startsWith('attendance_evidence:'))&&portalIsAdmin()){
  try{await lmPublishManagerAttendance();}catch(e){errors.push('manager_attendance_results: '+(e.code||e.message));}
 }
 lmAttWorkspace.loading=false;
 if(!errors.length&&cacheSignature!==null&&cacheUid===portalAuth.currentUser?.uid){lmAttReadCache={uid:cacheUid,signature:cacheSignature,rows:lmAttWorkspace.rows.map(r=>({...r})),plans:JSON.stringify(lmAttWorkspace.shiftPlans||{}),exceptions:JSON.stringify(lmAttWorkspace.shiftExceptions||{}),exclusions:JSON.stringify(lmAttWorkspace.exclusions||{})};}
 const warn=document.getElementById('lm-att-count');lmAttFilter();
 if(warn&&errors.length)warn.textContent=hrText('تعذر قراءة أو نشر بعض المصادر: ','Some sources could not be read or published: ')+errors.join(', ');
}// Derived attendance evidence, separate from payroll calculations.
function lmAttSharedEvidence(rows){
 const groups=new Map();
 for(const r of rows){
  if(!['device','manual'].includes(r.origin)&&!(r.origin==='ess'&&r.status==='APPROVED'))continue;
  const code=String(r.code||''),date=r.reportWorkday||lmAttDate(r),time=lmAttTime(r),stamp=lmAttDate(r)+'T'+time;
  if(!/^\d+$/.test(code)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(stamp)))continue;
  const key=code+'|'+date;if(!groups.has(key))groups.set(key,new Map());
  const g=groups.get(key);if(!g.has(stamp))g.set(stamp,{stamp,source:r.origin,punch:r.reportPunch||r.punch||'',id:String(r.id||'')});
 }
 return [...groups].map(([key,g])=>{const [code,date]=key.split('|');return {code,date,punches:[...g.values()].sort((a,b)=>a.stamp.localeCompare(b.stamp))};});
}
function lmAttClassify(){
 const plans=lmAttWorkspace.shiftPlans||{},groups=new Map();
 const dayBefore=d=>{const dt=new Date(d+'T12:00:00Z');if(!Number.isFinite(dt.getTime()))return '';dt.setUTCDate(dt.getUTCDate()-1);return dt.toISOString().slice(0,10);};
 const securityDays=new Map(),securityPairs=new Map();
 const isSecurity=p=>String(p?.shift||'').toUpperCase()==='D'&&String(p?.pattern||'').toLowerCase()==='security'&&!p.cancelled&&p.kind!=='LEAVE';
 for(const r of lmAttWorkspace.rows){
  if(!['device','manual'].includes(r.origin)&&!(r.origin==='ess'&&r.status==='APPROVED'))continue;
  const code=String(r.code||'').trim(),date=lmAttDate(r),p=plans[lmV5ShiftKey(code,date)];
  if(!isSecurity(p)||(lmAttWorkspace.shiftExceptions||{})[lmV5ShiftKey(code,date)])continue;
  const stamp=Date.parse(date+'T'+lmAttTime(r));if(!Number.isFinite(stamp))continue;
  const key=code+'|'+date;if(!securityDays.has(key))securityDays.set(key,new Set());securityDays.get(key).add(stamp);
 }
 // Only unambiguous adjacent single-timestamp days; never consume a punch twice.
 for(const [key,times] of securityDays){
  const [code,date]=key.split('|'),prev=dayBefore(date),next=lmV5ShiftAdd(date,1),nextKey=code+'|'+next;
  const following=securityDays.get(nextKey);
  if(times.size!==1||following?.size!==1||securityDays.has(code+'|'+prev)||securityDays.has(code+'|'+lmV5ShiftAdd(next,1)))continue;
  const first=[...times][0],last=[...following][0];
  if(last<=first||last-first>26*3600000)continue;
  securityPairs.set(key,date);securityPairs.set(nextKey,date);
 }
 for(const r of lmAttWorkspace.rows){
  r.reportPunch='';r.reportWorkday=lmAttDate(r);r.reportPairStatus='';
  if(r.origin==='exception'){r.reportPairStatus='EXCEPTION';continue;}
  if(r.origin==='schedule'){r.reportPairStatus='NO_PUNCH';continue;}
  const code=String(r.code||'').trim(),date=lmAttDate(r),time=lmAttTime(r),stamp=Date.parse(date+'T'+time);
  if(!code||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{1,2}:\d{2}/.test(time)||!Number.isFinite(stamp)){r.reportPairStatus='INVALID_TIME';continue;}
  let workday=date;
  const previous=dayBefore(date),previousPlan=plans[lmV5ShiftKey(code,previous)];
  const previousShift=String(previousPlan?.shift||'').toUpperCase(),previousPattern=String(previousPlan?.pattern||'').toLowerCase();
  const overnight=previousPlan?.kind==='WORK'&&!previousPlan?.cancelled&&(previousPattern==='night'&&['B','C','D'].includes(previousShift)||previousShift==='D'&&previousPattern==='security');
  const currentPlan=plans[lmV5ShiftKey(code,date)];
  const securityPrevious=previousShift==='D'&&previousPattern==='security'&&!previousPlan.cancelled;
  const securityCurrent=String(currentPlan?.shift||'').toUpperCase()==='D'&&String(currentPlan?.pattern||'').toLowerCase()==='security';
  // A saved rotation anchor determines the work slot, including legacy plan kinds.
  const securityWork=p=>p?.rotationAnchor?lmSecurityRotation(p.rotationAnchor,p.date).kind==='WORK':p?.kind==='WORK';
  if(securityPrevious&&securityWork(previousPlan)&&(!securityCurrent||!securityWork(currentPlan))&&Number(time.slice(0,2))<12)workday=previous;
  else if(!securityPrevious&&overnight&&Number(time.slice(0,2))<12)workday=previous;
  if(securityPairs.has(code+'|'+date))workday=securityPairs.get(code+'|'+date);
  r.reportWorkday=workday;
  const key=code+'|'+workday;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({r,stamp});
 }
 for(const group of groups.values()){
  group.sort((a,b)=>a.stamp-b.stamp);
  const distinct=[];for(const x of group){if(!distinct.length||distinct[distinct.length-1].stamp!==x.stamp)distinct.push(x);}
  if(distinct.length===1){for(const x of group)x.r.reportPairStatus='SINGLE_PUNCH';continue;}
  const first=distinct[0].stamp,last=distinct[distinct.length-1].stamp;
  const p=plans[lmV5ShiftKey(group[0].r.code,group[0].r.reportWorkday)];
  if(last-first>(p?.shift==='D'&&p?.pattern==='security'?26:20)*3600000){for(const x of group)x.r.reportPairStatus='REVIEW_REQUIRED';continue;}
  for(const x of group){x.r.reportPairStatus='PAIRED';x.r.reportPunch=x.stamp===first?'IN':x.stamp===last?'OUT':'INTERMEDIATE';}
 } 
}function lmAttPunchLabel(r){if(r.origin==='exception')return lmAttExceptionLabel(r.exceptionKind);if(r.origin==='schedule')return hrText('يوم مجدول بلا بصمة','Scheduled day — no punch');const v=r.reportPunch||'';return v==='IN'?hrText('حضور','Check-in'):v==='OUT'?hrText('انصراف','Check-out'):v==='INTERMEDIATE'?hrText('بصمة وسطية','Intermediate'):r.reportPairStatus==='SINGLE_PUNCH'?hrText('بصمة واحدة — مراجعة','Single punch — review'):r.reportPairStatus==='REVIEW_REQUIRED'?hrText('تحتاج مراجعة','Review required'):hrText('غير محدد','Unclassified');}
function lmAttExceptionLabel(kind){const labels={CANCEL:['إلغاء يوم عمل','Cancelled workday'],CANCEL_REST:['استدعاء من الراحة','Rest-day recall'],REST:['راحة استثنائية','Exceptional rest'],RECALL:['استدعاء للعمل','Recall to work']};const v=labels[kind];return v?hrText(v[0],v[1]):hrText('إجراء خاص','Exception');}
function lmAttEmployeeName(r){return lmBilingualName(r.code,r.name||'');}
function lmAttFiltered(){const code=document.getElementById('lm-att-code')?.value.trim()||'',from=document.getElementById('lm-att-from')?.value||'',to=document.getElementById('lm-att-to')?.value||'',src=document.getElementById('lm-att-source')?.value||'all',dept=document.getElementById('lm-att-dept')?.value||'';const selected=lmV5DeptGroups().find(d=>d.key===dept);return lmAttWorkspace.rows.filter(r=>{const date=r.reportWorkday||lmAttDate(r);if(lmAttWorkspace.mode==='today'&&date!==new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()) )return false;return (!selected||selected.codes.has(String(r.code||'')))&&(!code||String(r.code||'').includes(code))&&(!from||(date&&date>=from))&&(!to||(date&&date<=to))&&(src==='all'||r.origin===src)});}
function lmAttMapLink(r){
 const loc=r&&r.location;
 if(!loc||loc.lat===null||loc.lng===null||loc.lat===undefined||loc.lng===undefined)return '—';
 const lat=Number(loc.lat),lng=Number(loc.lng);
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return '—';
 const label=hrText('فتح موقع البصمة في خرائط جوجل','Open punch location in Google Maps');
 return '<a href="https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(lat+','+lng)+'" target="_blank" rel="noopener noreferrer" title="'+lmAttSafe(label)+'" aria-label="'+lmAttSafe(label)+'" class="inline-flex items-center gap-1 text-sky-300 hover:text-sky-100">📍 '+hrText('الخريطة','Map')+'</a>';
}
let lmAttFiltersOpen=false;
function lmAttShowFilters(){
 const el=document.getElementById('lm-att-filters');if(!el)return;
 lmAttFiltersOpen=!lmAttFiltersOpen;
 el.style.display=lmAttFiltersOpen?'grid':'none';
 const btn=document.getElementById('lm-att-toggle-filters');
 if(btn){btn.setAttribute('aria-expanded',String(lmAttFiltersOpen));btn.textContent=lmAttFiltersOpen?hrText('إخفاء الفلاتر','Hide filters'):hrText('فلاتر التقرير','Report filters');}
 if(lmAttFiltersOpen){el.scrollIntoView({behavior:'smooth',block:'nearest'});}
}
let lmAttFilterTimer;function lmAttDebouncedFilter(){clearTimeout(lmAttFilterTimer);lmAttFilterTimer=setTimeout(()=>lmAttFilter(),350);}
function lmAttResetFilters(){for(const id of ['lm-att-dept','lm-att-code','lm-att-from','lm-att-to']){const el=document.getElementById(id);if(el)el.value='';}const source=document.getElementById('lm-att-source');if(source)source.value='all';lmAttFilter();}
// Phase 1: read-only verified work-hour preview. No Firebase or payroll writes.
// Actual ZKTeco punches + saved shift plans; read-only, no payroll/Firebase writes.
// Duplicate imports are deduplicated by employee + exact timestamp.
function lmUnifiedShiftOvertime(shift,pattern,date,first,last){
 const next=lmV5ShiftAdd(date,1),night=shift!=='A'&&pattern==='night',d=night?next:date;
 const overlap=(a,b)=>Math.max(0,Math.min(last,Date.parse(d+'T'+b+':00'))-Math.max(first,Date.parse(d+'T'+a+':00')))/3600000;
 const round=n=>Math.round(n*100)/100;
 const dayOt=round(night?overlap('06:00','09:00'):overlap('17:00','18:00'));
 const nightOt=round(night?overlap('05:00','06:00'):overlap('18:00','21:00'));
 return {dayOt,nightOt,restOt:0,ot:round(dayOt+nightOt)};
}
// Read-only extension preview. Never creates a raw punch or posts payroll.
function lmAttExtensionPreview(rows,plans,exceptions){
 const byCode=new Map(),out=new Map();
 for(const r of rows){if(!['device','manual'].includes(r.origin)&&!(r.origin==='ess'&&r.status==='APPROVED'))continue;
 const ms=Date.parse(lmAttDate(r)+'T'+lmAttTime(r));if(!Number.isFinite(ms))continue;
 const code=String(r.code);if(!byCode.has(code))byCode.set(code,new Set());byCode.get(code).add(ms);}
 for(const p of Object.values(plans)){
 const e=p?.extension;if(!e||e.status!=='APPROVED_REGISTRATION'||p.kind!=='WORK'||p.cancelled||!['A','B','C','D'].includes(p.shift)||!['short','long','night','security'].includes(p.pattern))continue;
 const code=String(p.code),date=p.date,next=lmV5ShiftAdd(date,1),overnight=['night','security'].includes(p.pattern),targetDate=overnight?next:date,baseKey=code+'|'+date,targetKey=code+'|'+targetDate;
 const start=Date.parse(date+'T'+(p.pattern==='night'?'21:00':'09:00')+':00'),boundary=Date.parse(e.normalEnd||targetDate+'T'+(overnight?'09:00':p.pattern==='long'?'21:00':'16:00')),end=Date.parse(e.endDate+'T'+e.endTime);
 const target=overnight?plans[lmV5ShiftKey(code,next)]:null;
 if(!Number.isFinite(end)||!Number.isFinite(boundary)||end<=boundary||end>Date.parse(targetDate+'T'+(overnight?'21:00':'23:59:59'))||exceptions[lmV5ShiftKey(code,date)]||(overnight&&exceptions[lmV5ShiftKey(code,next)])||target?.cancelled||target?.extension||target?.kind==='LEAVE')continue;
 const all=[...(byCode.get(code)||[])].sort((a,b)=>a-b);
 const punches=all.filter(t=>t>=start-3600000&&t<=end);
 if(punches.length<2||punches[0]>start+3600000||punches.at(-1)<=boundary)continue;
 const middle=punches.slice(1,-1);if(middle.some(t=>Math.abs(t-boundary)>30*60000))continue;
 // Multiple boundary punches are retained as evidence, not counted as extra work.
 const baseEnd=middle[0]??boundary,extensionStart=middle.at(-1)??baseEnd,finish=punches.at(-1);
 // Do not replace a separate later work session in the daily table.
 if(all.some(t=>t>end&&t<Date.parse(targetDate+'T'+(overnight?'20:00':'23:59:59'))))continue;
 if(baseEnd<=punches[0]||extensionStart>=finish)continue;
 if(rows.some(r=>String(r.code)===code&&r.origin==='ess'&&r.status!=='APPROVED'&&[date,next].includes(lmAttDate(r))))continue;
 const round=n=>Math.round(n*100)/100,dayEnd=Date.parse(targetDate+'T18:00:00');
 const dayOt=round(Math.max(0,Math.min(finish,dayEnd)-extensionStart)/3600000),nightOt=round(Math.max(0,finish-Math.max(extensionStart,dayEnd))/3600000);
 const base=p.shift==='D'?{dayOt:0,nightOt:0,restOt:0,ot:0}:lmUnifiedShiftOvertime(p.shift,p.pattern,date,punches[0],baseEnd);
 if(out.has(baseKey)||out.has(targetKey))continue;
 if(!overnight){out.set(baseKey,{first:punches[0],last:finish,workedMs:baseEnd-punches[0]+finish-extensionStart,dayOt:round(base.dayOt+dayOt),nightOt:round(base.nightOt+nightOt),ot:round(base.ot+dayOt+nightOt),extension:e,base:false,shift:p.shift});continue;}
 out.set(baseKey,{first:punches[0],last:baseEnd,...base,extension:e,base:true,shift:p.shift});
 out.set(targetKey,{first:extensionStart,last:finish,dayOt,nightOt,restOt:0,ot:round(dayOt+nightOt),extension:e,base:false,shift:p.shift});
 }
 return out;
}
function lmMissionOutsidePunch(r){
 if(r.origin==='device')return false;
 if(r.origin!=='ess'||!r.location||r.location.lat==null||r.location.lng==null)return null;
 const lat=Number(r.location.lat),lng=Number(r.location.lng);
 if(!Number.isFinite(lat)||!Number.isFinite(lng))return null;
 const rad=Math.PI/180,a=Math.sin((lat-30.235154)*rad/2)**2+Math.cos(lat*rad)*Math.cos(30.235154*rad)*Math.sin((lng-31.743997)*rad/2)**2;
 return 6371000*2*Math.asin(Math.min(1,Math.sqrt(a)))>75;
}
function lmAttWorkHourRows(rows,holidays=null){
 const groups=new Map(),results=[];
 for(const r of rows){
  const code=String(r.code||'').trim(),date=String(r.reportWorkday||lmAttDate(r)||'');
  if(!code||!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;
  const key=code+'|'+date;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);
 }
 for(const [code,records] of Object.entries(lmAttWorkspace.missions||{})){
  for(const m of Object.values(records||{})){
   if(m?.status!=='Approved'||m.hrApproved!==true||!/^\d{4}-\d{2}-\d{2}$/.test(m.date||''))continue;
   const key=code+'|'+m.date;
   if(!groups.has(key))groups.set(key,[]);
  }
 }
 const round=n=>Math.round(n*100)/100;
 const weekday=date=>new Date(date+'T12:00:00Z').getUTCDay();
 for(const [key,items] of groups){
  const [code,date]=key.split('|'),savedPlan=(lmAttWorkspace.shiftPlans||{})[lmV5ShiftKey(code,date)];
  const exception=(lmAttWorkspace.shiftExceptions||{})[lmV5ShiftKey(code,date)];
  const plan=savedPlan?{...savedPlan,...(savedPlan.shift==='D'&&savedPlan.pattern==='security'&&savedPlan.rotationAnchor&&['WORK','REST'].includes(savedPlan.kind)?{kind:lmSecurityRotation(savedPlan.rotationAnchor,date).kind}:{})}:{code,date,shift:'A',pattern:'short',kind:'WORK',defaulted:true};
  const shift=String(plan.shift||'').toUpperCase(),pattern=String(plan.pattern||'').toLowerCase();
  const times=items.filter(r=>r.origin==='device'||r.origin==='manual'||r.status==='APPROVED').map(r=>({stamp:Date.parse(lmAttDate(r)+'T'+lmAttTime(r)),r})).filter(x=>Number.isFinite(x.stamp)).sort((a,b)=>a.stamp-b.stamp);
  const distinct=times.filter((x,i)=>!i||x.stamp!==times[i-1].stamp);
  let hours=null,ot=null,dayOt=null,nightOt=null,restOt=null,reason='',status='REVIEW';
  const isRestRecall=!!(exception&&['RECALL','CANCEL_REST'].includes(String(exception.kind||'').toUpperCase()));
  const weeklyRest=['A','B'].includes(shift)&&[5,6].includes(weekday(date));
  const holiday=['A','B','C'].includes(shift)&&lmIsHoliday(date,holidays);
  const isRestDay=weeklyRest||isRestRecall||holiday;
  const maxHours=shift==='D'&&pattern==='security'?26:20;
  if(holiday&&!distinct.length&&!items.some(r=>r.origin==='ess'&&r.status!=='APPROVED')){reason='OFFICIAL_HOLIDAY';status='HOLIDAY';}
  else if(exception&&exception.kind==='CANCEL'){reason='EXCEPTION_CANCEL';status='CANCELLED';}
  else if(plan.cancelled){reason='CANCELLED_SHIFT';status='CANCELLED';}
  else if(items.some(r=>r.origin==='ess'&&r.status!=='APPROVED')){reason='PENDING_ESS_REVIEW';status='PENDING_REVIEW';}
  else if(isRestDay){
   if(distinct.length<2){reason=distinct.length?'SINGLE_PUNCH':'PROTECTED_REST';status=distinct.length?'SINGLE_PUNCH':'REST';}
   else{
    const first=distinct[0].stamp,last=distinct[distinct.length-1].stamp,ms=last-first;
    if(ms<=0||ms>maxHours*3600000){reason='AMBIGUOUS_DURATION';status='REVIEW';}
    else{hours=round(ms/3600000);dayOt=0;nightOt=0;restOt=hours;ot=hours;reason=isRestRecall?'REST_RECALL_OVERTIME':'';status=holiday?'HOLIDAY_OVERTIME':isRestRecall?'REST_RECALL_OVERTIME':'WEEKLY_REST_OVERTIME';}
   }
  }else if(plan.kind==='REST'||plan.kind==='LEAVE'){reason='PROTECTED_'+plan.kind;status=plan.kind;}
  else if(plan.kind!=='WORK'){reason='NO_ACTIVE_SHIFT_PLAN';status='NO_ACTIVE_SHIFT_PLAN';}
  else if(distinct.length<2){reason=distinct.length?'SINGLE_PUNCH':'NO_PUNCH';status=distinct.length?'SINGLE_PUNCH':'NO_PUNCH';}
  else{
   const first=distinct[0].stamp,last=distinct[distinct.length-1].stamp,ms=last-first;
   if(ms<=0||ms>maxHours*3600000){reason='AMBIGUOUS_DURATION';status='REVIEW';}
   else{
    hours=round(ms/3600000);
    if(items.some(r=>r.origin==='ess'&&r.status!=='APPROVED')){reason='PENDING_ESS_REVIEW';status='PENDING_REVIEW';}
    else if(['A','B','C'].includes(shift)){
     ({dayOt,nightOt,restOt,ot}=lmUnifiedShiftOvertime(shift,pattern,date,first,last));status='CALCULATED_'+shift;
    }
    else if(shift==='D'&&pattern==='security'){reason='SECURITY_SETTLEMENT_PENDING';status='CALCULATED_D';}
    else{reason='SHIFT_D_POLICY_REQUIRED';status='SHIFT_D_POLICY_REQUIRED';}
   }
  }
  const missions=Object.values((lmAttWorkspace.missions||{})[code]||{}).filter(m=>m?.date===date&&m.status==='Approved'&&m.hrApproved===true);
  if(missions.length){
   const last=distinct[distinct.length-1],outside=last?lmMissionOutsidePunch(last.r):null;
   if(distinct.length<2||outside===null||items.some(r=>r.origin==='ess'&&r.status!=='APPROVED'&&r.status!=='REJECTED')){
    hours=ot=dayOt=nightOt=restOt=null;reason='MISSION_ATTENDANCE_REVIEW';status='PENDING_REVIEW';
   }else if(outside&&hours!==null&&ot!==null){
    ot=dayOt=nightOt=restOt=0;
   }
  }
  results.push({code,date,shift,pattern,defaulted:!!plan.defaulted,hours,ot,dayOt,nightOt,restOt,reason,status,restRecall:isRestRecall,sourceIds:[...new Set(items.map(r=>r.id).filter(Boolean))]});
 }
 return results.sort((a,b)=>a.date.localeCompare(b.date)||a.code.localeCompare(b.code));
}function lmAttShiftCCyclePreview(code){
 try{
  if(!code||typeof LactoPayrollCycle==='undefined'||typeof LactoShiftEngine==='undefined')return null;
  const month=String(lmPayrollState?.month||'');
  if(!/^\d{4}-\d{2}$/.test(month))return null;
  const period=LactoPayrollCycle.schedule(month,lmSafeCycleSettings());
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const through=today<period.lastAttendanceDate?today:period.lastAttendanceDate;
  const plans=lmAttWorkspace.shiftPlans||{},exceptions=lmAttWorkspace.shiftExceptions||{};
  const allDaily=lmAttWorkHourRows(lmAttWorkspace.rows||[]).filter(x=>String(x.code)===String(code));
  const dailyByDate=new Map(allDaily.map(x=>[x.date,x]));
  const records=[];let planDays=0,missingPlans=0,reviewDays=0;
  for(let ms=Date.parse(period.start+'T12:00:00Z');ms<=Date.parse(through+'T12:00:00Z');ms+=86400000){
   const date=new Date(ms).toISOString().slice(0,10),key=lmV5ShiftKey(code,date),plan=plans[key];
   if(!plan||String(plan.shift||'').toUpperCase()!=='C'){missingPlans++;continue;}
   planDays++;
   const ex=exceptions[key],day=dailyByDate.get(date);
   if(ex?.kind==='CANCEL'){
    records.push({id:'cancel:'+date,date,status:'CANCEL_SHIFT'});continue;
   }
   if(plan.kind==='REST'&&!['RECALL','CANCEL_REST'].includes(ex?.kind)){
    records.push({id:'rest:'+date,date,status:'REST'});continue;
   }
   if(plan.kind==='LEAVE'){
    records.push({id:'leave:'+date,date,status:'LEAVE'});continue;
   }
   if(day&&day.hours!==null&&(day.status==='CALCULATED_C'||day.reason==='REST_RECALL_OVERTIME')){
    records.push({id:'work:'+date,date,status:'APPROVED',hours:day.hours,extraHours:day.ot,dayOt:day.dayOt,nightOt:day.nightOt,restOt:day.restOt,pattern:day.pattern,restRecall:!!day.restRecall});
   }else{
    records.push({id:'review:'+date,date,status:'PENDING_REVIEW'});reviewDays++;
   }
  }
  if(missingPlans){return {period,ready:false,reason:'SHIFT_PLAN_COVERAGE_INCOMPLETE',missingPlans,planDays,reviewDays};}
  const result=LactoShiftEngine.calculate({shift:'C',records,period:{start:period.start,endExclusive:period.endExclusive}});
  const cycleClosed=today>=period.endExclusive;
  return {...result,period,cycleClosed,planDays,reviewDays,asOf:through,ready:!!result.readyForPayroll&&cycleClosed};
 }catch(error){return {ready:false,reason:'CYCLE_PREVIEW_ERROR',message:error?.message||String(error)};}
}
function lmAttShiftCCycleSummary(code){
 const x=lmAttShiftCCyclePreview(code);if(!x)return '';
 const title=hrText('معاينة إضافي الوردية C — دورة المرتبات','Shift C overtime preview — payroll cycle');
 if(x.reason==='SHIFT_PLAN_COVERAGE_INCOMPLETE')return '<div class="rounded-lg border border-amber-500/40 p-3 mb-3 text-amber-200"><strong>'+title+'</strong><p>'+hrText('لا يمكن اعتماد إجمالي الإضافي: جدول الوردية C غير مكتمل في ','Cannot finalize overtime: Shift C schedule is incomplete for ')+x.missingPlans+' '+hrText('يوم/أيام داخل الدورة.','day(s) in this cycle.')+'</p></div>';
 if(x.reason==='CYCLE_PREVIEW_ERROR')return '<div class="rounded-lg border border-amber-500/40 p-3 mb-3 text-amber-200"><strong>'+title+'</strong><p>'+lmAttSafe(x.message||x.reason)+'</p></div>';
 const earned=Number(x.overtimeEarnedHours||0),payable=Number(x.payableOvertimeHours||0);
 const status=x.ready?hrText('الدورة مكتملة — معاينة جاهزة للمراجعة','Cycle complete — preview ready for review'):hrText('معاينة مؤقتة — توجد أيام أو أدلة تحتاج مراجعة','Provisional preview — days or evidence require review');
 const note=hrText('المستهدف 132 ساعة فعلية. الإضافي الخام يُعرض بعد خصم المستهدف، وساعات استدعاء الراحة تضاف كإضافي مستقل. لا يوجد ترحيل للمرتبات.','Target is 132 actual hours. Raw overtime is calculated above the target; verified rest-recall hours are added separately. Nothing is posted to payroll.');
 return '<div class="rounded-lg border border-sky-500/30 p-3 mb-3"><div class="flex flex-wrap justify-between gap-2"><strong class="text-sky-300">'+title+'</strong><span class="text-amber-200">'+status+'</span></div><p class="text-xs mt-1">'+lmAttSafe(x.period.start)+' → '+lmAttSafe(x.period.lastAttendanceDate)+' | '+hrText('حتى','Through')+' '+lmAttSafe(x.asOf||'—')+'</p><div class="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3"><div><small>'+hrText('الساعات الفعلية','Actual hours')+'</small><div class="font-bold">'+Number(x.workedHours||0).toFixed(2)+'</div></div><div><small>'+hrText('المستهدف','Target')+'</small><div class="font-bold">132.00</div></div><div><small>'+hrText('الإضافي المكتسب خام','Raw overtime earned')+'</small><div class="font-bold text-sky-300">'+earned.toFixed(2)+'</div></div><div><small>'+hrText('المتاح بعد تسويات الإلغاء','Payable after cancellation offsets')+'</small><div class="font-bold">'+payable.toFixed(2)+'</div></div></div><p class="text-xs mt-2">'+note+'</p>'+(x.flags?.length?'<p class="text-xs text-amber-200 mt-2">'+hrText('أسباب المراجعة: ','Review flags: ')+lmAttSafe(x.flags.map(f=>f.reason).join(' | '))+'</p>':'')+'</div>';
}
function lmAttRenderHours(rows){
 const host=document.getElementById('lm-att-hours-summary');if(!host)return;
 const computed=lmAttWorkHourRows(rows),ready=computed.filter(x=>x.ot!==null&&(!x.reason||x.reason==='REST_RECALL_OVERTIME')),review=computed.filter(x=>!ready.includes(x));
 const roundHours=n=>Math.round(n*100)/100;
 const day=roundHours(ready.reduce((n,x)=>n+(Number(x.dayOt)||0),0)),night=roundHours(ready.reduce((n,x)=>n+(Number(x.nightOt)||0),0)),rest=roundHours(ready.reduce((n,x)=>n+(Number(x.restOt)||0),0));
 const dayWeighted=roundHours(day*1.35),nightWeighted=roundHours(night*1.70),restWeighted=roundHours(rest*2.0);
 const weightedTotal=roundHours(dayWeighted+nightWeighted+restWeighted);
 const weighted=x=>x.ot===null?'—':roundHours((Number(x.dayOt)||0)*1.35+(Number(x.nightOt)||0)*1.70+(Number(x.restOt)||0)*2.0).toFixed(2);
 host.innerHTML='<h3 class="font-bold text-sky-300 mb-2">'+hrText('حساب الورديات من البصمات الفعلية','Shift calculation from actual punches')+'</h3>'+
 '<p class="text-sm mb-3">'+hrText('أيام محسوبة: ','Calculated days: ')+ready.length+' · '+hrText('تحتاج مراجعة: ','Review: ')+review.length+' · '+hrText('إضافي نهاري: ','Day OT: ')+day.toFixed(2)+' · '+hrText('إضافي ليلي: ','Night OT: ')+night.toFixed(2)+' · '+hrText('إضافي راحة ×2: ','Rest OT ×2: ')+rest.toFixed(2)+' · '+hrText('الإجمالي المكافئ بالمعامل: ','Weighted total: ')+weightedTotal.toFixed(2)+'</p>'+
 (computed.length?'<div class="overflow-x-auto"><table class="hr-feature-table w-full"><thead><tr>'+[hrText('الكود','Code'),hrText('التاريخ','Date'),hrText('الوردية','Shift'),hrText('ساعات الحضور','Presence hours'),hrText('إضافي نهاري','Day OT'),hrText('إضافي ليلي','Night OT'),hrText('إضافي راحة','Rest OT'),hrText('الإجمالي × المعامل','Weighted total'),hrText('الحالة','Status')].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+computed.slice(0,500).map(x=>'<tr><td>'+lmAttSafe(x.code)+'</td><td>'+lmAttSafe(x.date)+'</td><td>'+lmAttSafe(x.shift||'—')+'</td><td>'+(x.hours===null?'—':x.hours.toFixed(2))+'</td><td>'+(x.dayOt===null?'—':x.dayOt.toFixed(2))+'</td><td>'+(x.nightOt===null?'—':x.nightOt.toFixed(2))+'</td><td>'+(x.restOt===null?'—':x.restOt.toFixed(2))+'</td><td>'+weighted(x)+'</td><td>'+lmAttSafe(x.status||x.reason||'CALCULATED_NOT_POSTED')+'</td></tr>').join('')+'</tbody></table></div>':'<p class="text-sm text-slate-400">'+hrText('لا توجد بصمات أو أيام مجدولة مطابقة','No matching punches or scheduled days')+'</p>');
}function lmAttFilter(){const el=document.getElementById('lm-att-table');if(!el)return;const rows=lmAttFiltered();lmAttRenderHours(rows);const kpi=document.getElementById('lm-att-kpis'),count=document.getElementById('lm-att-count');const cards=[[hrText('السجلات المعروضة','Records'),rows.length],[hrText('بصمات ESS','ESS punches'),rows.filter(r=>r.origin==='ess').length],[hrText('بصمات الأجهزة','Device punches'),rows.filter(r=>r.origin==='device').length],[hrText('بانتظار المراجعة','Pending review'),rows.filter(r=>r.status==='PENDING_REVIEW'||r.status==='HELD').length]];if(kpi)kpi.innerHTML=cards.map(([label,n])=>`<div class="rounded-xl border border-sky-500/20 bg-slate-900/40 p-3"><p class="text-xs text-slate-400">${label}</p><strong class="text-2xl text-sky-200">${n}</strong></div>`).join('');if(count)count.textContent=rows.length+' '+hrText('سجل مطابق للفلاتر','matching records')+(count.dataset.managerPublished!==undefined?' · '+hrText('تم نشر سجلات المديرين: ','Manager records published: ')+count.dataset.managerPublished:'');el.innerHTML=rows.length?`<table class="hr-feature-table w-full"><thead><tr>${[hrText('الكود','Code'),hrText('اسم الموظف','Employee name'),hrText('التاريخ','Date'),hrText('الوقت','Time'),hrText('الحركة','Punch'),hrText('المصدر','Source'),hrText('الحالة','Status'),hrText('الموقع','Location'),hrText('إجراء الوردية','Shift exception')].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.slice(0,500).map(r=>`<tr><td>${lmAttSafe(r.code)}</td><td>${lmAttSafe(lmAttEmployeeName(r))}</td><td>${lmAttSafe(lmAttDate(r))}</td><td>${lmAttSafe(lmAttTime(r))}</td><td>${lmAttSafe(lmAttPunchLabel(r))}</td><td>${lmAttSafe(lmAttSource(r))}</td><td>${lmAttSafe(r.status)}</td><td>${lmAttMapLink(r)}</td><td>${lmAttSafe(r.origin==='exception'?lmAttExceptionLabel(r.exceptionKind)+(r.exceptionReason?' — '+r.exceptionReason:''):(lmAttWorkspace.shiftExceptions||{})[lmV5ShiftKey(r.code,r.reportWorkday||lmAttDate(r))]?lmAttExceptionLabel(lmAttWorkspace.shiftExceptions[lmV5ShiftKey(r.code,r.reportWorkday||lmAttDate(r))].kind):'—')}</td></tr>`).join('')}</tbody></table>${rows.length>500?'<p class="text-xs mt-2">'+hrText('يتم عرض أول 500 سجل، ويشمل التصدير جميع السجلات المطابقة.','Showing first 500 records; export includes all filtered records.')+'</p>':''}`:`<p class="text-slate-400 p-4">${hrText('لا توجد سجلات مطابقة','No matching records')}</p>`;}
function lmAttTime(r){const direct=String(r.time??r.clientTime??'').trim();if(direct)return direct;const stamp=String(r.timestamp??'').trim();const match=stamp.match(/(?:T|\s)(\d{1,2}:\d{2}(?::\d{2})?)/);return match?match[1]:'';}
function lmAttExport(){const rows=lmAttFiltered();if(!rows.length)return;const cols=['code','employee_name','date','time','punch','pair_status','workday','exception_kind','exception_reason','origin','device','status','id','punch_id','device_id'];const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const csv='\uFEFF'+[cols.join(','),...rows.map(r=>cols.map(k=>esc(k==='date'?lmAttDate(r):k==='time'?lmAttTime(r):k==='employee_name'?lmAttEmployeeName(r):k==='punch'?lmAttPunchLabel(r):k==='pair_status'?r.reportPairStatus:k==='workday'?r.reportWorkday:k==='punch_id'?(r.id||''):k==='device_id'?(r.device||''):r[k])).join(','))].join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='attendance_filtered.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

// V5.4: refresh dynamic attendance controls on a language switch, retaining entered filters.
function lmV54RefreshAttendanceLanguage(){
 const modal=document.getElementById('lm-zk-overlay');
 if(modal){
   const active=modal.style.display!=='none'&&!modal.hidden;
   const selected=modal.querySelector('#lm-zk-dept')?.value;
   const heading=modal.querySelector('#lm-zk-pull-view h2');
   if(heading&&heading.dataset.ar&&heading.dataset.en)heading.textContent=heading.dataset[currentLang];
   modal.querySelectorAll('[data-ar][data-en]').forEach(el=>{el.textContent=el.dataset[currentLang];});
   const panel=modal.firstElementChild;if(panel)panel.dir=currentLang==='ar'?'rtl':'ltr';
   if(typeof lmZkPopulate==='function'){lmZkPopulate();const dept=modal.querySelector('#lm-zk-dept');if(dept&&selected)dept.value=selected;}
   if(active&&typeof lmZkCheckHealth==='function')lmZkCheckHealth();
 }
 const section=document.getElementById('lm-att-workspace');
 if(section){
   const mode=document.getElementById('lm-att-mode-title');
   if(mode)mode.textContent=lmAttWorkspace.mode==='today'?hrText('حركات اليوم','Today punches'):hrText('تقرير الحضور والانصراف','Attendance history report');
   const select=document.getElementById('lm-att-dept');
   if(select){const old=select.value;select.innerHTML='<option value="">'+hrText('كل الإدارات','All departments')+'</option>'+lmV5DeptGroups().map(d=>'<option value="'+hrEscape(d.key)+'">'+hrEscape(currentLang==='ar'?d.ar||d.en:d.en||d.ar)+'</option>').join('');select.value=old;}
   const source=document.getElementById('lm-att-source');if(source){const all=source.querySelector('option[value="all"]');if(all)all.textContent=hrText('الكل','All');}
   section.querySelectorAll('[data-ar][data-en]').forEach(el=>el.textContent=el.dataset[currentLang]);
   lmAttFilter();
 }
}

const lmAttOriginalRender=renderHRFeature;
renderHRFeature=function(page){lmAttOriginalRender(page);if(page==='attendance')lmAttWorkspaceLayout();};


// Dedicated permissions workspace: live Firebase records, no sample rows.
let hrPermissionRef=null,hrPermissionCallback=null,hrPermissionRows=[],hrPermissionError='';
function hrPermissionPage(){return hrFeatureShell(hrText('الأذون الشخصية','Personal permissions'),hrText('مراجعة الطلبات الحقيقية وإرسال القرارات إلى ESS','Review live requests and send decisions to ESS'),`<div class="hr-panel mb-4"><div class="flex flex-wrap gap-3 items-end"><label class="text-sm">${hrText('بحث بالاسم أو الكود','Search name or code')}<input id="hr-perm-search" class="hr-feature-input mt-2" placeholder="${hrText('اسم الموظف / الكود','Employee / code')}" oninput="hrPermissionDraw()"></label><label class="text-sm">${hrText('الحالة','Status')}<select id="hr-perm-status" class="hr-feature-input mt-2" onchange="hrPermissionDraw()"><option value="all">${hrText('الكل','All')}</option><option value="Pending">${hrText('قيد الانتظار','Pending')}</option><option value="Approved">${hrText('موافق عليه','Approved')}</option><option value="Rejected">${hrText('مرفوض','Rejected')}</option></select></label><label class="text-sm">${hrText('الشهر','Month')}<span class="flex gap-2 mt-2"><select id="hr-perm-year" class="hr-feature-input" onchange="hrPermissionDraw()"></select><select id="hr-perm-month-select" class="hr-feature-input" onchange="hrPermissionDraw()"></select></span></label><button class="portal-ghost-btn px-4 py-2 rounded-xl" onclick="hrPermissionExport()">${hrText('تصدير CSV','Export CSV')}</button></div><p id="hr-perm-summary" class="text-sm text-sky-300 mt-4" aria-live="polite"></p></div><div class="hr-panel overflow-x-auto"><div id="hr-perm-rows" class="text-slate-300">${hrText('جاري تحميل الطلبات...','Loading requests...')}</div></div>`)}
function hrPermissionWatch(){
 if(hrPermissionRef&&hrPermissionCallback)hrPermissionRef.off('value',hrPermissionCallback);
 
 hrPermissionRef=db.ref('permission_requests');
 hrPermissionCallback=snap=>{hrPermissionError='';hrPermissionRows=[];Object.entries(snap.val()||{}).forEach(([code,requests])=>{if(!requests||typeof requests!=='object')return;Object.entries(requests).forEach(([id,req])=>{if(req&&typeof req==='object')hrPermissionRows.push({code,id,req});});});hrPermissionRows.sort((a,b)=>Number(b.req.timestamp||0)-Number(a.req.timestamp||0));hrPermissionDraw();};
 if(portalIsAdmin())hrPermissionRef.on('value',hrPermissionCallback,e=>{hrPermissionError=e.message||e.code||'Permission denied';hrPermissionDraw();});else{hrPermissionRows=[];lmScopedRequestSnapshot('permission_requests','permissions').then(hrPermissionCallback).catch(e=>{hrPermissionError=e.message||e.code||'Permission denied';hrPermissionDraw();});}
}
function hrPermissionFiltered(){const q=(document.getElementById('hr-perm-search')?.value||'').trim().toLowerCase(),status=document.getElementById('hr-perm-status')?.value||'all',year=document.getElementById('hr-perm-year')?.value||'',mm=document.getElementById('hr-perm-month-select')?.value||'',month=year&&mm?year+'-'+mm:'';return hrPermissionRows.filter(({code,req})=>(!q||lmBilingualSearch(code,req).includes(q))&&(status==='all'||req.status===status)&&(!year||String(req.date||'').startsWith(year+'-'))&&(!mm||String(req.date||'').slice(5,7)===mm));}
function hrPermissionDraw(){const el=document.getElementById('hr-perm-rows');if(!el)return;if(hrPermissionError){el.textContent=hrText('فشل تحميل الطلبات: ','Failed loading requests: ')+hrPermissionError;return;}const rows=hrPermissionFiltered();const summary=document.getElementById('hr-perm-summary');if(summary)summary.textContent=`${hrText('الطلبات المعروضة','Visible requests')}: ${rows.length} | ${hrText('قيد الانتظار','Pending')}: ${rows.filter(x=>x.req.status==='Pending').length}`;
 if(!rows.length){el.textContent=hrText('لا توجد طلبات مطابقة للفلاتر','No matching requests');return;}
 el.innerHTML=`<table class="hr-feature-table w-full"><thead><tr>${[hrText('الكود','Code'),hrText('الموظف','Employee'),hrText('التاريخ','Date'),hrText('النوع','Type'),hrText('المدة','Duration'),hrText('السبب','Reason'),hrText('الحالة','Status'),hrText('القرار','Decision')].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.slice(0,500).map(({code,id,req})=>{const safeCode=hrEscape(code),safeId=hrEscape(id),status=String(req.status||'Pending');const type=req.type==='late_arrival'?hrText('تأخير','Late arrival'):req.type==='early_leave'?hrText('خروج مبكر','Early exit'):String(req.type||'—');const actions=status==='Pending'&&portalIsAdmin()?`<button class="px-2 py-1 rounded bg-emerald-700 mr-1" data-perm-action="Approved" data-perm-code="${safeCode}" data-perm-id="${safeId}">${hrText('اعتماد','Approve')}</button><button class="px-2 py-1 rounded bg-red-800" data-perm-action="Rejected" data-perm-code="${safeCode}" data-perm-id="${safeId}">${hrText('رفض','Reject')}</button>`:'—';return `<tr>${[code,lmBilingualName(code,req.name),req.date||'—',type,`${Number(req.durationMins)||0} ${hrText('دقيقة','min')}`,req.notes||'—',lmBilingualStatus(status)].map(v=>`<td>${hrEscape(v)}</td>`).join('')}<td>${actions}</td></tr>`;}).join('')}</tbody></table>`;
}
function hrPermissionExport(){const rows=hrPermissionFiltered(),headers=['code','name','date','type','durationMins','notes','status','reviewedAt','reviewedBy'];const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const csv='\ufeff'+[headers.join(','),...rows.map(({code,req})=>headers.map(k=>quote(k==='code'?code:req[k])).join(','))].join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='permission_requests.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
document.addEventListener('click',event=>{const btn=event.target.closest?.('[data-perm-action]');if(!btn)return;const {permAction:status,permCode:code,permId:id}=btn.dataset;if(!['Approved','Rejected'].includes(status)||!/^[0-9]+$/.test(code)||!/^[\w-]+$/.test(id))return;essDecide('permission_requests',code,id,status);});


// Native-browser-independent month filter, styled with Portal controls.
function hrPermissionInitDate(){
 const y=document.getElementById('hr-perm-year'),m=document.getElementById('hr-perm-month-select');if(!y||!m)return;
 const current=new Date().getFullYear();y.innerHTML='<option value="">'+hrText('كل السنوات','All years')+'</option>'+Array.from({length:9},(_,i)=>current+2-i).map(v=>'<option value="'+v+'">'+v+'</option>').join('');
 const names=currentLang==='ar'?['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']:['January','February','March','April','May','June','July','August','September','October','November','December'];
 m.innerHTML='<option value="">'+hrText('كل الشهور','All months')+'</option>'+names.map((name,i)=>'<option value="'+String(i+1).padStart(2,'0')+'">'+name+'</option>').join('');
}
let lmMissionRef=null,lmMissionCb=null,lmMissionRows=[],lmMissionError='',lmMissionPunchRef=null,lmMissionPunchCb=null,lmMissionPunches=[];
function lmMissionPage(){
 const el=document.getElementById('hr-missions-view');if(!el)return;
 el.innerHTML=hrFeatureShell(hrText('إدارة المأموريات','Mission management'),hrText('اعتماد HR النهائي هو وحده الذي يفعّل استثناء البصمة الخارجية. حساب 2 تجريبي ويُراجع مباشرة من HR.','Only final HR approval activates off-site punches. Employee 2 is an HR-direct pilot.'),`<div class="hr-panel mb-4"><div class="flex flex-wrap gap-3 items-end"><label>${hrText('بحث','Search')}<input id="lm-mission-search" class="hr-feature-input mt-2" oninput="lmMissionDraw()" placeholder="${hrText('الكود أو الاسم أو الوجهة','Code, name or destination')}"></label><label>${hrText('الحالة','Status')}<select id="lm-mission-status" class="hr-feature-input mt-2" onchange="lmMissionDraw()"><option value="">${hrText('الكل','All')}</option><option value="Pending">${hrText('بانتظار الموافقة','Pending')}</option><option value="ManagerApproved">${hrText('اعتماد المدير','Manager approved')}</option><option value="Approved">${hrText('اعتماد HR','HR approved')}</option><option value="Rejected">${hrText('مرفوض','Rejected')}</option></select></label><button class="portal-ghost-btn px-4 py-2 rounded-xl" onclick="lmMissionExport()">${hrText('تصدير CSV','Export CSV')}</button></div><p class="text-xs text-amber-200 mt-3">${hrText('الموظف العادي: اعتماد المدير أولًا ثم HR. لا يتم فتح البصمة الخارجية إلا بعد الاعتماد النهائي.','Normal employees: manager then HR. Off-site punches unlock only after final HR approval.')}</p></div><div class="hr-panel overflow-x-auto"><div id="lm-mission-rows">${hrText('جاري تحميل المأموريات...','Loading missions...')}</div></div>`);
 if(lmMissionRef&&lmMissionCb)lmMissionRef.off('value',lmMissionCb);
 if(lmMissionPunchRef&&lmMissionPunchCb)lmMissionPunchRef.off('value',lmMissionPunchCb);
 if(!portalIsAdmin()){document.getElementById('lm-mission-rows').textContent=hrText('حساب الإدارة مطلوب','Admin required');return;}
 lmMissionRef=db.ref('mission_requests');lmMissionCb=snap=>{lmMissionError='';lmMissionRows=[];Object.entries(snap.val()||{}).forEach(([code,records])=>Object.entries(records||{}).forEach(([id,r])=>{if(r&&typeof r==='object')lmMissionRows.push({code,id,r});}));lmMissionRows.sort((a,b)=>Number(b.r.createdAt||b.r.timestamp||0)-Number(a.r.createdAt||a.r.timestamp||0));lmMissionDraw();};
 lmMissionRef.on('value',lmMissionCb,e=>{lmMissionError=e.code||e.message;lmMissionDraw();});
 lmMissionPunchRef=db.ref('attendance_requests');lmMissionPunchCb=snap=>{lmMissionPunches=[];Object.entries(snap.val()||{}).forEach(([code,items])=>Object.entries(items||{}).forEach(([id,r])=>{if(r&&r.missionId)lmMissionPunches.push({code,id,r});}));lmMissionDraw();};lmMissionPunchRef.on('value',lmMissionPunchCb,e=>console.warn('Mission punch read',e));
}
function lmMissionFiltered(){const q=(document.getElementById('lm-mission-search')?.value||'').trim().toLowerCase(),st=document.getElementById('lm-mission-status')?.value||'';return lmMissionRows.filter(({code,r})=>(!q||lmBilingualSearch(code,r).includes(q))&&(!st||(r.status||'Pending')===st));}
function lmMissionDraw(){const el=document.getElementById('lm-mission-rows');if(!el)return;if(lmMissionError){el.textContent='Firebase: '+lmMissionError;return;}const rows=lmMissionFiltered();if(!rows.length){el.textContent=hrText('لا توجد مأموريات مطابقة','No matching missions');return;}
 el.innerHTML=`<table class="hr-feature-table w-full"><thead><tr>${[hrText('الكود','Code'),hrText('الموظف','Employee'),hrText('التاريخ','Date'),hrText('الوقت','Time'),hrText('الوجهة','Destination'),hrText('الغرض','Purpose'),hrText('الحالة','Status'),hrText('بصمة البداية','Mission IN'),hrText('بصمة النهاية','Mission OUT'),hrText('المدة الفعلية','Actual duration'),hrText('القرار','Action')].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.slice(0,500).map(({code,id,r})=>{const st=r.status||'Pending';let buttons='—';if(st==='Pending'&&code==='2')buttons=`<button class="portal-action-btn px-2 py-1" data-mission-action="hr" data-code="${hrEscape(code)}" data-id="${hrEscape(id)}">${hrText('اعتماد HR','HR approve')}</button>`;else if(st==='ManagerApproved')buttons=`<button class="portal-action-btn px-2 py-1" data-mission-action="hr" data-code="${hrEscape(code)}" data-id="${hrEscape(id)}">${hrText('اعتماد HR','HR approve')}</button>`;if(st==='Pending'||st==='ManagerApproved')buttons+=` <button class="px-2 py-1 rounded bg-red-800" data-mission-action="reject" data-code="${hrEscape(code)}" data-id="${hrEscape(id)}">${hrText('رفض','Reject')}</button>`;const punches=lmMissionPunches.filter(x=>x.code===code&&x.r.missionId===id&&x.r.verificationStatus!=='REJECTED');
 const ins=punches.filter(x=>x.r.punchType==='IN').sort((a,b)=>Number(a.r.createdAt||0)-Number(b.r.createdAt||0));
 const outs=punches.filter(x=>x.r.punchType==='OUT').sort((a,b)=>Number(a.r.createdAt||0)-Number(b.r.createdAt||0));
 const first=ins[0]?.r,last=outs.find(x=>Number(x.r.createdAt)>Number(first?.createdAt||0))?.r;
 const punchCell=p=>{if(!p)return '—';const loc=p.location||{},valid=Number.isFinite(Number(loc.lat))&&Number.isFinite(Number(loc.lng))&&loc.lat!==undefined&&loc.lng!==undefined;const label=hrText('فتح موقع البصمة في خرائط Google','Open punch location in Google Maps');const map=valid?'<a class="lm-mission-map-pin" target="_blank" rel="noopener noreferrer" aria-label="'+hrEscape(label)+'" title="'+hrEscape(label)+'" href="https://www.google.com/maps?q='+encodeURIComponent(loc.lat+','+loc.lng)+'"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg></a>':'';return '<div class="lm-mission-punch"><time>'+hrEscape(p.clientTime||'—')+'</time>'+map+'</div><small>'+hrEscape(p.verificationStatus||'')+'</small>';};
 const mins=first&&last?Math.max(0,Math.round((Number(last.createdAt)-Number(first.createdAt))/60000)):null;
 const duration=mins===null?'—':Math.floor(mins/60)+'h '+mins%60+'m';
 return '<tr>'+[code,lmBilingualName(code,r.name),r.date||'—',r.fullDay?hrText('يوم كامل','Full day'):[r.startTime,r.endTime].filter(Boolean).join(' – '),lmBilingualRequestText(r,['destinationAr','destination_ar','destination'],['destinationEn','destination_en']),lmBilingualRequestText(r,['purposeAr','purpose_ar','purpose'],['purposeEn','purpose_en']),lmBilingualStatus(st)].map(v=>'<td>'+hrEscape(v)+'</td>').join('')+'<td>'+punchCell(first)+'</td><td>'+punchCell(last)+'</td><td>'+hrEscape(duration)+'</td><td>'+buttons+'</td></tr>';}).join('')}</tbody></table>`;
}
async function lmMissionDecide(code,id,action){if(!portalIsAdmin()||!/^[0-9]+$/.test(code)||!/^[\w-]+$/.test(id))return;const ref=db.ref('mission_requests/'+code+'/'+id);try{const snap=await ref.once('value'),r=snap.val();if(!r)throw Error('Not found');if(action==='hr'&&!((code==='2'&&r.status==='Pending')||r.status==='ManagerApproved'))throw Error('Manager approval required');if(action==='reject'&&!['Pending','ManagerApproved'].includes(r.status))throw Error('Not pending');if(!await lmDialog(action==='hr'?hrText('اعتماد المأمورية نهائيًا وفتح بصمة GPS الخارجية؟','Approve mission and enable off-site GPS punches?'):hrText('رفض المأمورية؟','Reject mission?'),true))return;
 const updates={status:action==='hr'?'Approved':'Rejected',reviewedAt:firebase.database.ServerValue.TIMESTAMP,reviewedBy:PORTAL_ADMIN_UID};if(action==='hr'){updates.hrApproved=true;updates.hrApprovedAt=firebase.database.ServerValue.TIMESTAMP;}await ref.update(updates);try{await db.ref('notifications/'+code).push({title:action==='hr'?'تم اعتماد المأمورية من HR':'تم رفض المأمورية',body:r.destination||'',createdAt:firebase.database.ServerValue.TIMESTAMP,senderUid:PORTAL_ADMIN_UID});}catch(err){console.warn('Mission notification failed',err);}await lmDialog(hrText('تم تسجيل القرار','Decision saved'));}catch(err){await lmDialog(hrText('تعذر الحفظ: ','Save failed: ')+(err.code||err.message));}}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-mission-action]');if(b)lmMissionDecide(b.dataset.code,b.dataset.id,b.dataset.missionAction);});
function lmMissionExport(){const headers=['code','name','date','startTime','endTime','destination','purpose','status','reviewedBy','reviewedAt'];const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const csv='\ufeff'+[headers.join(','),...lmMissionFiltered().map(({code,r})=>headers.map(k=>q(k==='code'?code:r[k])).join(','))].join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='mission_requests.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}


/* Leave request pilot: read-only ledger review and decision workflow. Do not debit opening balances
   until the approved dated leave ledger and entitlement rules have been reconciled. */
let lmLeaveReqRef=null,lmLeaveReqCb=null,lmLeaveReqRows=[],lmLeaveReqError='';
function lmAdminLeaveOpen(){
 if(!portalIsAdmin())return;
 document.getElementById('lm-admin-leave')?.remove();
 const el=document.createElement('div');el.id='lm-admin-leave';el.style.cssText='position:fixed;inset:0;z-index:99999;background:#020617cc;display:grid;place-items:center;padding:16px';
 el.innerHTML=`<form class="hr-panel" style="width:min(540px,95vw);max-height:90vh;overflow:auto;padding:24px;background:#101d35;color:#e2e8f0" dir="${currentLang==='ar'?'rtl':'ltr'}"><h2 class="font-bold mb-4">${hrText('تسجيل طلب إجازة نيابة عن موظف','Register leave on behalf of employee')}</h2><label>${hrText('كود الموظف','Employee code')}<input required name="code" class="hr-feature-input w-full" inputmode="numeric"></label><p id="lm-admin-leave-name" class="mb-3"></p><label>${hrText('نوع الإجازة','Leave type')}<select name="type" class="hr-feature-input w-full">${['annual','emergency','sick','unpaid','maternity'].map(t=>'<option value="'+t+'">'+hrEscape(lmBilingualLeaveType(t))+'</option>').join('')}</select></label><div class="grid grid-cols-2 gap-2"><label>${hrText('من','From')}<input required type="date" name="start" class="hr-feature-input w-full"></label><label>${hrText('إلى','To')}<input required type="date" name="end" class="hr-feature-input w-full"></label></div><label>${hrText('سبب التسجيل والملاحظات','Registration reason and notes')}<textarea required minlength="8" maxlength="500" name="notes" class="hr-feature-input w-full"></textarea></label><p role="status" class="my-2"></p><button type="submit" class="portal-action-btn">${hrText('تسجيل الطلب','Register request')}</button> <button type="button" class="portal-ghost-btn" data-close>${hrText('إلغاء','Cancel')}</button></form>`;
 document.body.append(el);const form=el.querySelector('form'),field=form.elements.namedItem('code'),msg=form.querySelector('[role=status]'),btn=form.querySelector('[type=submit]');
 const employee=()=> (allEmployees||[]).find(e=>getEmployeeCode(e)===field.value.trim());
 field.oninput=()=>{const e=employee();el.querySelector('#lm-admin-leave-name').textContent=e?getEmployeeName(e):hrText('الموظف غير موجود','Employee not found');};
 form.querySelector('[data-close]').onclick=()=>el.remove();
 form.onsubmit=async ev=>{ev.preventDefault();if(!portalIsAdmin()||btn.disabled)return;const e=employee(),f=new FormData(form),code=field.value.trim(),startDate=String(f.get('start')),endDate=String(f.get('end')),type=String(f.get('type')),notes=String(f.get('notes')).trim();
 if(!e||!lmV5ShiftDay(startDate)||!lmV5ShiftDay(endDate)||startDate>endDate||notes.length<8||!['annual','emergency','sick','unpaid','maternity'].includes(type)){msg.textContent=hrText('راجع الموظف والتواريخ والسبب','Check employee, dates and reason');return;}
 btn.disabled=true;try{const uid=portalAuth.currentUser.uid,now=firebase.database.ServerValue.TIMESTAMP;await db.ref('leave_requests/'+code).push({code,name:getEmployeeName(e),type,startDate,endDate,notes,status:'Pending',source:'PORTAL_HR',createdBy:uid,createdByCode:String(currentUserData?.code||''),createdWorkstationIP:await lmAuditWorkstation(),createdAt:now,timestamp:now});el.remove();await lmDialog(hrText('تم تسجيل الطلب دون خصم الرصيد؛ ينتظر الاعتماد','Request registered without deduction; pending approval'));}catch(err){msg.textContent=err.code||err.message;btn.disabled=false;}};
}
function lmReportsCenter(){
 const root=document.getElementById('hr-reports-view');if(!root)return;
 const groups=[['الحضور والانصراف','Attendance','◷'],['الإجازات والتسويات','Leave & settlements','▦'],['المرتبات والتكاليف','Payroll & costs','＄'],['القوى العاملة','Workforce','♙'],['الرقابة الإدارية','Administrative audit','✓'],['القرارات والتعليمات الإدارية','Administrative decisions & instructions','▤'],['العيادة','Clinic','+'],['المؤشرات الإدارية','Analytics','▥']];
 root.innerHTML=hrFeatureShell(hrText('مركز التقارير','Reports center'),hrText('التقارير المركزية — يتم نقلها تدريجيًا دون تغيير شاشات التشغيل','Central reports — migrated gradually without changing operational screens'),'<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">'+groups.map(([ar,en,icon],i)=>'<article class="hr-panel p-5"><div class="text-3xl text-sky-300 mb-3">'+icon+'</div><h2 class="font-bold mb-3">'+hrEscape(hrText(ar,en))+'</h2>'+(i===4&&portalIsAdmin()?'<button type="button" class="portal-action-btn" onclick="lmAuditOpen()">'+hrText('فتح سجل الرقابة','Open audit register')+'</button>':'<p class="text-sm opacity-70">'+hrText('لم يتم تفعيل التقرير هنا بعد','Not yet enabled here')+'</p>')+'</article>').join('')+'</div>');
}
async function lmAuditOpen(){
 if(!portalIsAdmin())return;
 document.getElementById('lm-audit-view')?.remove();
 const el=document.createElement('div');el.id='lm-audit-view';el.style.cssText='position:fixed;inset:0;z-index:100000;background:#020617dd;display:flex;align-items:center;justify-content:center;padding:12px;overflow:hidden;box-sizing:border-box';
 el.innerHTML=`<section dir="${currentLang==='ar'?'rtl':'ltr'}" style="background:#101d35;color:#e2e8f0;width:min(1250px,98vw);max-height:90vh;min-height:0;overflow:auto;padding:20px;border-radius:16px"><h2 class="font-bold text-xl mb-3">${hrText('سجل الرقابة الإدارية','Administrative audit')}</h2><div class="flex flex-wrap gap-2 mb-3"><input data-code class="hr-feature-input" placeholder="${hrText('كود الموظف','Employee code')}"><input data-from type="date" class="hr-feature-input"><input data-to type="date" class="hr-feature-input"><select data-type class="hr-feature-input"><option value="">${hrText('كل الحركات','All events')}</option><option value="shift">${hrText('الورديات','Shifts')}</option><option value="fifo">${hrText('تسويات الإضافي FIFO','FIFO overtime adjustments')}</option><option value="decision">${hrText('القرارات والتعليمات الإدارية','Administrative decisions & instructions')}</option><option value="manual">${hrText('البصمات اليدوية','Manual punches')}</option><option value="exclude">${hrText('الاستبعاد','Exclusions')}</option><option value="leave">${hrText('الإجازات','Leave')}</option><option value="portal_account">${hrText('حسابات البورتال والصلاحيات','Portal accounts & permissions')}</option><option value="ess_account">${hrText('حسابات ESS','ESS accounts')}</option><option value="security">${hrText('حركات الأمن','Security movements')}</option><option value="visit">${hrText('الزيارات','Visits')}</option><option value="disciplinary">${hrText('الجزاءات','Disciplinary')}</option></select><button data-export class="portal-ghost-btn">CSV</button><button data-close class="portal-ghost-btn">${hrText('إغلاق','Close')}</button></div><p data-info role="status"></p><div data-table class="overflow-x-auto"></div></section>`;
 document.body.append(el);el.querySelector('[data-close]').onclick=()=>el.remove();
 const info=el.querySelector('[data-info]'),table=el.querySelector('[data-table]');info.textContent=hrText('جاري تحميل السجلات','Loading audit records');
 const paths=['shift_audit','manual_attendance_punches','attendance_punch_exclusions','leave_requests','portal_access_audit','ess_account_audit','security_movements','security_visits','disciplinary_incidents'],types=['shift','manual','exclude','leave','portal_account','ess_account','security','visit'],events=[];
 const results=await Promise.allSettled(paths.map(p=>db.ref(p).once('value')));
 const add=(type,id,v,code,action,at,actor,before,after)=>events.push({type,id,code:String(code||''),action,at:Number(at)||0,actor:String(actor||''),affected:String(v.date||[v.startDate,v.endDate].filter(Boolean).join(' — ')||''),reason:String(v.reason||v.notes||''),fifoImpact:v.fifoImpact||null,ip:String(type==='leave'?(action==='LEAVE_REQUEST'?v.createdWorkstationIP||'':v.reviewedWorkstationIP||''):v.workstationIP||''),before,after});
 results.forEach((res,i)=>{if(res.status!=='fulfilled')return;Object.entries(res.value.val()||{}).forEach(([id,v])=>{if(!v||typeof v!=='object')return;if(i===8){Object.entries(v).forEach(([rid,l])=>{if(!l||typeof l!=='object')return;add('disciplinary',rid,l,id,'DISCIPLINARY_REGISTER',l.createdAt,l.actorUid,null,{status:'Pending',clause:l.clause});if(l.reviewAt)add('disciplinary',rid+':review',{...l,reason:l.reviewReason},id,'DISCIPLINARY_'+(l.status==='Cancelled'?'Approved':l.status),l.reviewAt,l.reviewUid,{status:'Pending'},{status:l.status==='Cancelled'?'Approved':l.status,sanction:l.sanction});if(l.cancelAt)add('disciplinary',rid+':cancel',{...l,reason:l.cancelReason},id,'DISCIPLINARY_Cancelled',l.cancelAt,l.cancelUid,{status:'Approved'},{status:'Cancelled'});});}else if(i===6){Object.entries(v.events||{}).forEach(([eid,e])=>{if(e&&typeof e==='object')add('security',eid,e,id,e.action==='in'?'SECURITY_IN':'SECURITY_OUT',e.at,e.actorCode||e.actorUid,null,null);});}else if(i===7){Object.entries(v).forEach(([vid,e])=>{if(e&&typeof e==='object'){add('visit',vid,{...e,reason:e.reason||''},id,'VISIT_REQUEST',e.createdAt,e.actorCode||e.actorUid,null,null);const response=e.response;const action={approved:'VISIT_APPROVED',waiting:'VISIT_WAITING',rejected:'VISIT_REJECTED'}[response?.status];if(action&&response.at)add('visit',vid+':response',{reason:e.reason||''},id,action,response.at,id,null,{status:response.status,uid:response.uid});}});}else if(i>=4){add(types[i],id,{...v,reason:i===4?'Portal':'ESS'},v.code,(i===4?'PORTAL_ACCOUNT_':'ESS_ACCOUNT_')+String(v.action||'UNKNOWN'),v.createdAt,v.actorUid,null,null);}else if(i===3){Object.entries(v).forEach(([rid,l])=>{if(!l||typeof l!=='object')return;add('leave',rid,l,id,'LEAVE_REQUEST',l.createdAt||l.timestamp,l.createdByCode||l.createdBy|| (l.source==='PORTAL_HR'?'':id),null,{type:l.type,startDate:l.startDate,endDate:l.endDate,source:l.source});if(l.reviewedAt)add('leave',rid,l,id,'LEAVE_'+l.status,l.reviewedAt,l.reviewedBy,null,{status:l.status});});}else add(i===0&&String(v.action||'').startsWith('DECISION_')?'decision':types[i],id,v,v.code,v.action||(i===1?'MANUAL_PUNCH':i===2?'EXCLUDE_PUNCH':'SHIFT_CHANGE'),v.at||v.createdAt,v.actorCode||v.actorUid,i===0?{plan:v.previous,exception:v.previousException}:null,i===0?v.next:v);});});
 events.sort((a,b)=>b.at-a.at);let filtered=[];
 const dateKey=t=>t?new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(t)).filter(p=>p.type!=='literal').reduce((a,p)=>(a[p.type]=p.value,a),{}):null;
 const date=t=>{const p=dateKey(t);return p?p.year+'-'+p.month+'-'+p.day:'';};
 const stamp=t=>t?new Date(t).toLocaleString(currentLang==='ar'?'ar-EG':'en-GB',{timeZone:'Africa/Cairo'}):'—';
 const names=new Map(allEmployees.map(e=>[String(getEmployeeCode(e)),String(getEmployeeName(e)||'')]));
 const labels={DISCIPLINARY_Cancelled:['إلغاء جزاء','Cancel sanction'],DISCIPLINARY_REGISTER:['تسجيل مخالفة','Register incident'],DISCIPLINARY_Approved:['اعتماد جزاء','Approve sanction'],DISCIPLINARY_Rejected:['رفض مخالفة','Reject incident'],DISCIPLINARY_Executed:['تنفيذ جزاء','Execute sanction'],SECURITY_IN:['دخول من بوابة الأمن','Security gate entry'],SECURITY_OUT:['خروج من بوابة الأمن','Security gate exit'],VISIT_REQUEST:['تسجيل طلب زيارة','Register visit request'],VISIT_APPROVED:['موافقة الموظف على الزيارة','Employee approved visit'],VISIT_WAITING:['طلب انتظار الزائر','Employee requested visitor wait'],VISIT_REJECTED:['رفض الموظف للزيارة','Employee rejected visit'],DECISION_REGISTER:['تسجيل قرار إداري','Register administrative decision'],DECISION_SEND:['إرسال قرار إداري','Send administrative decision'],DECISION_DELIVERY_CHECK:['متابعة إرسال قرار إداري','Check decision delivery'],DECISION_DELETE_TEST:['حذف قرار تجريبي','Delete test decision'],CANCEL_TO_APPROVED_LEAVE:['تحويل إلغاء وردية إلى إجازة معتمدة','Cancelled shift converted to approved leave'],CREATE_C_ROTATION:['إنشاء دورة وردية C','Create C rotation'],REPLACE_C_ROTATION:['تعديل دورة وردية C','Replace C rotation'],ASSIGN_SCHEDULE:['تعيين وردية','Assign schedule'],REPLACE_SCHEDULE:['تعديل وردية','Replace schedule'],EXCEPTION_REMOVE_CANCEL:['إزالة إلغاء وردية','Remove shift cancellation'],EXCEPTION_CANCEL:['إلغاء وردية','Cancel shift'],EXCEPTION_REST:['راحة','Rest'],EXCEPTION_RECALL:['استدعاء','Recall'],EXCEPTION_CANCEL_REST:['إلغاء راحة','Cancel rest'],EXCEPTION_CLEAR:['إزالة إجراء خاص','Clear exception'],MANUAL_PUNCH:['إضافة بصمة يدوية','Add manual punch'],EXCLUDE_PUNCH:['استبعاد بصمة','Exclude punch'],LEAVE_REQUEST:['تسجيل طلب إجازة','Register leave request'],LEAVE_Approved:['اعتماد إجازة','Approve leave'],LEAVE_Rejected:['رفض إجازة','Reject leave'],SHIFT_CHANGE:['تعديل جدول وردية','Shift schedule change']};
 for(const [prefix,ar,en] of [['PORTAL_ACCOUNT_','البورتال','Portal'],['ESS_ACCOUNT_','ESS','ESS']])for(const [action,a,b] of [['ISSUE','إصدار كود تفعيل','Issue activation'],['CANCEL','إلغاء كود التفعيل','Cancel activation'],['PERMISSIONS','تعديل الصلاحيات','Change permissions'],['STOP','إيقاف الحساب','Stop account'],['ACTIVATE','تنشيط الحساب','Activate account'],['REACTIVATE','إعادة التنشيط','Reactivate account'],['ACTIVATED','تفعيل الحساب','Account activated']])labels[prefix+action]=[ar+' — '+a,en+' — '+b];
 const actorName=e=>{const code=e.actor===PORTAL_ADMIN_UID?'778':e.actor;if(!code)return hrText('غير مسجل','Not recorded');if(names.has(code))return names.get(code)+' — '+code;if(code==='778')return hrText('مسؤول النظام','System administrator')+' — '+code;return /^[0-9]+$/.test(code)?code:hrText('هوية غير مرتبطة باسم','Unmapped identity')+' — '+code;};
 const cols=[hrText('نوع الحركة','Action'),hrText('منفذ الحركة','Actor'),hrText('كود الموظف','Employee code'),hrText('اسم الموظف','Employee name'),hrText('تاريخ التنفيذ','Event date'),hrText('الساعة','Time'),hrText('التاريخ المتأثر','Affected date'),hrText('السبب / الملاحظات','Reason / notes'),hrText('عنوان IP','IP address'),hrText('أثر الإلغاء (ساعات خام)','Cancellation impact (raw hours)')];
 const values=e=>[labels[e.action]?hrText(...labels[e.action]):e.action,actorName(e),e.code,names.get(e.code)||'—',date(e.at)||'—',e.at?new Date(e.at).toLocaleTimeString(currentLang==='ar'?'ar-EG':'en-GB',{timeZone:'Africa/Cairo'}):'—',e.affected||'—',e.reason||'—',e.ip==='UNAVAILABLE'?hrText('غير متاح','Unavailable'):e.ip||hrText('غير مسجل','Not recorded'),e.fifoImpact?.delta? (e.fifoImpact.delta>0?hrText('خصم ','Debit '):hrText('إلغاء خصم ','Reverse debit '))+Math.abs(e.fifoImpact.delta):'—'];
 const draw=()=>{const code=el.querySelector('[data-code]').value.trim(),from=el.querySelector('[data-from]').value,to=el.querySelector('[data-to]').value,type=el.querySelector('[data-type]').value;filtered=events.filter(e=>(!code||e.code===code)&&(!type||e.type===type||(type==='fifo'&&e.fifoImpact?.delta!==undefined&&e.fifoImpact.delta!==0))&&(!from||date(e.at)>=from)&&(!to||date(e.at)<=to));const failed=paths.filter((p,i)=>results[i].status!=='fulfilled');info.textContent=hrText('عدد الحركات: ','Events: ')+filtered.length+hrText(' — عرض أول 200، والتصدير لكل النتائج',' — first 200 shown, export includes all')+(failed.length?' | '+hrText('تعذر قراءة: ','Read failed: ')+failed.join(', '):'');table.innerHTML='<table class="hr-feature-table w-full"><thead><tr>'+cols.map(c=>'<th>'+hrEscape(c)+'</th>').join('')+'</tr></thead><tbody>'+filtered.slice(0,200).map(e=>'<tr>'+values(e).map(v=>'<td style="max-width:240px;overflow-wrap:anywhere;white-space:normal;padding:12px 8px">'+hrEscape(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';};
 el.querySelectorAll('input,select').forEach(x=>x.oninput=draw);el.querySelector('[data-export]').onclick=()=>{const q=v=>'"'+String(v??'').replace(/^[=+@\-\t\r\n]/,m=>"'"+m).replace(/"/g,'""')+'"',csv='\ufeff'+[cols,...filtered.map(values)].map(row=>row.map(q).join(',')).join('\r\n'),a=document.createElement('a'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='administrative_audit.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};draw();
}
function lmLeaveReqPanel(){return `<section class="hr-panel mb-5"><h2 class="font-bold text-sky-300 mb-2">${hrText('طلبات الإجازات — ESS والبورتال','Leave requests — ESS and Portal')}</h2><p class="text-xs text-amber-200 mb-4">${hrText('الاعتماد يحدّث الرصيد المحسوب من الطلبات المعتمدة دون تغيير الرصيد الافتتاحي المخزن.','Approved requests reduce the calculated balance; stored opening balances remain unchanged.')}</p><div class="flex flex-wrap gap-3 mb-3"><input class="hr-feature-input" id="lm-leave-q" type="search" oninput="lmLeaveReqDraw()" placeholder="${hrText('بحث بالكود أو الاسم','Search code or name')}"><select class="hr-feature-input" id="lm-leave-status" onchange="lmLeaveReqDraw()"><option value="">${hrText('كل الحالات','All statuses')}</option><option value="Pending">${hrText('قيد الانتظار','Pending')}</option><option value="Approved">${hrText('معتمد','Approved')}</option><option value="Rejected">${hrText('مرفوض','Rejected')}</option></select>${portalIsAdmin()?`<button type="button" class="portal-action-btn" onclick="lmAdminLeaveOpen()">${hrText("تسجيل طلب نيابة عن موظف","Register on behalf of employee")}</button>`:""}<button type="button" class="portal-ghost-btn" onclick="lmLeaveReqExport()">${hrText('تصدير CSV','Export CSV')}</button></div><div class="overflow-x-auto" id="lm-leave-rows" aria-live="polite">${hrText('جارٍ تحميل الطلبات','Loading requests')}</div></section>`;}
async function lmScopedRequestSnapshot(path,module){
 const access=await lmPortalRequirePermission(module,'view');
 const scope=await lmPortalReadScope(access);
 if(scope?.mode==='all')return db.ref(path).once('value');
 const employees=await lmPortalScopeStaff(access);
 const result={};
 const codes=Object.keys(employees).filter(c=>/^\d+$/.test(c));
 for(let i=0;i<codes.length;i+=12){
  await Promise.all(codes.slice(i,i+12).map(async code=>{const v=(await db.ref(path+'/'+code).once('value')).val();if(v)result[code]=v;}));
 }
 await lmPortalRequirePermission(module,'view');
 if(portalAuth.currentUser?.uid!==access.uid)throw Error('ACCESS_DENIED');
 return {val:()=>result};
}
function lmLeaveReqWatch(){if(lmLeaveReqRef&&lmLeaveReqCb)lmLeaveReqRef.off('value',lmLeaveReqCb);lmLeaveReqRef=db.ref('leave_requests');lmLeaveReqCb=snap=>{lmLeaveReqError='';lmLeaveReqRows=[];lmPilotLeaves=snap.val()||{};if(typeof lm3Apply==='function'&&document.getElementById('lm3-table-body'))lm3Apply();Object.entries(lmPilotLeaves).forEach(([code,items])=>Object.entries(items||{}).forEach(([id,r])=>{if(r&&typeof r==='object')lmLeaveReqRows.push({code,id,r})}));lmLeaveReqRows.sort((a,b)=>Number(b.r.timestamp||b.r.createdAt||0)-Number(a.r.timestamp||a.r.createdAt||0));lmLeaveReqDraw()};if(portalIsAdmin())lmLeaveReqRef.on('value',lmLeaveReqCb,e=>{lmLeaveReqError=e.code||e.message||'Read error';lmLeaveReqDraw()});else{lmLeaveReqRows=[];lmPilotLeaves={};lmScopedRequestSnapshot('leave_requests','leave').then(lmLeaveReqCb).catch(e=>{lmLeaveReqError=e.code||e.message||'Read error';lmLeaveReqDraw()});}}
function lmLeaveReqFiltered(){const q=(document.getElementById('lm-leave-q')?.value||'').trim().toLowerCase(),st=document.getElementById('lm-leave-status')?.value||'';return lmLeaveReqRows.filter(({code,r})=>(!q||lmBilingualSearch(code,r).includes(q))&&(!st||r.status===st));}
function lmLeaveReqDraw(){const el=document.getElementById('lm-leave-rows');if(!el)return;if(lmLeaveReqError){el.textContent='Firebase: '+lmLeaveReqError;return;}const rows=lmLeaveReqFiltered();if(!rows.length){el.textContent=hrText('لا توجد طلبات مطابقة','No matching requests');return;}const cols=[hrText('الكود','Code'),hrText('الاسم','Name'),hrText('النوع','Type'),hrText('من','From'),hrText('إلى','To'),hrText('الأيام التقويمية','Calendar days'),hrText('ملاحظات','Notes'),hrText('المصدر','Source'),hrText('الحالة','Status'),hrText('القرار','Action')];el.innerHTML='<table class="hr-feature-table w-full"><thead><tr>'+cols.map(c=>'<th>'+hrEscape(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(0,500).map(({code,id,r})=>{const start=Date.parse(r.startDate+'T00:00:00Z'),end=Date.parse(r.endDate+'T00:00:00Z'),days=Number.isFinite(start)&&Number.isFinite(end)&&end>=start?Math.round((end-start)/86400000)+1:'—';const actions=portalIsAdmin()&&r.status==='Pending'?'<button class="portal-action-btn" data-leave-action="Approved" data-code="'+hrEscape(code)+'" data-id="'+hrEscape(id)+'">'+hrText('اعتماد','Approve')+'</button> <button class="portal-ghost-btn" data-leave-action="Rejected" data-code="'+hrEscape(code)+'" data-id="'+hrEscape(id)+'">'+hrText('رفض','Reject')+'</button>':'—';return '<tr>'+[code,lmBilingualName(code,r.name),lmBilingualLeaveType(r.type),r.startDate||'—',r.endDate||'—',days,r.notes||'—',r.source==='PORTAL_HR'?hrText('البورتال — HR','Portal — HR'):hrText('ESS / سابق','ESS / legacy'),lmBilingualStatus(r.status)].map(v=>'<td>'+hrEscape(v)+'</td>').join('')+'<td>'+actions+'</td></tr>'}).join('')+'</tbody></table>';}
// Pilot conflict guard: reject the entire conflicting request; never silently shorten it.
async function lmLeaveConflictCheck(code,request,id){
 const [p,e,l]=await Promise.all([db.ref('shift_plans').once('value'),db.ref('shift_exceptions').once('value'),db.ref('leave_requests/'+code).once('value')]);
 const plans=p.val()||{},exceptions=e.val()||{},leaves=l.val()||{};
 const start=String(request.startDate||''),end=String(request.endDate||'');
 if(!lmV5ShiftDay(start)||!lmV5ShiftDay(end)||start>end)throw Error(hrText('فترة الإجازة غير صحيحة','Invalid leave dates'));
 const conflicts=[],replacements=[];
 for(let day=start;day<=end;day=lmV5ShiftAdd(day,1)){
  const key=lmV5ShiftKey(code,day),plan=plans[key],ex=exceptions[key];
  const rest=['A','B'].includes(String(plan?.shift||'A'))&&[5,6].includes(new Date(day+'T12:00:00Z').getUTCDay());
  const blocked=plan?.cancelled||['CANCEL','REST','LEAVE'].includes(plan?.kind)||['CANCEL','REST','RECALL','CANCEL_REST'].includes(ex?.kind)||rest;
  const overlap=Object.entries(leaves).some(([k,v])=>k!==id&&v?.status==='Approved'&&v.startDate<=day&&v.endDate>=day);
  const cancel=ex?.kind==='CANCEL'||plan?.cancelled||plan?.kind==='CANCEL';
  if(overlap||rest||plan?.kind==='REST'||plan?.kind==='LEAVE'||(ex&&ex.kind!=='CANCEL')||(blocked&&!cancel))conflicts.push(day);
  else if(cancel)replacements.push({key,day,plan,ex});
 }
 if(conflicts.length)throw Error(hrText('تعارض مع جدول أو إجازة معتمدة؛ لم يتم الخصم. راجع الأيام: ','Schedule or approved leave conflict; no deduction. Review dates: ' )+conflicts.join(', '));
 return replacements;
}
async function lmShiftLeaveGuard(rows){
 const leaves=(await db.ref('leave_requests').once('value')).val()||{};
 const conflicts=rows.filter(r=>Object.values(leaves[String(r.code)]||{}).some(v=>v?.status==='Approved'&&v.startDate<=r.date&&v.endDate>=r.date));
 if(conflicts.length)throw Error(hrText('توجد إجازات معتمدة؛ لم يتم تعديل الجدول: ','Approved leave exists; schedule unchanged: ')+conflicts.map(r=>r.code+' / '+r.date).join(', '));
}
async function lmLeaveReqDecide(code,id,status){if(!portalIsAdmin()||!/^[0-9]+$/.test(code)||!/^[\w-]+$/.test(id)||!['Approved','Rejected'].includes(status))return;const ref=db.ref('leave_requests/'+code+'/'+id);try{const snap=await ref.once('value');if(snap.val()?.status!=='Pending')throw Error(hrText('الطلب لم يعد معلقًا','Request is no longer pending'));await lmDirectorHRGate('leave_requests',code,id,snap.val(),status);if(!await lmDialog(status==='Approved'?hrText('تأكيد اعتماد الإجازة وخصم أيامها من الرصيد المحسوب؟','Approve leave and update the calculated remaining balance?'):hrText('تأكيد رفض الإجازة؟','Reject leave?'),true))return;const replacements=status==='Approved'?await lmLeaveConflictCheck(code,snap.val(),id):[];
 const updates={},now=firebase.database.ServerValue.TIMESTAMP,uid=portalAuth.currentUser.uid;
 if(replacements.length){
  if(!await lmDialog(hrText('إزالة الإلغاء واعتماد الإجازة للأيام: ','Replace cancellation with approved leave on: ')+replacements.map(x=>x.day).join(', '),true))return;
  const reason=(await fahdDialog(hrText('سبب التعديل','Replacement reason'),hrText('سبب استبدال القرار (8 أحرف على الأقل)','Replacement reason (at least 8 characters)'),'confirm',[hrText('السبب','Reason')]))?.[0]?.trim();
  if(!reason||reason.length<8)return;
  for(const {key,day,plan,ex} of replacements){
   if(!plan)throw Error(hrText('الجدول الأساسي غير موجود','Base schedule missing'));
   const next={...plan,kind:'LEAVE',cancelled:false,reason,updatedBy:uid,updatedByCode:'778',updatedAt:now};
   updates['shift_plans/'+key]=next;
   if(ex)updates['shift_exceptions/'+key]=null;
   updates['shift_audit/'+db.ref('shift_audit').push().key]={key,code,date:day,previous:plan,previousException:ex||{},next,actorUid:uid,actorCode:'778',at:now,reason,action:'CANCEL_TO_APPROVED_LEAVE',fifoImpact:{policy:'FIFO_RAW',beforeDebit:lmFifoAuditImpact(plan,ex,ex).beforeDebit,afterDebit:0,delta:-lmFifoAuditImpact(plan,ex,ex).beforeDebit},leaveRequestId:id};
  }
 }
 const path='leave_requests/'+code+'/'+id;
 updates[path+'/status']=status;updates[path+'/reviewedAt']=now;updates[path+'/reviewedBy']=uid;updates[path+'/reviewedWorkstationIP']=await lmAuditWorkstation();
 await lmAuditAttachIP(updates);await db.ref().update(updates);lmAttReadCache=null;try{await db.ref('notifications/'+code).push({title:status==='Approved'?'تم اعتماد طلب الإجازة':'تم رفض طلب الإجازة',body:String(snap.val().startDate||'')+' — '+String(snap.val().endDate||''),createdAt:firebase.database.ServerValue.TIMESTAMP,senderUid:PORTAL_ADMIN_UID});await lmDialog(hrText('تم حفظ القرار وإرسال الإشعار','Decision saved and notification sent'));}catch(e){await lmDialog(hrText('تم حفظ القرار لكن تعذر إرسال الإشعار: ','Decision saved, notification failed: ')+(e.code||e.message));}}catch(e){await lmDialog(hrText('تعذر حفظ القرار: ','Could not save decision: ')+(e.code||e.message));}}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-leave-action]');if(b)lmLeaveReqDecide(b.dataset.code,b.dataset.id,b.dataset.leaveAction)});
function lmLeaveReqExport(){const rows=lmLeaveReqFiltered(),keys=['code','name','type','startDate','endDate','notes','status','reviewedAt','reviewedBy'],q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const csv='\ufeff'+[keys.join(','),...rows.map(({code,r})=>keys.map(k=>q(k==='code'?code:r[k])).join(','))].join('\r\n'),a=document.createElement('a'),u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.href=u;a.download='leave_requests.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
(function(){const prior=renderHRFeature;renderHRFeature=function(page){const result=prior(page);if(page==='leave-balances'){const root=document.getElementById('hr-leave-balances-view');if(root){root.insertAdjacentHTML('beforeend',lmLeaveReqPanel());lmLeaveReqWatch();}}return result;};})();


/* Integrated shift workspace — V5.5.1: no external v5-shifts.js dependency. */
/* Lacto Misr V5 Shift Workspace — no payroll changes. */
const LMV5_MANAGERS=Object.freeze({'4':'production','458':'assurance','16':'control','15':'engineering'});
const LMV5_DEPT_LABELS={production:['الإنتاج','Production'],assurance:['تأكيد الجودة','Quality Assurance'],control:['رقابة الجودة','Quality Control'],engineering:['الهندسية والتطوير والمشروعات','Engineering, Development & Projects']};
const LMV5_SHIFTS={A:{hours:7},B:{hours:7},C:{hours:7},D:{hours:24,rotationDays:3,label:'Security'}};
const lmV5ShiftState={plans:{},audit:{},rows:[],loading:false};
function lmV5ShiftT(ar,en){return currentLang==='ar'?ar:en;}
function lmV5ShiftDay(s){return /^\d{4}-\d{2}-\d{2}$/.test(String(s||''))?s:'';}
function lmV5ShiftDate(s){const x=lmV5ShiftDay(s);return x?new Date(x+'T00:00:00Z'):null;}
function lmV5ShiftAdd(date,n){const d=lmV5ShiftDate(date);if(!d)return '';d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function lmV5ShiftTime(date,clock){const m=/^(\d\d):(\d\d)$/.exec(clock||'');if(!lmV5ShiftDay(date)||!m)return NaN;return Date.parse(date+'T'+clock+':00+02:00');}
function lmV5ShiftKey(code,date){return String(code).replace(/[.#$\[\]/]/g,'_')+'_'+date;}
function lmV5ShiftDept(emp){const d=lmV5Dept(emp);return lmV5Norm(d.ar||d.en);}
function lmV5ShiftScope(emp){const d=lmV5ShiftDept(emp);if(/انتاج|production/.test(d))return 'production';if(/تاكيد.*جود|assurance/.test(d))return 'assurance';if(/رقاب.*جود|control/.test(d))return 'control';if(/هندس|تطوير|مشروع|engineering|development|project/.test(d))return 'engineering';return ''}
function lmV5ShiftAllowed(emp){if(portalIsAdmin())return true;return false;} // no client-only manager authorization
function lmV5ShiftTemplate(shift,pattern,date){if(shift==='A')return {start:'09:00',end:'16:00',overnight:false};if(shift==='B')return pattern==='night'?{start:'21:00',end:'09:00',overnight:true}:pattern==='long'?{start:'09:00',end:'21:00',overnight:false}:{start:'09:00',end:'16:00',overnight:false};if(shift==='D'&&pattern==='security')return {start:'09:00',end:'09:00',overnight:true};if(shift==='C'||shift==='D')return pattern==='night'?{start:'21:00',end:'09:00',overnight:true}:{start:'09:00',end:'21:00',overnight:false};return null;}
function lmV5ShiftEval(plan,raw,context){
 // No explicit plan means Shift A for calculation only; never write a fabricated assignment.
 const effective=plan||(context?.code&&lmV5ShiftDay(context?.date)?{code:String(context.code),date:context.date,shift:'A',pattern:'short',kind:'WORK',defaulted:true}:null);
 if(!effective||effective.cancelled)return {status:effective?.cancelled?'CANCELLED':'MISSING_CONTEXT',hours:0,first:null,last:null,extra:null};
 plan=effective;
 if(plan.kind==='REST'||plan.kind==='LEAVE')return {status:plan.kind,hours:0,first:null,last:null,extra:0,protectedDay:true};
 const tpl=lmV5ShiftTemplate(plan.shift,plan.pattern,plan.date);if(!tpl)return {status:'INVALID',hours:0};
 const start=lmV5ShiftTime(plan.date,tpl.start),end=lmV5ShiftTime(tpl.overnight?lmV5ShiftAdd(plan.date,1):plan.date,tpl.end);
 // Window of shift with small tolerances. Never pair two punches outside the same shift.
 const stamps=[...new Set(raw.filter(r=>String(r.code)===String(plan.code)).map(r=>Date.parse(String(r.timestamp||(r.date+'T'+r.time)))).filter(n=>Number.isFinite(n)&&n>=start-60*60*1000&&n<=end+60*60*1000))].sort((a,b)=>a-b);
 if(!stamps.length)return {status:'NO_PUNCH',hours:0,first:null,last:null,extra:null};
 if(stamps.length<2)return {status:'SINGLE_PUNCH',hours:0,first:new Date(stamps[0]).toISOString(),last:null,extra:null};
 const first=stamps[0],last=stamps[stamps.length-1],hours=Math.max(0,(last-first)/3600000);
 let extra=null;
 if(['A','B','C'].includes(plan.shift)){
  const night=plan.shift!=='A'&&plan.pattern==='night',d=night?lmV5ShiftAdd(plan.date,1):plan.date;
  const extraStart=lmV5ShiftTime(d,night?'05:00':'17:00'),extraEnd=lmV5ShiftTime(d,night?'09:00':'21:00');
  extra=Math.max(0,Math.min(last,extraEnd)-Math.max(first,extraStart))/3600000;
 }
 // B/C monthly overtime cannot be inferred from a single day; D uses credited days, not hours.
 return {status:'PAIRED',hours:Math.round(hours*100)/100,first:new Date(first).toISOString(),last:new Date(last).toISOString(),extra:plan.kind==='CANCEL_REST'?Math.round(hours*100)/100:extra===null?null:Math.round(extra*100)/100,punches:stamps.length,restRecall:plan.kind==='CANCEL_REST'};
}
/* Shift C: deterministic nine-day rotation, anchored to an explicitly selected start date.
   Preview only: never creates unapproved assignments or payroll deductions. */
function lmV5ShiftCRotation(anchor,date,startPhase="long"){
 const a=lmV5ShiftDate(anchor),d=lmV5ShiftDate(date);
 if(!a||!d)throw Error('INVALID_ROTATION_DATE');
 const days=Math.round((d-a)/86400000);
 const phaseOffset={long:0,night:3,rest:6}[startPhase];
 if(phaseOffset===undefined)throw Error('INVALID_ROTATION_PHASE');
 const slot=((days+phaseOffset)%9+9)%9;
 return {shift:'C',date,slot,kind:slot>=6?'REST':'WORK',pattern:slot<3?'long':slot<6?'night':null,dayOfRotation:slot+1};
}
function lmV5ShiftCPreview(){
 const box=document.getElementById('lm-v5-c-rotation-result');if(!box)return;
 const anchor=document.getElementById('lm-v5-c-anchor')?.value;
 const startPhase=document.getElementById('lm-v5-c-start-phase')?.value||'long';
 const from=document.getElementById('lm-v5-from')?.value,to=document.getElementById('lm-v5-to')?.value;
 if(!anchor||!from||!to||from>to){box.textContent=lmV5ShiftT('حدد بداية الدورة ونطاق التواريخ أولًا','Choose the rotation anchor and date range');return;}
 const lines=[];for(let day=from;day<=to&&lines.length<32;day=lmV5ShiftAdd(day,1)){
  const r=lmV5ShiftCRotation(anchor,day,startPhase);
  lines.push(day+' · '+(r.kind==='REST'?lmV5ShiftT('راحة','Rest'):r.pattern==='long'?'09:00–21:00':'21:00–09:00'));
 }
 box.textContent=lines.join('  |  ');
}
/* Explicit, admin-confirmed Shift C schedule creation. Existing plans are never overwritten.
   One rotation anchor/phase per batch; select only employees sharing that starting point. */
async function lmV5ShiftCSaveRotation(){
 const msg=document.getElementById('lm-v5-message');if(!msg||!portalIsAdmin())return;
 const anchor=document.getElementById('lm-v5-c-anchor')?.value;
 const phase=document.getElementById('lm-v5-c-start-phase')?.value;
 const reason=document.getElementById('lm-v5-reason')?.value.trim()||'';
 const selected=lmV5ShiftExpandSelection();
 if(!lmV5ShiftDay(anchor)||!['long','night','rest'].includes(phase)){msg.textContent=lmV5ShiftT('اختر تاريخ بداية ونوع بداية صحيحين','Choose a valid rotation anchor and phase');return;}
 if(reason.length<4){msg.textContent=lmV5ShiftT('اكتب سبب التعيين (4 أحرف على الأقل)','Enter assignment reason (minimum 4 characters)');return;}
 if(!selected.length){msg.textContent=lmV5ShiftT('حدد أيام الموظفين المطلوب جدولتها','Select employee dates to schedule');return;}
 if(selected.length>100){msg.textContent=lmV5ShiftT('الحد الأقصى 100 يوم في العملية','Maximum 100 employee-days per operation');return;}
 // Refresh against the server to prevent replacing an assignment added by another admin.
 msg.textContent=lmV5ShiftT('جاري فحص التعارضات...','Checking existing plans...');
 try{
  const snap=await db.ref('shift_plans').once('value'),latest=snap.val()||{};
  const conflicts=selected.filter(r=>Object.prototype.hasOwnProperty.call(latest,lmV5ShiftKey(r.code,r.date)));
  const exceptions=(await db.ref('shift_exceptions').once('value')).val()||{};
  const unique=new Set(selected.map(r=>lmV5ShiftKey(r.code,r.date)));
  if(unique.size!==selected.length){msg.textContent=lmV5ShiftT('تحديد مكرر؛ أعد تحميل الجدول','Duplicate selection; refresh the table');return;}
  const exceptionCount=selected.filter(r=>exceptions[lmV5ShiftKey(r.code,r.date)]).length;
  const yes=await lmDialog(lmV5ShiftT('إعادة تعيين دورة C لعدد ','Reassign Shift C for ')+selected.length+lmV5ShiftT(' يوم، منها ',' employee-days, including ')+conflicts.length+lmV5ShiftT(' يوم محفوظ سابقًا و',' existing plans and ')+exceptionCount+lmV5ShiftT(' إجراء خاص سيتم إزالته؟ سيتم حفظ سجل التغيير، دون تعديل المرتبات أو الإجازات.',' exceptions to clear? All changes are audited; payroll and leave stay unchanged.'),true);
  if(!yes)return;
  await lmShiftLeaveGuard(selected);
  const uid=portalAuth.currentUser.uid,now=firebase.database.ServerValue.TIMESTAMP,updates={};
  for(const r of selected){
   const rotation=lmV5ShiftCRotation(anchor,r.date,phase),key=lmV5ShiftKey(r.code,r.date);
   const plan={code:r.code,date:r.date,shift:'C',pattern:rotation.pattern||'rest',kind:rotation.kind,cancelled:false,reason,department:r.dept,rotationAnchor:anchor,rotationStartPhase:phase,rotationDay:rotation.dayOfRotation,source:'C_ROTATION',updatedBy:uid,updatedByCode:'778',updatedAt:now};
   updates['shift_plans/'+key]=plan;
   if(exceptions[key])updates['shift_exceptions/'+key]=null;
   const auditKey=db.ref('shift_audit').push().key;
   updates['shift_audit/'+auditKey]={key,code:r.code,date:r.date,previous:latest[key]||{},previousException:exceptions[key]||{},next:plan,actorUid:uid,actorCode:'778',at:now,reason,action:latest[key]?'REPLACE_C_ROTATION':'CREATE_C_ROTATION'};
  }
  // Firebase multi-path update is atomic; audit is create-only in server rules.
  msg.textContent=lmV5ShiftT('جاري حفظ الجدول وسجل التدقيق...','Saving schedule and audit...');
  await lmAuditAttachIP(updates);await db.ref().update(updates);
  await lmAttAfterShiftSave();
  msg.textContent=lmV5ShiftT('تم حفظ دورة C بنجاح؛ دون أي ترحيل مالي','Shift C rotation saved; no financial posting');
  await lmV5ShiftLoad();
 }catch(e){msg.textContent=lmV5ShiftT('تعذر الحفظ: ','Save failed: ')+e.message;}
}

/* Schedule and exceptions are independent: an exception never mutates the base rotation. */
function lmV5ShiftTab(mode){
 const plan=mode==='plan';lmV5ShiftState.activeTab=mode;document.getElementById('lm-v5-plan-section').style.display=plan?'block':'none';document.getElementById('lm-v5-exception-section').style.display=plan?'none':'block';
 document.getElementById('lm-v5-tab-plan').className=(plan?'portal-action-btn':'portal-ghost-btn')+' px-4 py-2';
 document.getElementById('lm-v5-tab-exception').className=(!plan?'portal-action-btn':'portal-ghost-btn')+' px-4 py-2';
 lmV5ShiftRefresh();
}
function lmV5ShiftToggleAll(checked){document.querySelectorAll('#lm-v5-table .lm-v5-check').forEach(el=>{el.checked=!!checked;});}
function lmV5ShiftExpandSelection(){const selected=lmV5ShiftSelected();if(lmV5ShiftState.activeTab!=='plan')return selected;const rows=lmV5ShiftState.rows||[];const codes=new Set(selected.map(r=>String(r.code)));return rows.filter(r=>codes.has(String(r.code)));}

function lmSecurityRotation(anchor,date){const a=lmV5ShiftDate(anchor),d=lmV5ShiftDate(date);if(!a||!d)throw Error('INVALID_SECURITY_ANCHOR');const slot=((Math.round((d-a)/86400000)%3)+3)%3;return {kind:slot===0?'WORK':'REST',pattern:'security',slot};}
function lmV5ShiftTypeVisibility(){const security=document.getElementById('lm-v5-type')?.value==='D';const c=document.getElementById('lm-v5-type')?.value==='C';for(const id of ['lm-v5-c-anchor-wrap','lm-v5-c-phase-wrap']){const e=document.getElementById(id);if(e)e.style.display=(c||(security&&id==='lm-v5-c-anchor-wrap'))?'block':'none';}const p=document.getElementById('lm-v5-pattern-wrap');if(p)p.style.display=c?'none':'block';}
function lmV5ShiftSelected(){return [...document.querySelectorAll('.lm-v5-check:checked')].map(x=>lmV5ShiftState.rows[Number(x.value)]).filter(Boolean);}
async function lmV5ShiftSavePlan(){
 const msg=document.getElementById('lm-v5-message'),shift=document.getElementById('lm-v5-type').value,reason=document.getElementById('lm-v5-plan-reason').value.trim();
 if(shift==='D'&&!portalIsAdmin())return;
 const securityAnchor=shift==='D'?document.getElementById('lm-v5-c-anchor')?.value:null;
 if(shift==='D'&&!lmV5ShiftDay(securityAnchor)){msg.textContent=lmV5ShiftT('حدد تاريخ أول يوم عمل للأمن','Choose first Security workday');return;}
 if(shift==='C'){
  // Reuse the existing audited, conflict-protected rotation writer without coupling it to exception fields.
  const old=document.getElementById('lm-v5-reason').value;document.getElementById('lm-v5-reason').value=reason;
  try{await lmV5ShiftCSaveRotation();}finally{document.getElementById('lm-v5-reason').value=old;}
  return;
 }
 const rows=lmV5ShiftExpandSelection();if(!rows.length||rows.length>100||reason.length<4){msg.textContent=lmV5ShiftT('حدد 1–100 يوم واكتب سببًا واضحًا','Select 1–100 days and enter a reason');return;}
 const pattern=document.getElementById('lm-v5-pattern').value;if(shift==='A'&&pattern!=='short'){msg.textContent=lmV5ShiftT('الوردية A بالنمط القصير فقط','Shift A requires the short pattern');return;}
 const [planSnap,exSnap]=await Promise.all([db.ref('shift_plans').once('value'),db.ref('shift_exceptions').once('value')]);
 const latest=planSnap.val()||{},exceptions=exSnap.val()||{};
 const existingCount=rows.filter(r=>latest[lmV5ShiftKey(r.code,r.date)]).length;
 const exceptionCount=rows.filter(r=>exceptions[lmV5ShiftKey(r.code,r.date)]).length;
 if(!await lmDialog(lmV5ShiftT('حفظ جدول جديد لعدد ','Save schedule for ')+rows.length+lmV5ShiftT(' يوم؟ سيتم استبدال ',' days? Replace ')+existingCount+lmV5ShiftT(' يوم محفوظ ومسح ',' existing plans and clear ')+exceptionCount+lmV5ShiftT(' إجراء خاص في الفترة المحددة فقط. كل التغييرات تُسجّل.',' exceptions in selected dates only. All changes are audited.'),true))return;
 const updates={},uid=portalAuth.currentUser.uid,now=firebase.database.ServerValue.TIMESTAMP;
 for(const r of rows){const key=lmV5ShiftKey(r.code,r.date),plan={code:r.code,date:r.date,shift,pattern,kind:shift==='D'?lmSecurityRotation(securityAnchor,r.date).kind:'WORK',...(shift==='D'?{rotationAnchor:securityAnchor,source:'SECURITY_ROTATION'}:{}),cancelled:false,reason,department:r.dept,updatedBy:uid,updatedByCode:'778',updatedAt:now};updates['shift_plans/'+key]=plan;if(exceptions[key])updates['shift_exceptions/'+key]=null;updates['shift_audit/'+db.ref('shift_audit').push().key]={key,code:r.code,date:r.date,previous:latest[key]||{},previousException:exceptions[key]||{},next:plan,actorUid:uid,actorCode:'778',at:now,reason,action:latest[key]?'REPLACE_SCHEDULE':'ASSIGN_SCHEDULE'};}
 try{await lmShiftLeaveGuard(rows);await lmAuditAttachIP(updates);await db.ref().update(updates);await lmAttAfterShiftSave();await lmV5ShiftLoad();msg.textContent=lmV5ShiftT('تم حفظ الجدول','Schedule saved');}catch(e){msg.textContent=e.message;}
}
async function lmV5ShiftSaveExtension(remove=false){
 const msg=document.getElementById('lm-v5-message'),rows=lmV5ShiftSelected(),reason=document.getElementById('lm-v5-reason').value.trim();
 const endDate=document.getElementById('lm-v5-extension-date').value,endTime=document.getElementById('lm-v5-extension-time').value;
 if(!portalIsAdmin()||rows.length!==1||reason.length<4){msg.textContent=lmV5ShiftT('حدد يوم موظف واحد واكتب السبب','Select one employee-day and enter a reason');return;}
 const r=rows[0],key=lmV5ShiftKey(r.code,r.date);
 try{
 const [pSnap,eSnap]=await Promise.all([db.ref('shift_plans/'+key).once('value'),db.ref('shift_exceptions/'+key).once('value')]);
 const p=pSnap.val(),ex=eSnap.val(),prev=p?.extension||null;
 if(!p||p.kind!=='WORK'||p.cancelled||ex?.kind==='CANCEL'||ex?.kind==='REST'){throw Error(lmV5ShiftT('يلزم يوم عمل قائم غير ملغى','Active non-cancelled workday required'));}
 if(remove&&!prev)throw Error(lmV5ShiftT('لا يوجد استمرار مسجل','No registered extension'));
 const pattern=String(p.pattern||''),shift=String(p.shift||'');
 const overnight=pattern==='night'||(shift==='D'&&pattern==='security');
 const normalEndDate=overnight?lmV5ShiftAdd(r.date,1):r.date;
 const normalEnd=normalEndDate+'T'+(overnight?'09:00':pattern==='long'?'21:00':'16:00');
 const end=endDate+'T'+endTime;
 if(!remove&&(!lmV5ShiftDay(endDate)||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(endTime)||end<=normalEnd||endDate>lmV5ShiftAdd(normalEndDate,1)))throw Error(lmV5ShiftT('حدد نهاية صحيحة بعد نهاية الوردية وحتى اليوم التالي لها','Choose an end after the scheduled end, no later than the following day'));
 if(!await lmDialog(lmV5ShiftT('تأكيد تسجيل أو إزالة استمرار العمل دون ترحيل مالي؟','Confirm extension change without payroll posting?'),true))return;
 const uid=portalAuth.currentUser.uid,now=firebase.database.ServerValue.TIMESTAMP;
 const next=remove?null:{code:r.code,date:r.date,shift,pattern,normalEnd,endDate,endTime,reason,approvedBy:uid,approvedAt:now,status:'APPROVED_REGISTRATION'};
 const updates={};updates['shift_plans/'+key+'/extension']=next;
 updates['shift_audit/'+db.ref('shift_audit').push().key]={key,code:r.code,date:r.date,previous:prev||{},next:next||{},actorUid:uid,actorCode:'778',at:now,reason,action:remove?'EXTENSION_REMOVE':'EXTENSION_REGISTER'};
 await lmShiftLeaveGuard(rows);await lmAuditAttachIP(updates);await db.ref().update(updates);await lmAttAfterShiftSave();await lmV5ShiftLoad();
 msg.textContent=lmV5ShiftT('تم حفظ الإجراء؛ حساب ساعات الاستمرار لم يُفعّل بعد','Saved; extension hour calculation is not enabled yet');
 }catch(e){msg.textContent=e.message;}
}
async function lmV5ShiftSaveException(){
 const msg=document.getElementById('lm-v5-message'),rows=lmV5ShiftSelected(),kind=document.getElementById('lm-v5-action').value,reason=document.getElementById('lm-v5-reason').value.trim();
 if(kind==='EXTENSION'||kind==='REMOVE_EXTENSION')return lmV5ShiftSaveExtension(kind==='REMOVE_EXTENSION');
 if(!portalIsAdmin()||!rows.length||rows.length>100||reason.length<4){msg.textContent=lmV5ShiftT('حدد 1–100 يوم واكتب سببًا واضحًا','Select 1–100 days and enter a reason');return;}
 const [plansSnap,exceptionsSnap]=await Promise.all([db.ref('shift_plans').once('value'),db.ref('shift_exceptions').once('value')]);const plans=plansSnap.val()||{},existing=exceptionsSnap.val()||{};
 if(rows.some(r=>plans[lmV5ShiftKey(r.code,r.date)]?.extension)&&kind!=='CLEAR'){msg.textContent=lmV5ShiftT('أزل استمرار العمل أولًا قبل تغيير الإجراء','Remove extension before changing the exception');return;}
 if(rows.some(r=>!plans[lmV5ShiftKey(r.code,r.date)])){msg.textContent=lmV5ShiftT('يجب حفظ الجدول الأساسي قبل الإجراء الخاص','Save the base schedule before adding an exception');return;}
 if(rows.some(r=>{const base=plans[lmV5ShiftKey(r.code,r.date)];return kind==='CANCEL'&&base.kind==='REST'||kind==='CANCEL_REST'&&base.kind!=='REST';})){msg.textContent=lmV5ShiftT('الإلغاء ليوم عمل والاستدعاء ليوم راحة فقط','Cancellation requires workday; recall requires rest day');return;}
 if(!await lmDialog(lmV5ShiftT('تأكيد الإجراء دون تغيير جدول الوردية الأساسي؟','Confirm exception without changing the base schedule?'),true))return;
 const updates={},uid=portalAuth.currentUser.uid,now=firebase.database.ServerValue.TIMESTAMP;
 if(kind==='REMOVE_CANCEL'&&rows.some(r=>existing[lmV5ShiftKey(r.code,r.date)]?.kind!=='CANCEL')){msg.textContent=lmV5ShiftT('حدد أيامًا ملغاة فقط','Select cancelled workdays only');return;}
 if(kind==='CLEAR'&&rows.some(r=>!existing[lmV5ShiftKey(r.code,r.date)])){msg.textContent=lmV5ShiftT('حدد أيامًا بها إجراء خاص مسجل فقط','Select days with an existing exception only');return;}
 for(const r of rows){const key=lmV5ShiftKey(r.code,r.date),prev=existing[key]||null,next=['CLEAR','REMOVE_CANCEL'].includes(kind)?null:{code:r.code,date:r.date,kind,reason,shift:plans[key].shift,baseKind:plans[key].kind,updatedBy:uid,updatedAt:now};updates['shift_exceptions/'+key]=next;updates['shift_audit/'+db.ref('shift_audit').push().key]={key,code:r.code,date:r.date,previous:prev||{},next:next||{},actorUid:uid,actorCode:'778',at:now,reason,action:'EXCEPTION_'+kind,fifoImpact:lmFifoAuditImpact(plans[key],prev,next)};}
 try{await lmShiftLeaveGuard(rows);await lmAuditAttachIP(updates);await db.ref().update(updates);await lmAttAfterShiftSave();await lmV5ShiftLoad();if(kind==='REMOVE_CANCEL'){msg.textContent=lmV5ShiftT('تمت إزالة الإلغاء؛ افتح سجل الحضور لمراجعة البصمات والحسابات','Cancellation removed; open attendance to review punches and calculations');if(document.getElementById('lm-att-table')&&!lmAttWorkspace.loading){await lmAttLoad();const daily=lmAttWorkHourRows(lmAttWorkspace.rows||[]);const notes=rows.map(r=>{const d=daily.find(x=>String(x.code)===String(r.code)&&x.date===r.date);return r.code+' / '+r.date+': '+(d?.hours!=null?lmV5ShiftT('تمت إعادة تقييم الحضور','Attendance recalculated'):lmV5ShiftT('لا توجد بصمات مكتملة؛ راجع السجل','No complete punches; review attendance'));});msg.textContent+=' — '+notes.join(' | ');}}else msg.textContent=lmV5ShiftT('تم حفظ الإجراء دون تعديل الوردية','Exception saved; base schedule unchanged');}catch(e){msg.textContent=e.message;}
}
function lmV5ShiftClose(){document.getElementById('lm-v5-shift-modal')?.remove();}
// Read-only cycle preview in shift management. Never posts hours to payroll.
function lmV5ShiftCyclePreview(){
 const out=document.getElementById('lm-v5-cycle-preview');if(!out)return;
 try{
  const p=LactoPayrollCycle.schedule(lmPayrollState.month,lmSafeCycleSettings());
  out.textContent=lmV5ShiftT('دورة المرتبات الحالية: ','Current payroll cycle: ')+p.start+' → '+p.lastAttendanceDate;
 }catch(e){out.textContent=e.message;}
}
/* Shift-specific scheduling options; advisory notices never mutate payroll or leave balances. */
function lmV5ShiftPatternOptions(){
 const shift=document.getElementById('lm-v5-type')?.value,el=document.getElementById('lm-v5-pattern');if(!el)return;
 const options={A:[['short','09:00–16:00']],B:[['short','09:00–16:00'],['long','09:00–21:00'],['night','21:00–09:00']],C:[['long','09:00–21:00 (3 days)'],['night','21:00–09:00 (3 days)']],D:[['security','09:00–09:00 (+1) / 24h']]};
 const old=el.value;el.innerHTML=(options[shift]||options.A).map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('');if((options[shift]||[]).some(x=>x[0]===old))el.value=old;
 lmV5ShiftActionNotice();
}
function lmV5ShiftActionNotice(){
 const el=document.getElementById('lm-v5-policy-notice');if(!el)return;
 const shift=document.getElementById('lm-v5-type')?.value,action=document.getElementById('lm-v5-action')?.value;
 let ar='',en='';
 if(['B','C'].includes(shift)&&action==='CANCEL'){ar='إلغاء وردية: 7 ساعات من الإضافي أو إجازة معتمدة.';en='Shift cancellation: 7 overtime hours or approved leave.';}
 else if(shift==='C'&&action==='CANCEL_REST'){ar='تنبيه: استدعاء موظف C أثناء الراحة يُحتسب عملًا إضافيًا بعد إثبات الحضور الفعلي. لا تُنشأ ساعات من مجرد الجدولة.';en='Alert: C rest-day recall earns overtime only after verified attendance; scheduling alone creates no hours.';}
 else if(shift==='D'){ar='Security: 24 ساعة عمل / 48 ساعة راحة. حدد تاريخ أول يوم عمل؛ التسوية المالية غير مفعلة.';en='Security: 24h work / 48h rest. Choose first workday; financial settlement is disabled.';}
 else if(shift==='B'||shift==='C'){ar='الحساب حسب أيام الحضور والإضافي الفعلي.';en='Calculated from attendance days and actual overtime.';}
 else {ar='الوردية A: 09:00–16:00، والإضافي وفق قواعد الحضور المعتمدة. لا تُخصم إجازات أو مرتبات من شاشة الجدولة.';en='Shift A: 09:00–16:00. Overtime follows approved attendance rules; scheduling does not deduct leave or salary.';}
 el.textContent=lmV5ShiftT(ar,en);
}
function lmV5ShiftOpen(){
 if(!portalIsAdmin()){lmDialog(lmV5ShiftT('تحتاج صلاحية إدارية موثقة. صلاحيات المديرين ستُفعّل بعد إنشاء حسابات Firebase Auth وربطها.','Verified admin required. Manager access requires Firebase Auth identity mapping.'));return;}
 lmV5ShiftClose();const wrap=document.createElement('div');wrap.id='lm-v5-shift-modal';wrap.style.cssText='position:fixed;inset:0;z-index:100001;background:rgba(1,8,20,.88);display:flex;align-items:center;justify-content:center;padding:14px';wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');
 wrap.innerHTML=`<div dir="${currentLang==='ar'?'rtl':'ltr'}" style="background:#0e1b31;border:1px solid #2676a0;border-radius:18px;padding:20px;width:min(1180px,98vw);max-height:94vh;overflow:auto;color:#e2e8f0"><div class="flex justify-between items-center mb-3"><h2 class="font-bold text-sky-300 text-xl">${lmV5ShiftT('إدارة الورديات','Shift management')}</h2><button type="button" class="portal-ghost-btn" onclick="lmV5ShiftClose()">✕</button></div><div class="grid grid-cols-1 md:grid-cols-4 gap-2 mb-3"><label>${lmV5ShiftT('الإدارة','Department')}<select class="hr-feature-input w-full" id="lm-v5-dept" onchange="lmV5ShiftRefresh()"></select></label><label>${lmV5ShiftT('الكود أو الاسم','Code / name')}<input class="hr-feature-input w-full" id="lm-v5-search" oninput="lmV5ShiftRefresh()"></label><label>${lmV5ShiftT('من','From')}<input class="hr-feature-input w-full" id="lm-v5-from" type="date" onchange="lmV5ShiftRefresh()"></label><label>${lmV5ShiftT('إلى','To')}<input class="hr-feature-input w-full" id="lm-v5-to" type="date" onchange="lmV5ShiftRefresh()"></label></div><div class="flex flex-wrap gap-2 mb-3"><button id="lm-v5-tab-plan" type="button" class="portal-action-btn px-4 py-2" onclick="lmV5ShiftTab('plan')">${lmV5ShiftT('تعيين الورديات','Assign schedules')}</button><button id="lm-v5-tab-exception" type="button" class="portal-ghost-btn px-4 py-2" onclick="lmV5ShiftTab('exception')">${lmV5ShiftT('الإلغاء والاستدعاء','Cancellation & recall')}</button><button type="button" class="portal-ghost-btn px-3 py-2" onclick="lmV5ShiftLoad()">${lmV5ShiftT('تحديث','Refresh')}</button><button type="button" class="portal-ghost-btn px-3 py-2" onclick="lmV5ShiftExport()">CSV</button></div><section id="lm-v5-plan-section" class="p-3 mb-3 rounded-xl border border-sky-700/50"><div class="grid grid-cols-1 md:grid-cols-4 gap-3"><label>${lmV5ShiftT('الوردية','Shift')}<select class="hr-feature-input w-full" id="lm-v5-type" onchange="lmV5ShiftPatternOptions();lmV5ShiftTypeVisibility()"><option>A</option><option>B</option><option>C</option><option value="D">D — Security</option></select></label><label id="lm-v5-pattern-wrap">${lmV5ShiftT('النمط','Pattern')}<select class="hr-feature-input w-full" id="lm-v5-pattern"><option value="short">09:00–16:00</option><option value="long">09:00–21:00</option><option value="night">21:00–09:00</option></select></label><label id="lm-v5-c-anchor-wrap" style="display:none">${lmV5ShiftT('تاريخ بداية الدورة','Rotation start date')}<input class="hr-feature-input w-full" type="date" id="lm-v5-c-anchor"></label><label id="lm-v5-c-phase-wrap" style="display:none">${lmV5ShiftT('بداية الدورة','Starting phase')}<select class="hr-feature-input w-full" id="lm-v5-c-start-phase"><option value="long">${lmV5ShiftT('صباحي','Day')}</option><option value="night">${lmV5ShiftT('ليلي','Night')}</option><option value="rest">${lmV5ShiftT('راحة','Rest')}</option></select></label></div><label class="block mt-3">${lmV5ShiftT('سبب التعيين','Assignment reason')}<input class="hr-feature-input w-full" id="lm-v5-plan-reason" maxlength="250"></label><button class="portal-action-btn px-4 py-2 mt-3" type="button" onclick="lmV5ShiftSavePlan()">${lmV5ShiftT('حفظ الجدول المحدد','Save selected schedule')}</button></section><section id="lm-v5-exception-section" style="display:none" class="p-3 mb-3 rounded-xl border border-sky-700/50"><div class="grid grid-cols-1 md:grid-cols-2 gap-3"><label>${lmV5ShiftT('الإجراء','Action')}<select class="hr-feature-input w-full" id="lm-v5-action"><option value="CANCEL">${lmV5ShiftT('إلغاء يوم عمل','Cancel workday')}</option><option value="CANCEL_REST">${lmV5ShiftT('استدعاء في يوم راحة','Recall on rest day')}</option><option value="EXTENSION">${lmV5ShiftT('استمرار عمل','Shift extension')}</option><option value="REMOVE_EXTENSION">${lmV5ShiftT('إزالة استمرار العمل','Remove extension')}</option><option value="REMOVE_CANCEL">${lmV5ShiftT('إزالة إلغاء وردية','Remove shift cancellation')}</option><option value="CLEAR">${lmV5ShiftT('إزالة الإجراء الخاص والعودة للجدول','Clear special action / restore schedule')}</option></select></label><label>${lmV5ShiftT('السبب','Reason')}<input class="hr-feature-input w-full" id="lm-v5-reason" maxlength="250"></label><label>${lmV5ShiftT('تاريخ نهاية الاستمرار','Extension end date')}<input class="hr-feature-input w-full" type="date" id="lm-v5-extension-date"></label><label>${lmV5ShiftT('وقت نهاية الاستمرار','Extension end time')}<input class="hr-feature-input w-full" type="time" id="lm-v5-extension-time"></label></div><button type="button" class="portal-action-btn px-4 py-2 mt-3" onclick="lmV5ShiftSaveException()">${lmV5ShiftT('حفظ الإجراء للأيام المحددة','Save exception for selected days')}</button></section><div id="lm-v5-message" role="status" aria-live="polite" class="text-xs text-sky-300 mb-2"></div><div id="lm-v5-table" class="overflow-x-auto text-sm"></div></div>`;
 wrap.addEventListener('click',e=>{if(e.target===wrap)lmV5ShiftClose()});document.body.append(wrap);
 lmPortalTimePicker(document.getElementById('lm-v5-extension-time'));
 const de=document.getElementById('lm-v5-dept');de.innerHTML='<option value="">'+lmV5ShiftT('كل الإدارات','All departments')+'</option>'+Object.entries(LMV5_DEPT_LABELS).map(([k,v])=>'<option value="'+k+'">'+hrEscape(v[currentLang==='ar'?0:1])+'</option>').join('');
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());document.getElementById('lm-v5-from').value=today;document.getElementById('lm-v5-to').value=today;document.getElementById('lm-v5-c-anchor').value=today;lmV5ShiftPatternOptions();lmV5ShiftTypeVisibility();lmV5ShiftTab('plan');lmV5ShiftLoad();
}
async function lmV5ShiftLoad(){const msg=document.getElementById('lm-v5-message');if(!msg)return;msg.textContent=lmV5ShiftT('جاري تحميل الورديات...','Loading shifts...');try{const [a,b,c]=await Promise.all([db.ref('shift_plans').once('value'),db.ref('shift_audit').limitToLast(100).once('value'),db.ref('shift_exceptions').once('value')]);lmV5ShiftState.plans=a.val()||{};lmV5ShiftState.audit=b.val()||{};lmV5ShiftState.exceptions=c.val()||{};msg.textContent='';lmV5ShiftRefresh()}catch(e){msg.textContent=lmV5ShiftT('تعذر القراءة: ','Read failed: ')+e.message;}}
function lmV5ShiftEmployees(){const dept=document.getElementById('lm-v5-dept')?.value||'',q=lmV5Norm(document.getElementById('lm-v5-search')?.value||'');return (allEmployees||[]).filter(e=>{const code=getEmployeeCode(e);return code&&lmV5ShiftAllowed(e)&&(!dept||lmV5ShiftScope(e)===dept)&&(!q||lmV5Norm(code).includes(q)||lmV5Norm(e['اسم الموظف ']||'').includes(q)||lmV5Norm(e['emp_name _en']||'').includes(q));});}
function lmV5ShiftRefresh(){const table=document.getElementById('lm-v5-table');if(!table)return;const emps=lmV5ShiftEmployees(),from=document.getElementById('lm-v5-from')?.value,to=document.getElementById('lm-v5-to')?.value;let dates=[];if(lmV5ShiftDay(from)&&lmV5ShiftDay(to)&&from<=to){for(let d=from;d<=to&&dates.length<32;d=lmV5ShiftAdd(d,1))dates.push(d)}if(lmV5ShiftDate(from)&&lmV5ShiftDate(to)&&(lmV5ShiftDate(to)-lmV5ShiftDate(from))/86400000>=32){table.textContent=lmV5ShiftT('الحد الأقصى 32 يومًا','Maximum range 32 days');return;}if(!dates.length){table.textContent=lmV5ShiftT('اختر نطاق تاريخ صحيحًا حتى 32 يومًا','Choose a valid range up to 32 days');return;}
 const rows=[];for(const e of emps)for(const date of dates){const code=getEmployeeCode(e),key=lmV5ShiftKey(code,date);rows.push({code,date,name:getEmployeeName(e),dept:lmV5ShiftScope(e),plan:lmV5ShiftState.plans[key]||null,exception:(lmV5ShiftState.exceptions||{})[key]||null});}
 lmV5ShiftState.rows=rows;
 const planning=lmV5ShiftState.activeTab!=='exception';
 const display=planning?emps.map(e=>{const code=getEmployeeCode(e),days=rows.filter(r=>String(r.code)===String(code)),first=days.find(r=>r.plan),types=[...new Set(days.filter(r=>r.plan).map(r=>r.plan.shift))];return {code,name:getEmployeeName(e),days,first,types};}):rows;
 const head=planning?[lmV5ShiftT('تحديد','Select'),lmV5ShiftT('الكود','Code'),lmV5ShiftT('الموظف','Employee'),lmV5ShiftT('الوردية الحالية','Current shift'),lmV5ShiftT('بداية الدورة','Rotation start'),lmV5ShiftT('أيام محفوظة','Saved days')]:[lmV5ShiftT('تحديد','Select'),lmV5ShiftT('الكود','Code'),lmV5ShiftT('الموظف','Employee'),lmV5ShiftT('التاريخ','Date'),lmV5ShiftT('الوردية','Shift'),lmV5ShiftT('الحالة','Status'),lmV5ShiftT('إجراء خاص','Exception')];
 const html=display.slice(0,400).map(r=>{const index=planning?rows.findIndex(x=>String(x.code)===String(r.code)):rows.indexOf(r);const cols=planning?[r.code,r.name,r.types.length?r.types.join(' / '):lmV5ShiftT('غير معين','Not assigned'),r.first?.plan?.rotationAnchor||'—',r.days.filter(x=>x.plan).length+' / '+r.days.length]:[r.code,r.name,r.date,r.plan?.shift||'—',r.plan?.kind||'—',[r.exception?.kind,r.plan?.extension?lmV5ShiftT('استمرار حتى ','Extension until ')+r.plan.extension.endDate+' '+r.plan.extension.endTime:''].filter(Boolean).join(' / ')||'—'];return '<tr><td><input type="checkbox" class="lm-v5-check" value="'+index+'"></td>'+cols.map(c=>'<td>'+hrEscape(String(c??''))+'</td>').join('')+'</tr>';}).join('');
 table.innerHTML='<div class="flex items-center justify-between gap-3 mb-2"><span class="text-xs text-slate-400">'+display.length+' '+(planning?lmV5ShiftT('موظف','employees'):lmV5ShiftT('يوم','days'))+'</span><label class="text-xs text-sky-300" style="display:flex;align-items:center;gap:7px;cursor:pointer"><input type="checkbox" onchange="lmV5ShiftToggleAll(this.checked)">'+lmV5ShiftT('تحديد الكل','Select all')+'</label></div><table class="hr-feature-table w-full"><thead><tr><th>'+lmV5ShiftT('تحديد','Select')+'</th>'+head.slice(1).map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+html+'</tbody></table>'+(display.length>400?'<p class="text-xs text-amber-300">'+lmV5ShiftT('اعرض مجموعة أصغر بالفلاتر لتحديد كل النتائج','Narrow filters to select all displayed results')+'</p>':'');}

async function lmV5ShiftApply(){const msg=document.getElementById('lm-v5-message');if(!portalIsAdmin())return;const indexes=[...document.querySelectorAll('.lm-v5-check:checked')].map(x=>Number(x.value)),rows=indexes.map(i=>lmV5ShiftState.rows[i]).filter(Boolean);if(!rows.length){msg.textContent=lmV5ShiftT('حدد موظفًا واحدًا على الأقل','Select employees');return;}if(rows.length>100){msg.textContent=lmV5ShiftT('الحد الأقصى 100 تعديل في المرة','Maximum 100 changes');return;}
 const shift=document.getElementById('lm-v5-type').value,pattern=document.getElementById('lm-v5-pattern').value,action=document.getElementById('lm-v5-action').value,reason=document.getElementById('lm-v5-reason').value.trim();if(reason.length<4){msg.textContent=lmV5ShiftT('اكتب سببًا واضحًا (4 أحرف على الأقل)','Enter a reason (at least 4 characters)');return;}
 if(shift==='A'&&pattern!=='short'&&(action==='WORK'||action==='CANCEL_REST')){msg.textContent=lmV5ShiftT('الوردية A أساسية 09–16، والإضافي 17–21؛ اختر النمط القصير','Shift A is 09–16, overtime 17–21; select short');return;}
 if(shift==='C'&&pattern==='short'&&(action==='WORK'||action==='CANCEL_REST')){msg.textContent=lmV5ShiftT('الوردية C تتطلب 12 ساعة صباحًا أو ليلًا','Shift C requires 12-hour day/night');return;}
 const ok=await lmDialog(lmV5ShiftT('تأكيد حفظ '+rows.length+' تعديل وردية مع تسجيل التدقيق؟','Save '+rows.length+' shift changes with audit trail?'),true);if(!ok)return;
 msg.textContent=lmV5ShiftT('جاري الحفظ...','Saving...');const updates={};const uid=portalAuth.currentUser.uid,now=firebase.database.ServerValue.TIMESTAMP;
 for(const r of rows){const key=lmV5ShiftKey(r.code,r.date),previous=lmV5ShiftState.plans[key]||null,plan={code:r.code,date:r.date,shift,pattern,kind:action,cancelled:action==='CANCEL',reason,department:r.dept,updatedBy:uid,updatedByCode:'778',updatedAt:now};updates['shift_plans/'+key]=plan;const auditKey=db.ref('shift_audit').push().key;updates['shift_audit/'+auditKey]={key,code:r.code,date:r.date,previous:previous||{},next:plan,actorUid:uid,actorCode:'778',at:now,reason};}
 try{await lmAuditAttachIP(updates);await db.ref().update(updates);await lmAttAfterShiftSave();msg.textContent=lmV5ShiftT('تم الحفظ مع سجل التدقيق','Saved with audit trail');await lmV5ShiftLoad()}catch(e){msg.textContent=lmV5ShiftT('فشل الحفظ: ','Save failed: ')+e.message;}}
function lmV5ShiftExport(){const rows=lmV5ShiftState.rows||[];if(!rows.length)return;const cols=['code','name','department','date','shift','pattern','kind','reason'];const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';const csv='\ufeff'+[cols.join(','),...rows.map(r=>[r.code,r.name,r.dept,r.date,r.plan?.shift,r.plan?.pattern,r.plan?.kind,r.plan?.reason].map(q).join(','))].join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='shift_plans_v5.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

/* V5.5.4: pure chronological overtime ledger. Cancellation debits carry forward
   without approval, but never erase source events or create negative payable hours.
   Call with time-ordered events {date, type:'EARN'|'CANCEL', hours?, id?}.
   Cancellation always debits seven hours, regardless of an event's hours field. */
function lmV554OvertimeLedger(events, openingDebit=0){
 const round=n=>Math.round(n*100)/100;
 let debt=Math.max(0,Number(openingDebit)||0),payable=0;
 const seen=new Set(),history=[];
 const sorted=[...(Array.isArray(events)?events:[])].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
 for(const event of sorted){
  if(!event||!['EARN','CANCEL'].includes(event.type))continue;
  const id=String(event.id||'');if(id&&seen.has(id))continue;if(id)seen.add(id);
  if(event.type==='CANCEL'){
   const offset=Math.min(payable,7);payable=round(payable-offset);debt=round(debt+7-offset);
  }else{
   const hours=Number(event.hours);if(!Number.isFinite(hours)||hours<=0)continue;
   const offset=Math.min(debt,hours);debt=round(debt-offset);payable=round(payable+hours-offset);
  }
  history.push({id,date:event.date,type:event.type,payableHours:payable,carriedDebitHours:debt});
 }
 return {payableHours:round(payable),carriedDebitHours:round(debt),history};
}
/* V5.5 deterministic shift rules: calculations only, never payroll posting. */

function lmV55ShiftMonthly(shift, entries){
 const items=Array.isArray(entries)?entries:[];
 const worked=items.reduce((n,x)=>n+(x.status==='PAIRED'&&Number.isFinite(Number(x.hours))?Math.max(0,Number(x.hours)):0),0);
 const missing=items.filter(x=>x.status==='SINGLE_PUNCH'||x.status==='NO_PUNCH'||x.status==='INVALID').length;
 const round=n=>Math.round(n*100)/100;
 if(shift==='A')return {shift,workedHours:round(worked),overtimeHours:round(items.reduce((n,x)=>n+(Number(x.extra)||0),0)),incompleteDays:missing,ready:missing===0&&items.length>0};
 if(shift==='B'||shift==='C'){
  const cancelled=new Set(items.filter(x=>x.status==='CANCELLED'&&!items.some(y=>y.date===x.date&&y.status==='LEAVE')).map(x=>x.date)).size;
  const restRecall=items.reduce((n,x)=>n+(x.restRecall===true&&x.status==='PAIRED'?Math.max(0,Number(x.hours)||0):0),0);
  const earned=items.filter(x=>x.status==='PAIRED').reduce((n,x)=>n+Math.max(0,Number(x.extra??x.ot??(x.restRecall?x.hours:0))||0),0);
  return {shift,workedHours:round(worked),overtimeHours:round(Math.max(0,earned-cancelled*7)),carriedDebitHours:round(Math.max(0,cancelled*7-earned)),cancelledShifts:cancelled,restRecallHours:round(restRecall),incompleteDays:missing,ready:missing===0&&items.length>0&&items.every(x=>x.status!=='PAIRED'||x.extra!=null||x.ot!=null||x.restRecall===true)};
 }
 if(shift==='D'){
  if(items.some(x=>x.pattern==='security'||x.source==='SECURITY_ROTATION'))return {shift,workedHours:round(worked),ready:false,error:'SECURITY_ENGINE_PENDING'};
  const credited=items.filter(x=>['PAIRED','LEAVE','REST','CANCELLED','SICK'].includes(x.status)).length;
  return {shift,targetDays:19,creditedDays:Math.min(19,credited),differenceDays:19-credited,workedHours:round(worked),overtimeHours:null,incompleteDays:missing,ready:missing===0&&credited>=19};
 }
 return {shift,error:'UNKNOWN_SHIFT',ready:false};
}



// Annual raise: read-only preview. No employee/Firebase writes are performed.
// Company policy: count any partial hiring month as a full calendar month.
const LM_ANNUAL_RAISE = Object.freeze({
  calculate({hireDate,decemberInsuranceWage,decemberGross,year,rate=7}){
    const yr=Number(year),pct=Number(rate),w=Number(decemberInsuranceWage),gross=Number(decemberGross);
    const h=lm8Date(hireDate);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(h)||!Number.isInteger(yr)||yr<2000||yr>2100||!Number.isFinite(pct)||pct<0||pct>100||!Number.isFinite(w)||w<=0||!Number.isFinite(gross)||gross<0)return {ok:false,reason:'INVALID_INPUT'};
    const [hy,hm,hd]=h.split('-').map(Number);
    if(hm<1||hm>12||hd<1||hd>31||new Date(Date.UTC(hy,hm-1,hd)).toISOString().slice(0,10)!==h)return {ok:false,reason:'INVALID_HIRE_DATE'};
    // January of year Y uses the previous December wage; hires in Y are ineligible.
    if(hy>=yr)return {ok:false,reason:'NOT_HIRED_BY_DECEMBER'};
    const months=hy<yr-1?12:13-hm;
    const effectiveRate=pct*months/12;
    const increase=Math.round((w*effectiveRate/100+Number.EPSILON)*100)/100;
    const updatedGross=Math.round((gross+increase+Number.EPSILON)*100)/100;
    return {ok:true,year:yr,months,rate:pct,effectiveRate,increase,updatedGross,rawSuggestedInsuranceWage:updatedGross/1.3};
  }
});
function lmRaiseNum(v){
 if(typeof v==='number')return Number.isFinite(v)?v:NaN;
 const s=String(v??'').replace(/[\s,،]/g,'').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
 return s!==''?Number(s):NaN;
}
function lmRaiseField(emp,keys){return lmBField(emp,keys);}
function lmRaiseRow(e,year,rate){
 const hire=lmRaiseField(e,['تاريخ التعيين','date_of_hiring','hireDate','hire date']);
 const wage=lmRaiseNum(lmRaiseField(e,['أجر الاشتراك التأميني','insuranceContributionWage','insuranceWage','insuredWage']));
 const gross=lmRaiseNum(lmRaiseField(e,['الراتب الشامل','المرتب الشامل','gross salary','gross_salary','total salary','الشامل','الاجر الشامل','الأجر الشامل','comprehensiveSalary','grossSalary']));
 const calc=LM_ANNUAL_RAISE.calculate({hireDate:hire,decemberInsuranceWage:wage,decemberGross:gross,year,rate});
 // The current employee record is NOT a historical December snapshot.
 return {e,hire:lm8Date(hire)||'',wage,gross,calc};
}
function lmAnnualRaisePreview(){
 const d=document.getElementById('hr-payroll-view');if(!d)return;
 const year=Number(document.getElementById('lm-raise-year')?.value)||2027;
 const rate=Number(document.getElementById('lm-raise-rate')?.value??7);
 const rows=allEmployees.map(e=>lmRaiseRow(e,year,rate));
 const valid=rows.filter(r=>r.calc.ok);
 d.innerHTML=`<h1 class="text-2xl font-extrabold mb-2">${hrText('المرتبات — محاكاة العلاوة السنوية','Payroll — Annual raise preview')}</h1>
 <p class="text-amber-300 text-sm mb-4">${hrText('معاينة فقط — لا يتم تعديل أي بيانات. الأجور المعروضة من سجل الموظف الحالي وليست بالضرورة أرصدة ديسمبر التاريخية. لا تعتمد النتائج للصرف أو نموذج س2 قبل إدخال لقطة ديسمبر المعتمدة.','READ ONLY — no records are modified. Current employee wages are NOT verified December snapshots. Do not use for payment or Form S2 before approved December balances are loaded.')}</p>
 <div class="glass-card rounded-2xl p-4 mb-4 flex flex-wrap gap-4 items-end"><label>${hrText('سنة صرف علاوة يناير','January raise year')}<input id="lm-raise-year" type="number" min="2020" max="2100" value="${year}" class="block mt-1 p-2 bg-slate-900 border border-slate-600 rounded-lg w-32" onchange="lmAnnualRaisePreview()"></label><label>${hrText('نسبة قرار الشركة %','Company rate %')}<input id="lm-raise-rate" type="number" min="0" max="100" step="0.1" value="${rate}" class="block mt-1 p-2 bg-slate-900 border border-slate-600 rounded-lg w-32" onchange="lmAnnualRaisePreview()"></label><button type="button" class="portal-action-btn px-4 py-2 rounded-lg" onclick="lmRaiseExport()">${hrText('تصدير معاينة CSV','Export preview CSV')}</button></div>
 <div class="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">${hrCard(hrText('إجمالي الموظفين','Employees'),rows.length)}${hrCard(hrText('قابل للحساب مبدئيًا','Preliminary calculations'),valid.length)}${hrCard(hrText('سجلات ناقصة أو غير مؤهلة','Missing/ineligible'),rows.length-valid.length)}</div>
 <div class="glass-card rounded-2xl overflow-x-auto"><table class="w-full text-xs"><thead class="bg-slate-900/70 text-sky-300"><tr>${[hrText('الموظف','Employee'),hrText('تاريخ التعيين','Hire date'),hrText('شهور الخدمة','Months'),hrText('أجر الاشتراك المرجعي*','Reference insured wage*'),hrText('الشامل المرجعي*','Reference gross*'),hrText('نسبة مستحقة','Effective %'),hrText('قيمة العلاوة','Raise'),hrText('الشامل المقترح','Suggested gross'),hrText('الحالة','Status')].map(x=>`<th class="p-3 text-start whitespace-nowrap">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>{const c=r.calc;const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';return `<tr class="border-t border-slate-700/50"><td class="p-3">${escapeHtml(getEmployeeName(r.e))}</td><td class="p-3">${escapeHtml(r.hire)}</td><td class="p-3">${c.ok?c.months:'—'}</td><td class="p-3">${fmt(r.wage)}</td><td class="p-3">${fmt(r.gross)}</td><td class="p-3">${c.ok?c.effectiveRate.toFixed(4)+'%':'—'}</td><td class="p-3">${c.ok?fmt(c.increase):'—'}</td><td class="p-3">${c.ok?fmt(c.updatedGross):'—'}</td><td class="p-3">${c.ok?hrText('محاكاة','Preview'):escapeHtml(c.reason)}</td></tr>`}).join('')}</tbody></table></div><p class="text-xs text-slate-400 mt-3">* ${hrText('يلزم اعتماد أجر اشتراك وشامل ديسمبر السابق؛ لا يتم تغيير أجر الاشتراك الرسمي أو تطبيق سقف سنة جديدة تلقائيًا.','Previous December insured wage and gross must be verified. Official insured wages and annual caps are never auto-updated.')}</p>`;
}
function lmRaiseExport(){
 const year=Number(document.getElementById('lm-raise-year')?.value)||2027,rate=Number(document.getElementById('lm-raise-rate')?.value??7);
 const csv=[['Employee','Hire date','Months','Reference insured wage (unverified)','Reference gross (unverified)','Rate %','Raise','Suggested gross','Status'],...allEmployees.map(e=>{const r=lmRaiseRow(e,year,rate),c=r.calc;return [getEmployeeName(e),r.hire,c.ok?c.months:'',Number.isFinite(r.wage)?r.wage:'',Number.isFinite(r.gross)?r.gross:'',c.ok?c.effectiveRate:'',c.ok?c.increase:'',c.ok?c.updatedGross:'',c.ok?'PREVIEW_ONLY':c.reason]})].map(row=>row.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
 const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`annual_raise_preview_${year}.csv`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}


/* V5.5.6 integrated payroll calculation workbench — simulation only, no DB writes. */
function lmPayCurrentMonth(date=new Date(),deadlineDay){
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 const get=k=>Number(p.find(x=>x.type===k).value);let y=get('year'),m=get('month'),d=get('day');
 if(deadlineDay===undefined){try{deadlineDay=Number(JSON.parse(localStorage.getItem('lm-payroll-cycle-review-v2')||'{}').deadlineDay);}catch(_){deadlineDay=30;}}
 if(!Number.isInteger(deadlineDay)||deadlineDay<1||deadlineDay>31)deadlineDay=30;
 const delivery=Math.min(deadlineDay,new Date(Date.UTC(y,m,0)).getUTCDate());
 if(d>=delivery){if(++m===13){m=1;y++;}}
 return y+'-'+String(m).padStart(2,'0');
}
const lmPayrollState={overrides:{},results:[],page:1,pageSize:25,month:lmPayCurrentMonth(),taxPhone:0.2,taxTransport:0,taxGlasses:0,insuranceMin:2700,insuranceMax:16700};
function lmPayMoney(n){return Number.isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';}
function lmPayNum(v,defaultValue=0){const n=lmRaiseNum(v);return Number.isFinite(n)?n:defaultValue;}
function lmPayField(e,keys){return lmRaiseField(e,keys);}
function lmPayTax(annual){
 const x=Math.max(0,annual),bands=[[40000,0],[15000,.10],[15000,.15],[130000,.20],[200000,.225],[Infinity,.25]];
 let left=x,tax=0;for(const [size,rate] of bands){const amount=Math.min(left,size);if(amount<=0)break;tax+=amount*rate;left-=amount;}
 return tax;
}
function lmPayRound(n){return Math.round((Number(n)+Number.EPSILON)*100)/100;}
// Source of truth: payroll Word logic. Keep imported insured wage unchanged;
// only derive a wage when none was imported. No live writes in this workbench.
function lmPayInsuredWage(gross, imported,config=lmPayrollState){
 const n=lmPayNum(imported,NaN);
 if(Number.isFinite(n)&&n>0)return n;
 if(!(gross>0))return 0;
 return Math.min(config.insuranceMax,Math.max(config.insuranceMin,Math.round(gross/1.3/100)*100));
}
function lmPayCalc(input,config=lmPayrollState){
 const n=k=>Math.max(0,lmPayNum(input[k]));
 const gross=n('gross'),phone=n('phone'),transport=n('transport'),glasses=n('glasses'),bonus=n('bonus'),meal=n('meal'),overtime=n('overtime'),other=n('other');
 const penalty=n('penalty'),loan=n('loan'),medical=n('medical'),absence=n('absence'),lateness=n('lateness');
 // Gross is already inclusive of allowances for imported Lacto Misr salaries.
 // 'included' false is an explicit exception for separately paid allowances.
 const included=input.included!==false&&input.included!==0;
 const extraAllowances=included?0:phone+transport+glasses+bonus+meal;
 const earning=lmPayRound(gross+extraAllowances+overtime+other);
 const insuredWage=lmPayInsuredWage(gross,input.insurance,config);
 const insuranceEmployee=input.insured===false?0:lmPayRound(insuredWage*.11);
 const employerInsurance=input.insured===false?0:lmPayRound(insuredWage*.1875);
 const martyrs=lmPayRound(earning*.0005);
 // Phone: 20% taxable; transport: exempt. The other exclusions are user-editable
 // preview assumptions, not a statutory claim about their tax treatment.
 const excluded=lmPayRound(phone*(1-config.taxPhone)+transport*(1-config.taxTransport)+glasses*(1-config.taxGlasses));
 const taxableMonth=Math.max(0,lmPayRound(earning-excluded-insuranceEmployee-penalty-absence-lateness-medical-martyrs));
 // FINAL PILOT TAX RULE (2026-11-12): annual personal allowance EGP 20,000
 // is deducted ONCE from the annualized taxable monthly income, BEFORE the
 // income-tax bands are applied. The EGP 40,000 zero-rate band is separate.
 // Regression fixtures: gross 9,500 / insured 7,400 => net 8,132.50.
 const annualTaxable=Math.max(0,lmPayRound(taxableMonth*12-20000));
 const tax=input.secondary===true?lmPayRound(earning*.10):lmPayRound(lmPayTax(annualTaxable)/12);
 const deductions=lmPayRound(insuranceEmployee+tax+martyrs+penalty+loan+medical+absence+lateness);
 return {earning,insuredWage,insuranceEmployee,employerInsurance,excluded,taxableMonth,annualTaxable,tax,martyrs,deductions,net:lmPayRound(earning-deductions),penalty,loan,medical,absence,lateness};
}
/* Live attendance -> payroll draft: cycle-scoped, read-only, fail closed. */
const lmPayAttendanceLink={month:null,byCode:{},issues:[],status:'NOT_LOADED',period:null,cycleComplete:false,dayCount:0};
function lmPayCycleIsClosed(period){
 // Operational day 09:00 to 09:00 next day in Cairo; close only after last day is complete.
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
 return today>period.endExclusive||(today===period.endExclusive&&hour>=9);
}
// Automatic, read-only attendance-to-payroll preview. Firebase listeners update the
// open payroll view; no manual link action and no background payroll posting.
const lmPayAuto={refs:[],timer:null,busy:false,dirty:false,requestId:0};
function lmPayAutoSchedule(){
 if(!document.getElementById('hr-payroll-view')||!document.getElementById('lm-pay-att-link-status'))return;
 if(lmPayAuto.timer)clearTimeout(lmPayAuto.timer);
 lmPayAuto.timer=setTimeout(()=>{lmPayAuto.timer=null;lmPayAutoRefresh();},350);
}
async function lmPayAutoRefresh(){
 if(!document.getElementById('lm-pay-att-link-status'))return;
 if(lmPayAuto.busy){lmPayAuto.dirty=true;return;}
 lmPayAuto.busy=true;
 try{await lmPayLinkAttendance();}
 finally{lmPayAuto.busy=false;if(lmPayAuto.dirty){lmPayAuto.dirty=false;lmPayAutoSchedule();}}
}
function lmPayAutoStart(){
 // A single set of listeners for the entire session, not one per page visit.
 if(!lmPayAuto.refs.length&&typeof db!=='undefined'&&db){
  for(const path of ['hr_imports/attendance','shift_plans','manual_attendance_punches','shift_exceptions','attendance_punch_exclusions','attendance_requests','leave_requests','permission_requests','attendance_policies','disciplinary_incidents']){
   const ref=db.ref(path),callback=()=>lmPayAutoSchedule();
   ref.on('value',callback,()=>lmPayAutoSchedule());
   lmPayAuto.refs.push({ref,callback});
  }
 }
 lmPayAutoSchedule();
}
function lmPayPermissionInventory(source,windows){
 const out=[];
 for(const [code,requests] of Object.entries(source||{})){
  const w=windows.get(code);if(!w||!requests||typeof requests!=='object')continue;
  for(const [id,p] of Object.entries(requests)){
   if(!p||typeof p!=='object'||! /^\d{4}-\d{2}-\d{2}$/.test(p.date)||p.date<w.start||p.date>w.last)continue;
   const minutes=Number(p.durationMins),valid=Number.isInteger(minutes)&&minutes>0&&['late_arrival','early_leave'].includes(p.type);
   out.push({code,id,date:p.date,type:p.type||'',minutes:valid?minutes:null,status:p.status||'Pending',review:!valid?'INVALID_REQUEST':p.status==='Approved'?'MATCH_ACTUAL_ATTENDANCE':p.status==='Rejected'?'NO_PERMISSION_CREDIT':'PENDING_REVIEW'});
  }
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.code.localeCompare(b.code,undefined,{numeric:true})||a.id.localeCompare(b.id));
}
function lmPayPermissionUsage(requests,evidence){
 const groups=new Map(),used=new Map(),blocked=new Set();
 for(const p of requests){const k=p.code+'|'+p.date+'|'+p.type;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p);}
 return requests.map(p=>{
 const k=p.code+'|'+p.date+'|'+p.type,group=groups.get(k),actual=evidence.get(k);
 if(p.status==='Rejected')return {...p,consumed:0,review:'NO_PERMISSION_CREDIT'};
 if(p.status!=='Approved'||p.minutes===null||group.some(x=>x.status==='Pending')||group.filter(x=>x.status==='Approved').length!==1||!Number.isFinite(actual)){blocked.add(p.code);return {...p,consumed:null};}
 const consumed=Math.min(p.minutes,actual),unauthorized=Math.max(0,actual-p.minutes);
 if(blocked.has(p.code))return {...p,actual,consumed,unauthorized,review:'PRIOR_PERMISSION_REVIEW'};
 const prior=used.get(p.code)||0,covered=Math.min(consumed,Math.max(0,240-prior));used.set(p.code,prior+consumed);
 return {...p,actual,consumed,covered,excess:consumed-covered,unauthorized,remaining:Math.max(0,240-prior-consumed),review:'PROVISIONAL_USAGE'};
 });
}
async function lmPayLinkAttendance(){
 const status=document.getElementById('lm-pay-att-link-status');
 if(!portalIsAdmin()){if(status)status.textContent=hrText('يلزم حساب المدير','Admin required');return;}
 let period;try{period=LactoPayrollCycle.schedule(lmPayrollState.month,lmSafeCycleSettings());}catch(e){if(status)status.textContent=e.message;return;}
 const cycleComplete=lmPayCycleIsClosed(period);
 if(status)status.textContent=hrText('جارٍ قراءة البصمات والورديات من Firebase...','Reading punches and shift plans from Firebase...');
 try{
  // Use exactly the attendance tab's source normalization, including device-origin
  // detection and deduplication. Do not independently re-interpret imported punches.
  // Match the Unified Daily Attendance report: identical source paths,
  // import normalization, duplicate filtering, pairing, and work-hour engine.
  // Do NOT calculate a second payroll-only punch interpretation.
  const paths=['hr_imports/attendance','shift_plans','manual_attendance_punches','attendance_punch_exclusions','shift_exceptions','attendance_requests','leave_requests','permission_requests','attendance_policies','mission_requests','disciplinary_incidents','payroll_disciplinary_pilot'];
  const snaps=await Promise.all(paths.map(path=>db.ref(path).once('value')));
  const [imports,rawPlans,manual,exclusions,rawExceptions,ess,leaves,permissions,policies,missions,disciplinary,settlements]=snaps.map(x=>x.val()||{}),rows=[],issues=[];const {plans,exceptions}=lmApprovedLeaveOverlay(rawPlans,rawExceptions,leaves);
  rows.push(...lmUnifiedEssPunchRows(ess));
  Object.entries(lmClockEffectiveImports(imports)).forEach(([batchId,batch])=>Object.entries(batch?.records||{}).forEach(([i,r])=>{
   if(!r||typeof r!=='object')return;
   const source=String(r.source||'').toLowerCase();
   rows.push({id:batchId+':'+i,code:String(r.code||''),date:String(r.timestamp||'').slice(0,10),timestamp:r.timestamp,punch:r.type,status:'IMPORTED',origin:/zkteco|device|finger|zk|[1-4]/.test(source)?'device':'unknown'});
  }));
  Object.entries(manual).forEach(([id,r])=>{if(r&&r.code&&r.date&&r.time)rows.push({id,code:String(r.code),date:r.date,time:r.time,timestamp:r.date+'T'+(r.time.length===5?r.time+':00':r.time),punch:r.punchType,origin:'manual',status:'MANUAL'});});
  const seen=new Set();
  const deduped=rows.filter(r=>{if(lmPunchExcluded(r,exclusions))return false;if(r.origin!=='device')return true;const key=r.code+'|'+String(r.timestamp||r.date+' '+r.time);if(seen.has(key))return false;seen.add(key);return true;});
  const eligible=lmPayCycleEmployees(period),windows=new Map(eligible.map(e=>[String(getEmployeeCode(e)),lmPayServiceWindow(e,period)]));
  const validCodes=new Set(windows.keys());
  // Classification must use exactly the same rules as the attendance screen.
  // In particular, an A-shift 08:54 punch belongs to its calendar day,
  // not the preceding day merely because it is before 09:00.
  const oldRows=lmAttWorkspace.rows,oldPlans=lmAttWorkspace.shiftPlans,oldExceptions=lmAttWorkspace.shiftExceptions;
  const oldMissions=lmAttWorkspace.missions;
  lmAttWorkspace.missions=missions;
  const byCode={};let daily=[],scoped=[];
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  try{
   lmAttWorkspace.rows=deduped.filter(r=>validCodes.has(String(r.code)));
   lmAttWorkspace.shiftPlans=plans;lmAttWorkspace.shiftExceptions=exceptions;
   lmAttClassify();
   scoped=lmAttWorkspace.rows.filter(r=>{const w=windows.get(String(r.code));return w&&r.reportWorkday>=w.start&&r.reportWorkday<=w.last;});
   daily=lmAttWorkHourRows(scoped);
   const grouped=new Map();for(const row of lmAttWorkspace.rows){const code=String(row.code);if(!grouped.has(code))grouped.set(code,[]);grouped.get(code).push(row);}
   for(const [code,w] of windows){
    const last=w.last<today?w.last:today;
    if(last<w.start){byCode[code]={day:0,night:0,rest:0,verifiedDays:0,review:['NO_ELAPSED_DAYS']};continue;}
    lmAttWorkspace.rows=grouped.get(code)||[];
    const x=lmAttFifoPreview(code,w.start,last),f=x.fifo;
    byCode[code]={day:f.totals.day,night:f.totals.night,rest:f.totals.rest,weighted:f.weightedHours,verifiedDays:daily.filter(d=>d.code===code&&d.hours!=null&&d.ot!=null).length,review:x.flags.map(v=>v.id+': '+v.reason),debt:f.carriedDebitHours};
    if(f.carriedDebitHours>0)byCode[code].review.push('OUTSTANDING_FIFO_DEBIT');
   }
  }finally{lmAttWorkspace.rows=oldRows;lmAttWorkspace.shiftPlans=oldPlans;lmAttWorkspace.shiftExceptions=oldExceptions;lmAttWorkspace.missions=oldMissions;}
  const permissionInventory=lmPayPermissionInventory(permissions,windows);
  for(const p of permissionInventory)if(p.status==='Approved'&&p.minutes!==null)p.review='NO_VERIFIED_ATTENDANCE';
  const permissionEvidence=new Map(),permissionDays=new Map();
  for(const row of scoped){if(!['device','manual'].includes(row.origin)&&!(row.origin==='ess'&&row.status==='APPROVED'))continue;const stamp=Date.parse(lmAttDate(row)+'T'+lmAttTime(row));if(!Number.isFinite(stamp))continue;const key=String(row.code)+'|'+row.reportWorkday;if(!permissionDays.has(key))permissionDays.set(key,[]);permissionDays.get(key).push(stamp);}
  const decisionSnap=await db.ref('administrative_decisions').once('value');
  const decisionRecords=decisionSnap.val()||{},holidayRanges=lmHolidayRanges(decisionRecords),temporaryRules=lmTemporaryHoursRules(decisionRecords,today);
  for(const d of daily){const key=d.code+'|'+d.date,plan=plans[lmV5ShiftKey(d.code,d.date)],times=permissionDays.get(key)||[];
   const reason=d.date>=today?'DAY_NOT_CLOSED':!['CALCULATED_A','CALCULATED_B','CALCULATED_C'].includes(d.status)||!['short','long','night'].includes(d.pattern)||(d.shift==='A'&&d.pattern==='night')||(!plan&&d.shift!=='A')?'ATTENDANCE_OR_SHIFT_REVIEW':plan&&plan.kind!=='WORK'?'NOT_WORK_DAY':plan?.extension||exceptions[lmV5ShiftKey(d.code,d.date)]?'SHIFT_EXCEPTION':lmIsHoliday(d.date,holidayRanges)||temporaryRules.some(v=>v.from<=d.date&&d.date<=v.to)?'ADMINISTRATIVE_DECISION':new Set(times).size<2?'MISSING_PUNCHES':'';
   if(reason){for(const p of permissionInventory)if(p.code===d.code&&p.date===d.date&&p.status==='Approved')p.review=reason;continue;}
   const night=d.pattern==='night',endDate=night?lmV5ShiftAdd(d.date,1):d.date;
   const start=Date.parse(d.date+'T'+(night?'21:00':'09:00')+':00'),end=Date.parse(endDate+'T'+(night?'09:00':d.pattern==='long'?'21:00':'16:00')+':00');
   permissionEvidence.set(key+'|late_arrival',Math.max(0,Math.floor((Math.min(...times)-start)/60000)));
   permissionEvidence.set(key+'|early_leave',Math.max(0,Math.floor((end-Math.max(...times))/60000)));
  }
  lmPayAttendanceLink.permissions=lmPayPermissionUsage(permissionInventory.filter(p=>!lmAttendanceExempt(policies,p.code,p.date)),permissionEvidence).concat(permissionInventory.filter(p=>lmAttendanceExempt(policies,p.code,p.date)).map(p=>({...p,consumed:0,covered:0,excess:0,unauthorized:0,review:'MANAGER_EXEMPT'})));
  const appraisalRows={};
  for(const [code,w] of windows){
   const v={attended:0,unpunched:0,minutes:null,sanctions:0,sick:0,leave:0};
   for(const d of daily.filter(x=>String(x.code)===code&&x.date>=w.start&&x.date<=w.last&&x.date<today)){
    if(/^CALCULATED_[ABCD]$/.test(d.status))v.attended++;
    if(d.status==='NO_PUNCH'&&!d.defaulted&&!lmIsHoliday(d.date,holidayRanges))v.unpunched++;
   }
   for(const [key,minutes] of permissionEvidence){if(!key.startsWith(code+'|'))continue;const [,date,type]=key.split('|');if(lmAttendanceExempt(policies,code,date))continue;const covered=(lmPayAttendanceLink.permissions||[]).filter(x=>x.code===code&&x.date===date&&x.type===type&&x.status==='Approved').reduce((n,x)=>n+(Number(x.covered)||0),0);v.minutes=(v.minutes||0)+Math.max(0,minutes-covered);}
   v.sanctions=Object.values(disciplinary[code]||{}).filter(x=>['Approved','Executed'].includes(x?.status)&&x.date>=w.start&&x.date<=w.last&&x.date<today).length;
   for(const x of Object.values(leaves[code]||{})){if(x?.status!=='Approved'||!x.startDate||!x.endDate||x.startDate>w.last||x.endDate<w.start||x.startDate>=today)continue;if(/مرض|sick|medical/i.test(String(x.type||'')))v.sick++;else v.leave++;}
   appraisalRows[code]=v;
  }
  lmPayAttendanceLink.appraisalEvidence={month:lmPayrollState.month,rows:appraisalRows};
  lmPayAttendanceLink.policies=policies;lmPayAttendanceLink.daily=daily;lmPayAttendanceLink.raw880=[];lmPayAttendanceLink.raw109=[];
  lmPayAttendanceLink.sourceCounts={imports:rows.filter(r=>r.origin==='device').length,manual:rows.filter(r=>r.origin==='manual').length,ess:rows.filter(r=>r.origin==='ess').length,scoped:scoped.length};
  // Never silently zero every employee when the source is empty or cannot be verified.
  // Zero OT is permitted only for employees with at least one verified attendance day.
  const verifiedTotal=Object.values(byCode).reduce((n,v)=>n+(v.verifiedDays||0),0);
  // Even an empty attendance cycle must link zero OT for all employees;
  // otherwise stale payroll overrides could become fictitious overtime.
  if(!verifiedTotal)issues.push('NO_VERIFIED_ATTENDANCE_DAYS');
  if(rows.some(r=>r.origin==='unknown'))issues.push('UNRECOGNIZED_IMPORT_SOURCE');
  // Missing days cannot be interpreted as absence or rest without validated schedules.
  lmPayAttendanceLink.disciplinary=lmPayDisciplinaryInventory(disciplinary,period,settlements);
  lmPayAttendanceLink.disciplinaryLocked=settlements[period.id]||null;
  lmPayAttendanceLink.month=lmPayrollState.month;
  lmPayAttendanceLink.byCode=byCode;
  lmPayAttendanceLink.issues=issues;
  lmPayAttendanceLink.status=cycleComplete?'DRAFT_FROM_LIVE_DATA':'EARLY_SIMULATION';
  lmPayAttendanceLink.period=period;
  lmPayAttendanceLink.cycleComplete=cycleComplete;
  lmPayAttendanceLink.dayCount=daily.length;
  lmPayRenderRows(true);
  lmPayRenderAttendancePreview();
  lmOtRadarRender();
  lmOtRadarNotify();
  lmDashboardOtUpdate();
  const review=Object.values(byCode).reduce((n,x)=>n+x.review.length,0);
  if(status)status.textContent=hrText('معاينة ربط FIFO للورديات A/B/C؛ الأمن والحالات غير المكتملة للمراجعة، دون خصومات تلقائية.','FIFO draft for A/B/C; security and unresolved days held for review. No automatic deductions.')+' '+daily.length+' days / '+review+' review. '+hrText('جزاءات الدورة (معاينة فقط): ','Cycle sanctions (draft only): ')+(lmPayAttendanceLink.disciplinary||[]).length+' / '+hrText('تحتاج مراجعة مالية: ','Financial review required: ')+(lmPayAttendanceLink.disciplinary||[]).filter(x=>x.days===null).length;
 }catch(e){lmPayAttendanceLink.month=null;lmPayAttendanceLink.byCode={};lmPayRenderRows(true);lmPayRenderAttendancePreview();if(status)status.textContent=hrText('فشل تحميل المصدر؛ لم تُطبق أي مؤثرات: ','Source read failed; no effects applied: ')+(e.message||e);}
}
function lmPayPermissionDayPreview(hours,requests){
 if(!Number.isFinite(hours)||requests.some(p=>p.status!=='Rejected'&&!Number.isFinite(p.covered)))return null;
 const covered=requests.reduce((n,p)=>n+(p.covered||0),0),excess=requests.reduce((n,p)=>n+(p.excess||0),0);
 return {covered,excess,creditedHours:Math.round((hours+covered/60)*100)/100};
}
function lmPayOpenEmployeeReview(code){
 const link=lmPayAttendanceLink;if(link.month!==lmPayrollState.month||!link.period)return;
 const emp=allEmployees.find(e=>String(getEmployeeCode(e))===code);
 const v=link.byCode[code];if(!v)return;
 document.getElementById('lm-pay-review-dialog')?.remove();
 const d=document.createElement('dialog');d.id='lm-pay-review-dialog';d.dir=currentLang==='ar'?'rtl':'ltr';d.style.cssText='position:fixed;inset:0;margin:auto;width:min(1200px,94vw);max-height:85vh;overflow:hidden;padding:20px;border:1px solid #64748b;border-radius:14px;background:#101d35;color:#e2e8f0';
 const esc=x=>escapeHtml(String(x??'—'));
 const flags=new Map();for(const flag of v.review){const date=String(flag).match(/\d{4}-\d{2}-\d{2}/)?.[0]||'—';if(!flags.has(date))flags.set(date,[]);flags.get(date).push(String(flag).replace(/^.*?\d{4}-\d{2}-\d{2}:\s*/,''));}
 const daily=new Map((link.daily||[]).filter(x=>String(x.code)===code).map(x=>[x.date,x]));
 const permissions=(link.permissions||[]).filter(x=>x.code===code);
 const dates=[...new Set([...flags.keys(),...daily.keys(),...permissions.map(x=>x.date)])].sort();
 const rows=dates.map(date=>{const x=daily.get(date);const notes=(flags.get(date)||[]).map(n=>n==='UNRESOLVED_ATTENDANCE'?hrText('حضور يحتاج مراجعة','Attendance needs review'):n);const p=permissions.filter(y=>y.date===date).map(y=>(y.type==='late_arrival'?hrText('تأخير','Late arrival'):y.type==='early_leave'?hrText('انصراف مبكر','Early leave'):y.type)+' / '+(y.minutes??'—')+' '+hrText('دقيقة','min')+' / '+lmBilingualStatus(y.status)+((y.consumed==null||y.review==='PRIOR_PERMISSION_REVIEW'||y.review==='MANAGER_EXEMPT')?' / '+({MANAGER_EXEMPT:hrText('معفى من حد الأذونات','Exempt from permission limit'),PRIOR_PERMISSION_REVIEW:hrText('إذن سابق يحتاج مراجعة','Earlier permission needs review'),NO_VERIFIED_ATTENDANCE:hrText('لا توجد بصمات مؤكدة','No verified attendance'),ATTENDANCE_OR_SHIFT_REVIEW:hrText('مراجعة الحضور أو الوردية','Attendance or shift review'),DAY_NOT_CLOSED:hrText('اليوم لم ينته','Day not closed'),NOT_WORK_DAY:hrText('ليس يوم عمل','Not a work day'),SHIFT_EXCEPTION:hrText('استثناء وردية','Shift exception'),ADMINISTRATIVE_DECISION:hrText('قرار إداري','Administrative decision'),MISSING_PUNCHES:hrText('بصمات ناقصة','Missing punches')}[y.review]||y.review):''));const credit=lmPayPermissionDayPreview(x?.hours,permissions.filter(y=>y.date===date));return '<tr>'+[date,x?.shift,x?.hours,credit?.creditedHours?.toFixed(2),x?.dayOt,x?.nightOt,notes.join(' | ')||x?.reason||'—',p.join(' | ')||'—',...['consumed','remaining','excess','unauthorized'].map(k=>permissions.filter(y=>y.date===date).map(y=>y[k]??'—').join(' / ')||'—')].map(y=>'<td style="padding:8px 10px;white-space:'+(y===date?'nowrap':'normal')+'">'+esc(y)+'</td>').join('')+'</tr>';}).join('');
 d.innerHTML='<div class="flex justify-between items-center mb-3"><strong>'+esc(code)+' — '+esc(emp?getEmployeeName(emp):'')+'</strong><button type="button" class="portal-ghost-btn" data-close>✕</button></div><p>'+hrText('معاينة قبل استثناءات المديرين — الساعات المحتسبة لا تعدل المرتب أو الإضافي بعد','Preview before manager exemptions — credited hours do not yet change payroll or overtime')+'</p><div style="max-height:65vh;overflow:auto;scrollbar-width:thin"><table class="hr-feature-table w-full text-xs"><thead style="position:sticky;top:0;background:#101d35;z-index:1"><tr>'+[hrText('التاريخ','Date'),hrText('الوردية','Shift'),hrText('الساعات الفعلية','Actual hours'),hrText('الساعات المحتسبة (معاينة)','Credited hours (preview)'),hrText('نهاري','Day OT'),hrText('ليلي','Night OT'),hrText('الملاحظات','Notes'),hrText('الأذونات','Permissions'),hrText('المستهلك (د)','Used (min)'),hrText('المتبقي (د)','Remaining (min)'),hrText('التجاوز (د)','Excess (min)'),hrText('غير مصرح (د)','Unauthorized (min)')].map(y=>'<th>'+esc(y)+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
 d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
}
function lmPayRenderAttendancePreview(){
 const target=document.getElementById('lm-pay-att-preview');if(!target)return;
 const link=lmPayAttendanceLink;
 if(link.month!==lmPayrollState.month||!link.period){target.innerHTML='';return;}
 const entries=Object.entries(link.byCode).sort((a,b)=>a[0].localeCompare(b[0],undefined,{numeric:true}));
 const count=entries.reduce((n,[,v])=>n+v.review.length,0);
 const label=hrText('معاينة مؤثرات الحضور (تجريبية، لا تُنشر)','Attendance effects preview (simulation, not published)');
 const state=link.cycleComplete?hrText('الدورة مكتملة','Cycle complete'):hrText('الدورة مفتوحة — القيم مؤقتة','Cycle open — provisional values');
 const diagnostic=link.sourceCounts||{};
 const head=`<div class="flex flex-wrap gap-3 items-center mb-2"><strong>${label}</strong><span class="text-amber-300">${state}</span><span>${escapeHtml(link.period.start)} → ${escapeHtml(link.period.lastAttendanceDate)}</span><span>${link.dayCount} ${hrText('يوم حضور','attendance days')} / ${count} ${hrText('للمراجعة','to review')}</span></div>`;
 const rows=entries.map(([code,v])=>{const emp=allEmployees.find(e=>String(getEmployeeCode(e))===code);const name=emp?getEmployeeName(emp):'';const gross=emp?lmPayNum(lmPayEmployee(emp).gross):0;const rate=gross/30/8;const amount=lmPayRound(v.day*rate*1.35+v.night*rate*1.70+(v.rest||0)*rate*2);return `<tr><td>${escapeHtml(code)}</td><td>${escapeHtml(name)}</td><td>${lmPayMoney(v.day)}</td><td>${lmPayMoney(v.night)}</td><td>${!(v.verifiedDays>0)?hrText('لا توجد أيام مؤكدة','No verified days'):v.review.length?hrText('محسوب جزئيًا — توجد أيام للمراجعة','Partially calculated — review days'):hrText('مؤكد مبدئيًا','Preliminarily verified')}</td><td>${lmPayMoney(amount)}</td><td><button type="button" class="portal-ghost-btn" data-pay-review-code="${escapeHtml(code)}">${v.review.length} ${hrText('مراجعة التفاصيل','Review details')}</button></td></tr>`;}).join('');
 const detail=(link.daily||[]).filter(d=>String(d.code)==='880').map(d=>`<tr><td>${escapeHtml(d.date)}</td><td>${escapeHtml(d.shift)}</td><td>${d.hours===null?'—':d.hours}</td><td>${d.dayOt===null?'—':d.dayOt}</td><td>${d.nightOt===null?'—':d.nightOt}</td><td>${escapeHtml(d.reason||'OK')}</td></tr>`).join('');
 const raw880=(link.raw880||[]).slice(0,120).map(r=>`<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.time)}</td><td>${escapeHtml(r.origin)}</td><td>${escapeHtml(r.workday)}</td><td>${r.inCycle?'YES':'NO'}</td></tr>`).join('');
 const detailHtml=`<details class="mt-3" open><summary>${hrText('تشخيص الموظف 880 يومًا بيوم','Employee 880 daily diagnostics')}</summary><p class="text-xs">Source records: ${diagnostic.imports||0} device / ${diagnostic.manual||0} manual / ${diagnostic.ess||0} ESS; in cycle: ${diagnostic.scoped||0}</p><div class="overflow-x-auto"><table class="hr-feature-table w-full text-xs"><thead><tr><th>Date</th><th>Shift</th><th>Hours</th><th>Day OT</th><th>Night OT</th><th>Reason</th></tr></thead><tbody>${detail||'<tr><td colspan="6">No processed attendance days for 880</td></tr>'}</tbody></table></div><h4 class="font-bold mt-3">${hrText('البصمات الخام للموظف 880','Raw punches for employee 880')}</h4><div class="overflow-x-auto"><table class="hr-feature-table w-full text-xs"><thead><tr><th>Date</th><th>Time</th><th>Source</th><th>Workday</th><th>In cycle?</th></tr></thead><tbody>${raw880||'<tr><td colspan="5">No source records found for 880</td></tr>'}</tbody></table></div></details>`;
 const detail109=(link.daily||[]).filter(d=>String(d.code)==='109').map(d=>`<tr><td>${escapeHtml(d.date)}</td><td>${escapeHtml(d.shift)}</td><td>${d.hours===null?'—':d.hours}</td><td>${d.dayOt===null?'—':d.dayOt}</td><td>${d.nightOt===null?'—':d.nightOt}</td><td>${escapeHtml(d.reason||'OK')}</td></tr>`).join('');
 const raw109=(link.raw109||[]).slice(0,120).map(r=>`<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.time)}</td><td>${escapeHtml(r.origin)}</td><td>${escapeHtml(r.workday)}</td><td>${r.inCycle?'YES':'NO'}</td></tr>`).join('');
 const d109=`<details class="mt-3" open><summary>${hrText('تشخيص الموظف 109 يومًا بيوم','Employee 109 daily diagnostics')}</summary><div class="overflow-x-auto"><table class="hr-feature-table w-full text-xs"><thead><tr><th>Date</th><th>Shift</th><th>Hours</th><th>Day OT</th><th>Night OT</th><th>Reason</th></tr></thead><tbody>${detail109||'<tr><td colspan="6">No processed attendance days for 109</td></tr>'}</tbody></table></div><h4 class="font-bold mt-3">${hrText('البصمات الخام للموظف 109','Raw punches for employee 109')}</h4><div class="overflow-x-auto"><table class="hr-feature-table w-full text-xs"><thead><tr><th>Date</th><th>Time</th><th>Source</th><th>Workday</th><th>In cycle?</th></tr></thead><tbody>${raw109||'<tr><td colspan="5">No source records found for 109</td></tr>'}</tbody></table></div></details>`;
 const permissionRows=(link.permissions||[]).map(p=>'<tr>'+[p.code,p.date,p.type,p.minutes??'—',p.status,p.consumed??'—',p.remaining??'—',p.excess??'—',p.review].map(v=>'<td>'+escapeHtml(String(v))+'</td>').join('')+'</tr>').join('');
 const permissionHtml='<details class="mt-3"><summary>'+hrText('مراجعة طلبات الأذونات بالدورة','Cycle permission request review')+' ('+(link.permissions||[]).length+')</summary><p>'+hrText('معاينة استهلاك للورديات A وB وC العادية — قبل استثناء المديرين ودون خصم','Provisional standard A/B/C shift usage — before manager exemptions; no deductions')+'</p><div class="overflow-x-auto"><table class="hr-feature-table w-full text-xs"><thead><tr><th>Code</th><th>Date</th><th>Type</th><th>Minutes</th><th>Status</th><th>'+hrText('المستهلك (د)','Used (min)')+'</th><th>'+hrText('المتبقي (د)','Remaining (min)')+'</th><th>'+hrText('التجاوز (د)','Excess (min)')+'</th><th>Review</th></tr></thead><tbody>'+permissionRows+'</tbody></table></div></details>';
 target.innerHTML=head+permissionHtml+(link.issues?.length?'<p class="text-amber-300 text-xs mb-2">'+escapeHtml(link.issues.join(' | '))+'</p>':'')+`<div class="overflow-x-auto"><table class="hr-feature-table w-full text-xs"><thead><tr><th>${hrText('الكود','Code')}</th><th>${hrText('الاسم','Name')}</th><th>${hrText('إضافي نهاري (ساعة)','Day OT (h)')}</th><th>${hrText('إضافي ليلي (ساعة)','Night OT (h)')}</th><th>${hrText('الحالة','Status')}</th><th>${hrText('قيمة الإضافي التجريبية','Simulated OT amount')}</th><th>${hrText('ملاحظات','Notes')}</th></tr></thead><tbody>${rows||`<tr><td colspan="7">${hrText('لا توجد بصمات مؤهلة في الدورة','No eligible punches in this cycle')}</td></tr>`}</tbody></table></div>`;
 target.querySelectorAll('[data-pay-review-code]').forEach(b=>b.onclick=()=>lmPayOpenEmployeeReview(b.dataset.payReviewCode));
}
/* OT expense radar: report-only, consumes the VERIFIED attendance-to-payroll link.
   No alternate punch processing, no payroll posting, no automatic deductions. */
// Dashboard OT KPI uses the exact payroll attendance-linked monetary output.
// Percentage = sum of cycle OT values / sum of gross wages for active employees.
// It never estimates overtime from raw punches or reads legacy manual OT amounts.
const lmDashboardOtState={timer:null,busy:false,listening:false,lastKey:'',lastAt:0};
function lmDashboardOtKpiMarkup(){
 const ready=typeof lmPayAttendanceLink!=='undefined'&&typeof lmPayrollState!=='undefined'&&lmPayAttendanceLink.month===lmPayrollState.month&&!!lmPayAttendanceLink.period;
 let ratio=null,alerts=0,month='';
 if(ready){
  let grossSum=0,otSum=0;
  for(const e of lmPayCycleEmployees(lmPayAttendanceLink.period)){
   const gross=lmPayNum(lmPayField(e,['الراتب الشامل','المرتب الشامل','gross salary','gross_salary','total salary','الشامل','الاجر الشامل','الأجر الشامل','comprehensiveSalary','grossSalary']));
   if(!(gross>0))continue;
   const code=String(getEmployeeCode(e)||'');
   const linked=lmPayAttendanceLink.byCode[code];
   const day=linked&&linked.verifiedDays>0?Math.max(0,Number(linked.day)||0):0;
   const night=linked&&linked.verifiedDays>0?Math.max(0,Number(linked.night)||0):0;
   const amount=lmPayRound((day*1.35+night*1.70+(linked?.rest||0)*2)*gross/30/8);
   grossSum+=gross;otSum+=amount;
   if(amount/gross>=0.60)alerts++;
  }
  ratio=grossSum>0?otSum/grossSum*100:null;
  month=lmPayrollState.month||'';
 }
 const title=hrText('نسبة الإضافي','Overtime ratio');
 const note=ready?hrText('من إجمالي الأجور الشاملة — دورة ','Of total gross payroll — cycle ')+month:hrText('جارٍ قراءة مؤثرات الحضور','Loading attendance effects');
 const value=ratio===null?'—':ratio.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';
 const alert=ready&&alerts?`<span class="lm-ot-kpi-alert">${alerts} ${hrText('بلغوا 60%','at 60%')}</span>`:'';
 return `<section class="lm-card lm-ot-kpi" aria-label="${title}"><div class="lm-stathead"><span class="lm-ot-kpi-icon" aria-hidden="true">%</span><div class="lm-heading">${title}<small>Overtime / Gross</small></div></div><div class="lm-value" id="lm-dashboard-ot-value">${value}</div><div class="lm-unit">${note}</div>${alert}</section>`;
}
function lmDashboardOtUpdate(){
 const el=document.querySelector('#hr-dashboard-view .lm-ot-kpi');
 if(el){const markup=lmDashboardOtKpiMarkup();const wrapper=document.createElement('div');wrapper.innerHTML=markup;el.replaceWith(wrapper.firstElementChild);}
}

const lmDashboardAttendanceState={value:null,key:'',timer:null,busy:false,dirty:false,listening:false,error:false};
function lmSharedRateGauge(pct,id,top,bottom){
 const p=Math.max(0,Math.min(100,pct||0)),point=(r,v)=>{const a=(135+270*v/100)*Math.PI/180;return [100+r*Math.cos(a),91+r*Math.sin(a)];};
 const arc=(r,v)=>{const a=point(r,0),b=point(r,v);return 'M '+a.join(' ')+' A '+r+' '+r+' 0 '+(v>66.6667?1:0)+' 1 '+b.join(' ');};
 const ticks=Array.from({length:41},(_,i)=>{const v=i*2.5,a=point(i%4===0?73:76,v),b=point(82,v);return '<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+(pct!==null&&v<=p?'#67e8f9':'#47617e')+'" stroke-width="'+(i%4===0?2:1)+'" opacity="'+(v<=p?'.95':'.55')+'"/>';}).join('');
 const tip=point(62,p);
 return `<svg viewBox="0 0 200 157" style="width:100%;max-width:116px;height:91px;display:block;overflow:visible" role="img" aria-label="${pct===null?'—':pct.toFixed(1)+'%'}"><defs><linearGradient id="${id}-neon" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#2563eb"/><stop offset="55%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#a5f3fc"/></linearGradient><radialGradient id="${id}-core"><stop stop-color="#0ea5e9" stop-opacity=".16"/><stop offset="100%" stop-color="#0ea5e9" stop-opacity="0"/></radialGradient></defs><circle cx="100" cy="91" r="56" fill="url(#${id}-core)"/><path d="${arc(87,100)}" fill="none" stroke="#38bdf8" stroke-opacity=".22" stroke-width="1"/><path d="${arc(62,100)}" fill="none" stroke="#64748b" stroke-opacity=".23" stroke-width="11" stroke-linecap="round"/>${ticks}${p>0?'<path d="'+arc(62,p)+'" fill="none" stroke="#0ea5e9" stroke-opacity=".16" stroke-width="19" stroke-linecap="round"/><path d="'+arc(62,p)+'" fill="none" stroke="url(#'+id+'-neon)" stroke-width="10" stroke-linecap="round"/><circle cx="'+tip[0]+'" cy="'+tip[1]+'" r="3.2" fill="#e0faff"/>':''}<path d="${arc(48,100)}" fill="none" stroke="#38bdf8" stroke-opacity=".22" stroke-width="1" stroke-dasharray="2 4"/><text x="100" y="71" text-anchor="middle" fill="#7dd3fc" font-size="8" letter-spacing="2">${top}</text><text x="100" y="100" text-anchor="middle" fill="currentColor" font-size="29" font-weight="800" font-family="Arial,sans-serif" style="font-variant-numeric:tabular-nums">${pct===null?'—':pct.toFixed(1)+'%'}</text><text x="100" y="116" text-anchor="middle" fill="#7dd3fc" font-size="8" letter-spacing="1.3">${bottom}</text><text x="41" y="151" text-anchor="middle" fill="currentColor" opacity=".55" font-size="9">0</text><text x="159" y="151" text-anchor="middle" fill="currentColor" opacity=".55" font-size="9">100</text></svg>`;
}
function lmDashboardAttendanceMarkup(){
 const x=lmDashboardAttendanceState.value,t=hrText;
 const pct=x&&x.required&&x.present>0?100*x.present/x.required:x&&x.required&&x.evidence?0:null;
 const n=v=>Number(v).toLocaleString('en-US');
 const note=lmDashboardAttendanceState.error?t('تعذر قراءة بيانات الحضور','Attendance unavailable'):!x?t('جارٍ قراءة الحضور','Loading attendance'):pct===null?t('لا توجد بيانات كافية','Insufficient attendance data'):t('حتى آخر يوم مكتمل','Through last completed day');
 return `<section class="lm-card lm-attendance"><div class="lm-heading">${t('معدل الحضور العام','Attendance Rate')}<small>Attendance Rate</small></div><div style="display:grid;justify-items:center;gap:1px;min-width:0;position:relative">${lmSharedRateGauge(pct,'lm-att','ATTENDANCE','PAYROLL CYCLE')}<div style="display:flex;justify-content:center;gap:8px;width:100%;font-size:9px;line-height:1.1;text-align:center"><div style="flex:1;border-top:1px solid #38bdf844;padding-top:2px"><strong style="font-size:12px;color:#38bdf8;display:block;font-variant-numeric:tabular-nums">${x?n(x.present):'—'}</strong>${t('حضور','Present')}</div><div style="flex:1;border-top:1px solid #64748b55;padding-top:2px"><strong style="font-size:12px;display:block;font-variant-numeric:tabular-nums">${x?n(x.required):'—'}</strong>${t('مطلوب','Required')}</div></div><div style="font-size:9px;line-height:1.1;text-align:center;opacity:.75">${note}${x?' · '+x.through:''}</div>${x&&x.review?'<div style="font-size:9px;line-height:1.1;color:#7dd3fc">'+n(x.review)+' '+t('للمراجعة','to review')+'</div>':''}</div></section>`;
}
function lmDashboardAttendancePaint(){
 const el=document.querySelector('#hr-dashboard-view .lm-attendance');if(!el)return;
 const box=document.createElement('div');box.innerHTML=lmDashboardAttendanceMarkup();el.replaceWith(box.firstElementChild);
}
function lmDashboardAttendanceQueue(){
 const st=lmDashboardAttendanceState;
 if(!portalIsAdmin()||!document.querySelector('#hr-dashboard-view .lm-attendance'))return;
 st.dirty=true;clearTimeout(st.timer);st.timer=setTimeout(lmDashboardAttendanceLoad,700);
}
async function lmDashboardAttendanceLoad(){
 const st=lmDashboardAttendanceState;if(st.busy||!st.dirty||!portalIsAdmin())return;
 st.busy=true;st.dirty=false;
 try{
 const period=LactoPayrollCycle.schedule(lmPayCurrentMonth(),lmSafeCycleSettings());
 const today=essCairoDay(Date.now()),yesterday=lmV5ShiftAdd(today,-1),through=period.lastAttendanceDate<yesterday?period.lastAttendanceDate:yesterday;
 const paths=['hr_imports/attendance','shift_plans','manual_attendance_punches','attendance_punch_exclusions','shift_exceptions','attendance_requests','administrative_decisions','leave_requests'];
 const [imports,rawPlans,manual,exclusions,rawExceptions,ess,decisions,leaves]=(await Promise.all(paths.map(p=>db.ref(p).once('value')))).map(x=>x.val()||{});const {plans,exceptions}=lmApprovedLeaveOverlay(rawPlans,rawExceptions,leaves);
 const rows=[],seen=new Set(),holidays=lmHolidayRanges(decisions);
 for(const [batchId,batch] of Object.entries(lmClockEffectiveImports(imports)))for(const [i,r] of Object.entries(batch?.records||{})){if(!r||typeof r!=='object')continue;const source=String(r.source||'').toLowerCase();if(!/zkteco|device|finger|zk|[1-4]/.test(source))continue;rows.push({id:batchId+':'+i,code:String(r.code||''),date:String(r.timestamp||'').slice(0,10),timestamp:r.timestamp,punch:r.type,status:'IMPORTED',origin:'device'});}
 for(const [id,r] of Object.entries(manual))if(r?.code&&r.date&&r.time)rows.push({id,code:String(r.code),date:r.date,time:r.time,timestamp:r.date+'T'+(r.time.length===5?r.time+':00':r.time),punch:r.punchType,status:'MANUAL',origin:'manual'});
 rows.push(...lmUnifiedEssPunchRows(ess));
 const windows=new Map(lmPayCycleEmployees(period).map(e=>[String(getEmployeeCode(e)),lmPayServiceWindow(e,period)]));
 const unique=rows.filter(r=>{if(!windows.has(r.code)||lmPunchExcluded(r,exclusions))return false;if(r.origin!=='device')return true;const k=r.code+'|'+r.timestamp;if(seen.has(k))return false;seen.add(k);return true;});
 const old=[lmAttWorkspace.rows,lmAttWorkspace.shiftPlans,lmAttWorkspace.shiftExceptions];let daily,extensions;
 try{lmAttWorkspace.rows=unique;lmAttWorkspace.shiftPlans=plans;lmAttWorkspace.shiftExceptions=exceptions;lmAttClassify();daily=lmAttWorkHourRows(lmAttWorkspace.rows,holidays);extensions=lmAttExtensionPreview(lmAttWorkspace.rows,plans,exceptions);}
 finally{[lmAttWorkspace.rows,lmAttWorkspace.shiftPlans,lmAttWorkspace.shiftExceptions]=old;}
 const byDay=new Map(daily.map(d=>[d.code+'|'+d.date,d]));
 const plannedCodes=new Set(Object.values(plans).filter(p=>p&&['B','C','D'].includes(p.shift)).map(p=>String(p.code)));
 let required=0,present=0,review=0,evidence=0;
 for(const [code,w] of windows)for(let date=w.start;date<=w.last&&date<=through;date=lmV5ShiftAdd(date,1)){
 const k=lmV5ShiftKey(code,date),p=plans[k],ex=exceptions[k],d=byDay.get(code+'|'+date),ext=extensions.get(code+'|'+date);
 if(!p&&plannedCodes.has(code)){review++;continue;}
 const shift=p?.shift||'A',kind=p?.kind==='LEAVE'?'LEAVE':p?.shift==='D'&&p.pattern==='security'&&p.rotationAnchor?lmSecurityRotation(p.rotationAnchor,date).kind:p?.kind||'WORK';
 if(kind==='LEAVE'||kind==='REST'||ex?.kind==='REST'||['A','B'].includes(shift)&&[5,6].includes(new Date(date+'T12:00:00Z').getUTCDay())||lmIsHoliday(date,holidays))continue;
 required++;
 if(d?.hours>0&&/^CALCULATED_[ABCD]$/.test(d.status)||ext?.base&&ext.workedMs>0)present++;
 else if(d&&['SINGLE_PUNCH','REVIEW','PENDING_REVIEW','NO_ACTIVE_SHIFT_PLAN'].includes(d.status))review++;
 if(d?.hours>0)evidence++;
 }
 st.value={required,present,review,evidence,through};st.error=false;
 }catch(e){st.value=null;st.error=true;console.warn('Dashboard attendance KPI',e);}
 finally{st.busy=false;lmDashboardAttendancePaint();if(st.dirty)lmDashboardAttendanceQueue();}
}
function lmDashboardAttendanceSchedule(){
 if(!portalIsAdmin())return;
 const st=lmDashboardAttendanceState;
 if(!st.listening){st.listening=true;for(const path of ['hr_imports/attendance','shift_plans','manual_attendance_punches','attendance_punch_exclusions','shift_exceptions','attendance_requests','administrative_decisions','leave_requests'])db.ref(path).on('value',lmDashboardAttendanceQueue,()=>{st.error=true;lmDashboardAttendancePaint();});}
 lmDashboardAttendanceQueue();
}
function lmDashboardOtSchedule(){
 if(typeof portalIsAdmin!=='function'||!portalIsAdmin()||typeof db==='undefined'||!db)return;
 if(!lmDashboardOtState.listening){
  lmDashboardOtState.listening=true;
  for(const path of ['hr_imports/attendance','shift_plans','manual_attendance_punches','shift_exceptions','attendance_punch_exclusions','attendance_requests','leave_requests']){
   db.ref(path).on('value',()=>{lmPayAttendanceLink.month=null;lmDashboardOtQueue();},()=>{});
  }
 }
 lmDashboardOtQueue();
}
function lmDashboardOtQueue(){
 if(!document.querySelector('#hr-dashboard-view .lm-ot-kpi'))return;
 if(lmDashboardOtState.timer)clearTimeout(lmDashboardOtState.timer);
 lmDashboardOtState.timer=setTimeout(async()=>{
  lmDashboardOtState.timer=null;
  if(lmDashboardOtState.busy)return;
  const key=lmPayrollState.month+'|'+JSON.stringify(lmSafeCycleSettings());
  if(lmPayAttendanceLink.month===lmPayrollState.month&&lmPayAttendanceLink.period){lmDashboardOtUpdate();return;}
  if(lmDashboardOtState.lastKey===key&&Date.now()-lmDashboardOtState.lastAt<15000)return;
  lmDashboardOtState.busy=true;lmDashboardOtState.lastKey=key;lmDashboardOtState.lastAt=Date.now();
  try{await lmPayLinkAttendance();lmDashboardOtUpdate();}catch(e){console.warn('Dashboard overtime KPI:',e);}finally{lmDashboardOtState.busy=false;}
 },600);
}
const lmOtRadarThreshold=0.60;
const lmOtRadarFilters={department:'',query:'',alertOnly:false};
function lmOtRadarRows(){
 if(lmPayAttendanceLink.month!==lmPayrollState.month||!lmPayAttendanceLink.period)return [];
 return lmPayCycleEmployees(lmPayAttendanceLink.period).map(e=>{
  const code=String(getEmployeeCode(e)||'');
  const input=lmPayEmployee(e);
  const gross=lmPayNum(input.gross);
  const linked=lmPayAttendanceLink.byCode[code];
  const day=linked&&linked.verifiedDays>0?Math.max(0,Number(linked.day)||0):0;
  const night=linked&&linked.verifiedDays>0?Math.max(0,Number(linked.night)||0):0;
  const amount=lmPayRound(input.overtime);
  const ratio=gross>0?amount/gross:null;
  const department=String(lmPayField(e,['القسم','الإدارة','department','Department','departmentName','القسم عربي','اسم القسم'])||'');
  return {code,name:getEmployeeName(e),department,gross,day,night,amount,ratio,alert:ratio!==null&&ratio>=lmOtRadarThreshold,verified:linked?.verifiedDays||0};
 });
}
function lmOtRadarRender(){
 const host=document.getElementById('lm-ot-radar');if(!host)return;
 const ready=lmPayAttendanceLink.month===lmPayrollState.month&&!!lmPayAttendanceLink.period;
 if(!ready){host.innerHTML='<p class="text-amber-300 text-sm">'+hrText('حمّل ربط الحضور لعرض تقرير الإضافي لهذه الدورة.','Load the attendance link to view this cycle overtime report.')+'</p>';return;}
 const all=lmOtRadarRows(),depts=[...new Set(all.map(r=>r.department).filter(Boolean))].sort();
 const q=(document.getElementById('lm-pay-search')?.value||lmOtRadarFilters.query||'').trim().toLowerCase();
 const rows=all.filter(r=>(!lmOtRadarFilters.department||r.department===lmOtRadarFilters.department)&&(!q||r.code.toLowerCase().includes(q)||String(r.name).toLowerCase().includes(q))&&(!lmOtRadarFilters.alertOnly||r.alert));
 const money=n=>lmPayMoney(n);
 const total=rows.reduce((n,r)=>n+r.amount,0),alerts=rows.filter(r=>r.alert).length;
 const options='<option value="">'+hrText('كل الأقسام','All departments')+'</option>'+depts.map(d=>'<option value="'+escapeHtml(d)+'" '+(d===lmOtRadarFilters.department?'selected':'')+'>'+escapeHtml(d)+'</option>').join('');
 host.innerHTML=`<div class="flex flex-wrap justify-between items-center gap-3 mb-3"><div><h3 class="font-bold text-sky-300">${hrText('رادار الإضافي — الشركة بالكامل','Company overtime radar')}</h3><p class="text-xs text-slate-300">${escapeHtml(lmPayAttendanceLink.period.start)} → ${escapeHtml(lmPayAttendanceLink.period.lastAttendanceDate)} | ${hrText('التنبيه عند 60% أو أكثر من الشامل','Alert at 60% or more of gross')}</p></div><button type="button" class="portal-ghost-btn" onclick="lmOtRadarExport()">${hrText('تصدير تقرير الإضافي CSV','Export OT report CSV')}</button></div>
 <div class="flex flex-wrap gap-3 items-end mb-3"><label class="text-sm">${hrText('القسم','Department')}<select id="lm-ot-dept" class="hr-feature-input block" onchange="lmOtRadarFilters.department=this.value;lmOtRadarRender()">${options}</select></label><label class="flex gap-2 items-center text-sm"><input type="checkbox" ${lmOtRadarFilters.alertOnly?'checked':''} onchange="lmOtRadarFilters.alertOnly=this.checked;lmOtRadarRender()">${hrText('الواصلون للحد فقط','At threshold only')}</label></div>
 <div class="flex flex-wrap gap-4 mb-3 text-sm"><strong>${hrText('الموظفون','Employees')}: ${rows.length}</strong><strong>${hrText('إجمالي الإضافي','Total OT')}: ${money(total)} ${hrText('جنيه','EGP')}</strong><strong class="text-amber-300">${hrText('تنبيهات 60%','60% alerts')}: ${alerts}</strong></div>
 <div class="overflow-x-auto"><table class="hr-feature-table w-full text-xs"><thead><tr><th>${hrText('الكود','Code')}</th><th>${hrText('الموظف','Employee')}</th><th>${hrText('القسم','Department')}</th><th>${hrText('الشامل','Gross')}</th><th>${hrText('نهاري (س)','Day h')}</th><th>${hrText('ليلي (س)','Night h')}</th><th>${hrText('الإضافي (ج)','OT EGP')}</th><th>${hrText('النسبة','Ratio')}</th><th>${hrText('الحالة','Status')}</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${escapeHtml(r.code)}</td><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.department)}</td><td>${money(r.gross)}</td><td>${money(r.day)}</td><td>${money(r.night)}</td><td>${money(r.amount)}</td><td class="${r.alert?'text-amber-300 font-bold':''}">${r.ratio===null?'—':(r.ratio*100).toFixed(1)+'%'}</td><td>${r.alert?'⚠ '+hrText('وصل للحد','At limit'):r.verified?hrText('أقل من الحد','Below limit'):hrText('لا توجد أيام مؤكدة','No verified days')}</td></tr>`).join('')||'<tr><td colspan="9">—</td></tr>'}</tbody></table></div><p class="text-xs text-slate-300 mt-2">${hrText('تقرير تجريبي من ساعات الإضافي المؤكدة للوردية A فقط. الورديات الأخرى لا تُحسب ماليًا هنا حتى اعتماد منطقها. لا يؤثر التقرير على المرتبات.','Simulation from verified A-shift overtime only. Other shifts are not financially calculated here yet. Report does not alter payroll.')}</p>`;
}
function lmOtRadarExport(){
 const q=(document.getElementById('lm-pay-search')?.value||lmOtRadarFilters.query||'').trim().toLowerCase();
 const rows=lmOtRadarRows().filter(r=>(!lmOtRadarFilters.department||r.department===lmOtRadarFilters.department)&&(!q||r.code.toLowerCase().includes(q)||String(r.name).toLowerCase().includes(q))&&(!lmOtRadarFilters.alertOnly||r.alert));
 const lines=[['Cycle','Code','Name','Department','Gross','Day OT hours','Night OT hours','OT amount','Ratio percent','Threshold reached'],...rows.map(r=>[lmPayrollState.month,r.code,r.name,r.department,r.gross,r.day,r.night,r.amount,r.ratio===null?'':(r.ratio*100).toFixed(2),r.alert?'YES':'NO'])];
 const csv='﻿'+lines.map(a=>a.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='overtime_report_'+lmPayrollState.month+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function lmOtRadarNotify(){
 if(!portalIsAdmin())return;
 const hits=lmOtRadarRows().filter(r=>r.alert);
 if(!hits.length)return;
 // One toast per cycle per employee; changing month resets the scope naturally.
 const fresh=hits.filter(r=>{try{return localStorage.getItem('lm-ot-radar-seen-v1:'+lmPayrollState.month+':'+r.code)!=='1';}catch(_){return true;}});
 if(!fresh.length)return;
 const old=document.getElementById('lm-ot-radar-toast');if(old)old.remove();
 const box=document.createElement('aside');box.id='lm-ot-radar-toast';box.setAttribute('role','alert');box.dir=currentLang==='ar'?'rtl':'ltr';
 box.style.cssText='position:fixed;right:18px;bottom:24px;z-index:99999;width:min(390px,calc(100vw - 36px));max-height:65vh;overflow:auto;border:1px solid rgba(251,191,36,.5);border-radius:16px;padding:16px;background:var(--card-bg,rgba(20,32,48,.96));color:var(--text-color,#f8fafc);box-shadow:0 18px 50px rgba(0,0,0,.4);backdrop-filter:blur(20px)';
 const items=fresh.slice(0,5).map(r=>`<div style="padding:9px 0;border-bottom:1px solid rgba(148,163,184,.25)"><strong>${escapeHtml(r.name)} (${escapeHtml(r.code)})</strong><div style="font-size:12px">${lmPayMoney(r.amount)} / ${lmPayMoney(r.gross)} ${hrText('جنيه','EGP')} — <strong style="color:#fbbf24">${(r.ratio*100).toFixed(1)}%</strong></div></div>`).join('');
 box.innerHTML=`<div style="display:flex;align-items:center;justify-content:space-between;gap:10px"><strong>⚠ ${hrText('تنبيه حد الإضافي 60%','Overtime 60% threshold alert')}</strong><button type="button" class="portal-ghost-btn" onclick="lmOtRadarDismiss()" aria-label="Close">×</button></div>${items}${fresh.length>5?'<p>+'+(fresh.length-5)+'</p>':''}<p style="font-size:12px;margin-top:10px">${hrText('تنبيه رقابي فقط — لا خصم ولا تعديل للمستحقات.','Monitoring only — no deductions or changes to pay.')}</p><button type="button" class="portal-action-btn" style="margin-top:10px" onclick="lmOtRadarDismiss()">${hrText('تم الاطلاع','Acknowledged')}</button>`;
 document.body.appendChild(box);
 box.dataset.codes=JSON.stringify(fresh.map(r=>r.code));box.dataset.month=lmPayrollState.month;
}
function lmOtRadarDismiss(){const box=document.getElementById('lm-ot-radar-toast');if(!box)return;let codes=[];try{codes=JSON.parse(box.dataset.codes||'[]')}catch(_){}for(const code of codes){try{localStorage.setItem('lm-ot-radar-seen-v1:'+box.dataset.month+':'+code,'1')}catch(_){}}box.remove();}

function lmPayLinkedInput(e,input){
 const code=String(getEmployeeCode(e));
 const active=lmPayAttendanceLink.month===lmPayrollState.month&&!!lmPayAttendanceLink.period;
 if(!active)return {...input,overtime:0};
 const linked=lmPayAttendanceLink.byCode[code];
 // Attendance is the ONLY overtime source once the cycle link has loaded.
 // No punches => zero calculated overtime, NOT a legacy manual override.
 // Review-only days also cannot generate a financial amount.
 const day=linked&&linked.verifiedDays>0?Math.max(0,Number(linked.day)||0):0;
 const night=linked&&linked.verifiedDays>0?Math.max(0,Number(linked.night)||0):0;
 const rate=lmPayNum(input.gross)/30/8;
 const items=(lmPayAttendanceLink.disciplinary||[]).filter(x=>x.code===code&&x.days!==null);const lockedRow=lmPayAttendanceLink.disciplinaryLocked?.rows?.[code];const disciplinaryPenalty=lockedRow?lockedRow.amount:lmPayRound(items.reduce((n,x)=>n+x.days,0)*lmPayNum(input.gross)/30);return {...input,penalty:lockedRow||items.length?disciplinaryPenalty:input.penalty,disciplinaryPenalty,disciplinaryItems:items,overtime:lmPayRound(day*rate*1.35+night*rate*1.70+(linked?.rest||0)*rate*2)};
}
function lmPayMonthPickerMarkup(){
 const months=currentLang==='ar'?['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const selected=lmPayrollState.month;
 return '<button type="button" class="hr-feature-input" style="min-width:175px;padding:9px 12px;border-radius:10px;cursor:pointer;text-align:start" onclick="lmPayMonthPickerOpen()">'+escapeHtml(months[Number(selected.slice(5,7))-1]+' '+selected.slice(0,4))+' ▾</button>';
}
function lmPayMonthPickerOpen(anchorOverride,selectedOverride,onSelect){
 document.getElementById('lm-pay-month-dialog')?.remove();
 const d=document.createElement('dialog');d.id='lm-pay-month-dialog';d.dir=currentLang==='ar'?'rtl':'ltr';d.style.cssText='position:fixed;inset:0;margin:auto;width:min(340px,92vw);max-height:90vh;padding:20px;border:1px solid #38bdf8;border-radius:16px;background:#101d35;color:#e2e8f0;box-shadow:0 12px 48px #0008';
 d.addEventListener('close',()=>d.remove());d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});
 d.lmSelected=selectedOverride||lmPayrollState.month;d.lmOnSelect=onSelect;document.body.append(d);lmPayMonthPickerYear(Number(d.lmSelected.slice(0,4)));d.showModal();const anchor=anchorOverride||document.querySelector('#lm-pay-month-picker button');
 const place=()=>{
  if(!anchor||!anchor.isConnected)return;
  const r=anchor.getBoundingClientRect();
  d.style.setProperty('inset','auto','important');
  d.style.setProperty('margin','0','important');
  d.style.setProperty('transform','none','important');
  d.style.setProperty('box-sizing','border-box','important');
  d.style.setProperty('max-width','calc(100vw - 16px)','important');
  const w=d.getBoundingClientRect().width;
  const left=Math.max(8,Math.min(window.innerWidth-w-8,r.left+(r.width-w)/2));
  const top=r.bottom+6;
  d.style.setProperty('left',left+'px','important');
  d.style.setProperty('top',top+'px','important');
  d.style.setProperty('max-height',Math.max(80,window.innerHeight-top-8)+'px','important');
  d.style.setProperty('overflow-y','auto','important');
 };
 place();
 window.addEventListener('resize',place);
 window.addEventListener('scroll',place,true);
 d.addEventListener('close',()=>{window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);},{once:true});
}
function lmPayMonthPickerYear(year){
 if(year<1900||year>2200)return;const d=document.getElementById('lm-pay-month-dialog');if(!d)return;
 const t=hrText,months=currentLang==='ar'?['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر']:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 d.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px"><strong>'+t('اختيار شهر الدورة','Select cycle month')+'</strong><button type="button" class="portal-ghost-btn" onclick="document.getElementById(\'lm-pay-month-dialog\').close()">✕</button></div><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><button type="button" class="portal-ghost-btn" onclick="lmPayMonthPickerYear('+(year-1)+')" aria-label="'+t('السنة السابقة','Previous year')+'">−</button><strong>'+year+'</strong><button type="button" class="portal-ghost-btn" onclick="lmPayMonthPickerYear('+(year+1)+')" aria-label="'+t('السنة التالية','Next year')+'">+</button></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">'+months.map((m,i)=>{const value=year+'-'+String(i+1).padStart(2,'0');return '<button type="button" style="padding:10px 4px;border-radius:8px" class="'+(value===d.lmSelected?'portal-action-btn':'portal-ghost-btn')+'" onclick="lmPayMonthPickerSelect(\''+value+'\')">'+m+'</button>'}).join('')+'</div>';
}
function lmPayMonthPickerSelect(value){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(value))return;const d=document.getElementById('lm-pay-month-dialog'),callback=d?.lmOnSelect;d?.close();if(callback){callback(value);return;}lmPayChangeMonth(value);const el=document.getElementById('lm-pay-month-picker');if(el)el.innerHTML=lmPayMonthPickerMarkup();}
function lmPayChangeMonth(value){lmPayrollState.month=value;lmPayAttendanceLink.month=null;lmPayAttendanceLink.byCode={};lmPayAttendanceLink.period=null;lmPayAttendanceLink.raw880=[];lmPayAttendanceLink.raw109=[];lmPayRenderAttendancePreview();lmSafeCycleShow();lmPayRenderRows();lmOtRadarRender();lmDashboardOtUpdate();const el=document.getElementById('lm-pay-att-link-status');if(el)el.textContent=hrText('جارٍ تحديث مؤثرات الدورة تلقائيًا...','Updating cycle effects automatically...');lmPayAutoSchedule();}
function lmPayEmployee(e){
 const code=getEmployeeCode(e),base={gross:lmPayNum(lmPayField(e,['الراتب الشامل','المرتب الشامل','gross salary','gross_salary','total salary','الشامل','الاجر الشامل','الأجر الشامل','comprehensiveSalary','grossSalary'])),insurance:lmPayNum(lmPayField(e,['أجر الاشتراك التأميني','insuranceContributionWage','insuranceWage','insuredWage'])),phone:0,transport:0,glasses:0,bonus:0,meal:0,overtime:0,other:0,penalty:0,loan:0,medical:0,absence:0,lateness:0,included:1,insured:!!lmPayNum(lmPayField(e,['أجر الاشتراك التأميني','insuranceContributionWage','insuranceWage','insuredWage'])),secondary:false};
 return lmPayLinkedInput(e,{...base,...(lmPayrollState.overrides[code]||{})});
}
function lmPayEdit(code,key,value){
 if(key==='penalty'&&lmPayAttendanceLink.month===lmPayrollState.month&&(lmPayAttendanceLink.disciplinary||[]).some(x=>x.code===String(code)&&x.days!==null)){lmPayRenderRows(true);return;}
 if(!lmPayrollState.overrides[code])lmPayrollState.overrides[code]={};
 lmPayrollState.overrides[code][key]=['insured','secondary'].includes(key)?value==='true':lmPayNum(value);
 // Refresh only the edited employee row, not the entire table.
 const r=lmPayrollState.results.find(x=>String(x.code)===String(code));
 if(r){r.input=lmPayEmployee(r.e);r.calc=lmPayCalc(r.input);const tr=Array.from(document.querySelectorAll('#lm-payroll-table tbody tr')).find(el=>el.dataset.payCode===String(code));if(tr)tr.outerHTML=lmPayRowHtml(r);lmPayUpdateSummary();}
}
function lmPayUpdateSummary(){
 const count=document.getElementById('lm-pay-summary');if(!count)return;
 const total=lmPayrollState.results.reduce((a,r)=>a+r.calc.net,0);
 count.textContent=`${lmPayrollState.results.length} employees / موظف — Net total / إجمالي الصافي: ${lmPayMoney(total)} EGP`;
}
function lmPayChangePage(delta){lmPayrollState.page+=delta;lmPayRenderRows(true);}
function lmPaySearch(){lmPayrollState.page=1;lmPayRenderRows();lmOtRadarRender();}
function lmPayRowHtml(r){
 const columns=['gross','insurance','phone','transport','glasses','bonus','meal','overtime','other','penalty','loan','medical','absence','lateness'];
 const code=String(r.code),safe=escapeHtml(code),encoded=encodeURIComponent(code);
 const period=LactoPayrollCycle.schedule(lmPayrollState.month,lmSafeCycleSettings()),w=lmPayServiceWindow(r.e,period);
 const flag=w?.settlement?hrText('تسوية نهائية — للمراجعة','Final settlement — review'):w?.missingHire?hrText('تاريخ التعيين غير متاح','Hire date missing'):w&&w.start>period.start?hrText('تعيين خلال الدورة — للمراجعة','Hired during cycle — review'):'';
 return `<tr data-pay-code="${safe}"><td>${safe}</td><td>${escapeHtml(getEmployeeName(r.e))}${w?.settlement?`<button type="button" class="portal-ghost-btn text-amber-400" onclick="lmFinalSettlementOpen(decodeURIComponent('${encoded}'))">${escapeHtml(flag)}</button>`:flag?'<div class="text-amber-400 text-xs">'+escapeHtml(flag)+'</div>':''}</td>${columns.map(key=>`<td><input aria-label="${key} ${safe}" class="hr-feature-input" style="width:95px" type="text" inputmode="decimal" value="${lmPayMoney(lmPayNum(r.input[key])).replace(/,/g,'')}" ${key==='penalty'&&r.input.disciplinaryItems?.length?'readonly title="Linked disciplinary draft"':''} onchange="lmPayEdit(decodeURIComponent('${encoded}'),'${key}',this.value)"></td>`).join('')}<td><select class="hr-feature-input" onchange="lmPayEdit(decodeURIComponent('${encoded}'),'insured',this.value)"><option value="true" ${r.input.insured?'selected':''}>Yes</option><option value="false" ${!r.input.insured?'selected':''}>No</option></select></td><td><select class="hr-feature-input" onchange="lmPayEdit(decodeURIComponent('${encoded}'),'secondary',this.value)"><option value="false" ${!r.input.secondary?'selected':''}>No</option><option value="true" ${r.input.secondary?'selected':''}>10% withholding</option></select></td><td>${lmPayMoney(r.calc.tax)}</td><td>${lmPayMoney(r.calc.insuranceEmployee)}</td><td>${lmPayMoney(r.calc.martyrs)}</td><td class="font-bold">${lmPayMoney(r.calc.net)}</td><td><button class="portal-ghost-btn" onclick="lmPayDetails(decodeURIComponent('${encoded}'))">${hrText('عرض الحسبة','Breakdown')}</button></td></tr>`;
}

function lmFinalGratuity(hire,end,gross){
 if(!hire||!end||hire>end)return null;
 const [hy,hm,hd]=hire.split('-').map(Number),[ey,em,ed]=end.split('-').map(Number);
 const years=ey-hy-((em<hm||(em===hm&&ed<hd))?1:0);
 return {years,amount:lmPayRound(Math.max(0,gross)*(Math.min(years,5)*.5+Math.max(0,years-5)))};
}
function lmFinalSettlementOpen(code){
 if(!portalIsAdmin())return;
 const r=lmPayrollState.results.find(x=>String(x.code)===String(code));if(!r)return;
 const period=LactoPayrollCycle.schedule(lmPayrollState.month,lmSafeCycleSettings()),w=lmPayServiceWindow(r.e,period);if(!w?.settlement)return;
 const days=Math.round((Date.parse(w.last)-Date.parse(w.start))/86400000)+1,base=r.input,ss=r.e.hr_leave_end_service_snapshot||{};
 const fullGross=lmPayNum(base.gross),insurance=lmPayInsuredWage(fullGross,base.insurance),gross=lmPayRound(fullGross/30*days);
 const leaveDays=ss.remainingDays!=null&&Number.isFinite(Number(ss.remainingDays))?Math.max(0,Number(ss.remainingDays)):null;
 const t=hrText,esc=escapeHtml;
 const hire=lm8Date(lmPayField(r.e,['تاريخ التعيين','date_of_hiring','hireDate','hire date'])),end=lm8Date(lm22Lifecycle(r.e).endDate),proposal=lmFinalGratuity(hire,end,fullGross);
 document.getElementById('lm-final-settlement')?.remove();
 const modal=document.createElement('div');modal.id='lm-final-settlement';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
 modal.style.cssText='position:fixed;inset:0;z-index:100000;background:#020617dd;display:grid;place-items:center;padding:12px';
 const fields=[['overtime',t('الإضافي','Overtime'),base.overtime],['other',t('استحقاقات أخرى خاضعة','Other taxable earnings'),base.other],['leave',t('مقابل الإجازات — معفى من ضريبة الدخل','Leave payout — income tax exempt'),leaveDays===null?0:lmPayRound(leaveDays*fullGross/30)],['phone',t('بدل اتصال مستحق','Phone allowance'),lmPayRound(lmPayNum(base.phone)*days/30)],['transport',t('بدل انتقال مستحق','Transport allowance'),lmPayRound(lmPayNum(base.transport)*days/30)],['glasses',t('بدل نظارة مستحق','Glasses allowance'),lmPayRound(lmPayNum(base.glasses)*days/30)],['bonus',t('حافز مستحق','Bonus'),lmPayRound(lmPayNum(base.bonus)*days/30)],['meal',t('وجبة مستحقة','Meal'),lmPayRound(lmPayNum(base.meal)*days/30)],['penalty',t('جزاء','Penalty'),base.penalty],['loan',t('سلف وأقساط','Loans'),base.loan],['medical',t('طبي','Medical'),base.medical],['absence',t('غياب','Absence'),base.absence],['lateness',t('تأخير','Lateness'),base.lateness]];
 modal.innerHTML='<section dir="'+(currentLang==='ar'?'rtl':'ltr')+'" style="width:min(850px,98vw);max-height:94vh;overflow:auto;background:#101d35;color:#e2e8f0;padding:24px;border-radius:16px"><h2 class="font-bold text-xl">'+t('مسودة التسوية النهائية','Final settlement draft')+'</h2><p>'+esc(getEmployeeName(r.e))+' — '+esc(code)+'</p><p>'+esc(w.start)+' — '+esc(w.last)+' | '+days+' '+t('يوم خدمة','service days')+'</p><p class="text-amber-300">'+t('غير معتمد للصرف؛ راجع المؤثرات والبدلات ومبالغ التسوية.','Not approved for payment; verify effects, allowances and settlement amounts.')+'</p><p>'+t('رصيد الإجازات المسجل عند الخروج: ','Recorded exit leave balance: ')+(leaveDays===null?t('غير متاح — يلزم مراجعة','Missing — review required'):leaveDays)+'</p><p class="text-amber-300">'+t('مكافأة نهاية الخدمة المقترحة: ','Proposed gratuity: ')+(proposal?'<strong dir="ltr" style="display:inline-block">'+lmPayMoney(proposal.amount)+' EGP</strong></p><p>'+t('سنوات الخدمة المكتملة: ','Completed service years: ')+proposal.years+'</p><p class="text-amber-300">'+t('بانتظار اعتماد المدير التجاري','Awaiting commercial director approval'):t('تاريخ الخدمة غير متاح — يلزم مراجعة','Missing service dates — review required'))+'</p><div class="grid grid-cols-1 md:grid-cols-2 gap-2">'+fields.map(([k,label,v])=>'<label>'+esc(label)+'<input data-field="'+k+'" type="number" min="0" step="0.01" class="hr-feature-input w-full" value="'+Math.max(0,lmPayNum(v))+'"></label>').join('')+'</div><div data-result class="my-4"></div><div class="flex flex-wrap gap-2"><button data-preview class="portal-action-btn">'+t('معاينة','Preview')+'</button><button data-print class="portal-ghost-btn">'+t('طباعة','Print')+'</button><button data-close class="portal-ghost-btn">'+t('إغلاق','Close')+'</button></div></section>';
 document.body.append(modal);
 function calculate(){
 const v=Object.fromEntries([...modal.querySelectorAll('[data-field]')].map(el=>[el.dataset.field,Math.max(0,lmPayNum(el.value))]));
 const exempt=lmPayRound(v.leave);
 const c=lmPayCalc({...base,...v,gross,insurance,other:v.other});
 const totalEarnings=lmPayRound(c.earning+exempt),net=lmPayRound(c.net+exempt);
 return [[t('الأجر الشهري الشامل','Monthly gross'),fullGross],[t('الأجر المستحق','Earned gross'),gross],[t('أجر الاشتراك التأميني','Insured wage'),insurance],...fields.map(([k,label])=>[label,v[k]]),[t('المكافأة المقترحة — غير مدرجة بالصافي','Proposed gratuity — excluded from net'),proposal?.amount??0],[t('إجمالي الاستحقاقات المعفاة من ضريبة الدخل','Income-tax exempt settlement earnings'),exempt],[t('إجمالي الاستحقاقات','Total earnings'),totalEarnings],[t('حصة الموظف التأمينية','Employee insurance'),c.insuranceEmployee],[t('ضريبة الدخل','Income tax'),c.tax],[t('صندوق الشهداء','Martyrs fund'),c.martyrs],[t('إجمالي الاستقطاعات','Total deductions'),c.deductions],[t('صافي التسوية قبل المكافأة','Net settlement before gratuity'),net],[t('صافي التسوية شامل المكافأة المقترحة — تقديري غير معتمد','Estimated net including proposed gratuity — not approved'),proposal?lmPayRound(net+proposal.amount):null]];
 }
 function table(){return '<table style="width:100%;border-collapse:collapse">'+calculate().map(([k,v])=>'<tr><td style="padding:6px;border-bottom:1px solid #999">'+esc(k)+'</td><td style="padding:6px;border-bottom:1px solid #999;text-align:end">'+(v===null?esc(t('غير متاح','Unavailable')):'<span dir="ltr" style="display:inline-block">'+esc(lmPayMoney(v))+' EGP</span>')+'</td></tr>').join('')+'</table>';}
 function refresh(){modal.querySelector('[data-result]').innerHTML=table();}
 function preview(print){const win=window.open('','_blank','width=900,height=850');if(!win){void lmDialog(t('اسمح بالنوافذ المنبثقة','Allow popups'));return;}win.opener=null;win.document.write('<!doctype html><html dir="'+(currentLang==='ar'?'rtl':'ltr')+'"><head><meta charset="utf-8"><title>Final settlement draft</title><style>body{font:14px Arial;margin:28px;color:#111}h1{font-size:22px}@media print{button{display:none}tr{break-inside:avoid}}</style></head><body><h1>LACTO MISR — '+t('مسودة التسوية النهائية','Final settlement draft')+'</h1><p>'+esc(getEmployeeName(r.e))+' — '+esc(code)+'</p><p>'+esc(period.id)+' | '+esc(w.start)+' — '+esc(w.last)+' | '+days+' '+t('يوم','days')+'</p><p>'+t('غير معتمد للصرف — مراجعة الرصيد والمؤثرات ومبالغ التسوية مطلوبة','Not approved for payment — verify leave, effects and settlement amounts')+'</p>'+table()+'<button onclick="window.print()">'+t('طباعة','Print')+'</button></body></html>');win.document.close();if(print){win.focus();win.print();}}
 modal.addEventListener('input',refresh);modal.querySelector('[data-preview]').onclick=()=>preview(false);modal.querySelector('[data-print]').onclick=()=>preview(true);modal.querySelector('[data-close]').onclick=()=>modal.remove();refresh();
}

function lmPayServiceWindow(e,period){
 const lifecycle=lm22Lifecycle(e);
 const hire=lm8Date(lmPayField(e,['تاريخ التعيين','date_of_hiring','hireDate','hire date']));
 const end=lm8Date(lifecycle.endDate),ended=lifecycle.status==='ended';
 if(ended&&!end)return null;
 const start=hire&&hire>period.start?hire:period.start;
 const last=ended&&end<period.lastAttendanceDate?end:period.lastAttendanceDate;
 return start>last?null:{start,last,settlement:ended&&end>=period.start&&end<=period.lastAttendanceDate,missingHire:!hire};
}
function lmPayCycleEmployees(period=LactoPayrollCycle.schedule(lmPayrollState.month,lmSafeCycleSettings())){
 return allEmployees.filter(e=>lmPayServiceWindow(e,period));
}
function lmPayRenderRows(keepPage=false){
 const target=document.getElementById('lm-payroll-table');if(!target)return;
 const q=String(document.getElementById('lm-pay-search')?.value||'').trim().toLowerCase();
 const employees=lmPayCycleEmployees().filter(e=>!q||String(getEmployeeCode(e)).toLowerCase()===q||getEmployeeName(e).toLowerCase().includes(q));
 lmPayrollState.results=employees.map(e=>({e,code:getEmployeeCode(e),input:lmPayEmployee(e)})).map(r=>({...r,calc:lmPayCalc(r.input)}));
 const columns=[['gross','الشامل / Gross'],['insurance','أجر الاشتراك / Insured wage'],['phone','اتصال / Phone'],['transport','انتقال / Transport'],['glasses','نظارة / Glasses'],['bonus','حافز / Bonus'],['meal','وجبة / Meal'],['overtime','إضافي مالي / OT'],['other','استحقاقات أخرى / Other'],['penalty','جزاء / Penalty'],['loan','قسط / Loan'],['medical','طبي / Medical'],['absence','غياب / Absence'],['lateness','تأخير / Lateness']];
 const pages=Math.max(1,Math.ceil(lmPayrollState.results.length/lmPayrollState.pageSize));
 if(!keepPage)lmPayrollState.page=1;
 lmPayrollState.page=Math.max(1,Math.min(pages,lmPayrollState.page));
 const pageRows=lmPayrollState.results.slice((lmPayrollState.page-1)*lmPayrollState.pageSize,lmPayrollState.page*lmPayrollState.pageSize);
 target.innerHTML=`<table class="hr-feature-table w-full text-xs"><thead><tr><th>Code / الكود</th><th>Name / الاسم</th>${columns.map(x=>`<th>${x[1]}</th>`).join('')}<th>Insured?</th><th>Other employer?</th><th>Tax / الضريبة</th><th>Insurance / التأمين</th><th>Martyrs / الشهداء</th><th>Net / الصافي</th><th>تفاصيل / Details</th></tr></thead><tbody>${pageRows.map(lmPayRowHtml).join('')}</tbody></table>`;
 const nav=document.getElementById('lm-pay-pages');if(nav){nav.innerHTML=`<button type="button" class="portal-ghost-btn" onclick="lmPayChangePage(-1)" ${lmPayrollState.page===1?'disabled':''}>${hrText('السابق','Previous')}</button> <span style="padding:0 12px">${lmPayrollState.page} / ${pages} — ${lmPayrollState.results.length} ${hrText('موظف','employees')}</span> <button type="button" class="portal-ghost-btn" onclick="lmPayChangePage(1)" ${lmPayrollState.page===pages?'disabled':''}>${hrText('التالي','Next')}</button>`;}
 lmPayUpdateSummary();
}
function lmPayCloseDetails(){document.getElementById('lm-pay-modal')?.remove();}
function lmPayDetails(code){
 const r=lmPayrollState.results.find(x=>String(x.code)===String(code));if(!r)return;
 lmPayCloseDetails();
 const c=r.calc,lines=[['الأجر الشامل / Gross',r.input.gross],['أجر الاشتراك المستخدم / Insured wage',c.insuredWage],['حصة صاحب العمل التأمينية / Employer insurance (not employee deduction)',c.employerInsurance],['الإضافي النقدي / Overtime',r.input.overtime],['استحقاقات أخرى / Other',r.input.other],['إجمالي الاستحقاقات / Earnings',c.earning],['تأمينات الموظف / Insurance',c.insuranceEmployee],['الإعفاءات الضريبية المحسوبة / Tax exclusions',c.excluded],['الجزاءات / Penalties',c.penalty],['الغياب / Absence',c.absence],['التأخير / Lateness',c.lateness],['الوعاء الشهري / Monthly tax base',c.taxableMonth],['الوعاء السنوي بعد الإعفاء الشخصي / Annual tax base',c.annualTaxable],['ضريبة الدخل / Income tax',c.tax],['صندوق الشهداء / Martyrs',c.martyrs],['إجمالي الاستقطاعات / Deductions',c.deductions],['صافي المرتب / Net',c.net]];
 if(r.input.disciplinaryItems?.length){const items=r.input.disciplinaryItems;lines.push([hrText('أيام الجزاءات المخصومة','Sanction days deducted'),items.reduce((n,x)=>n+x.days,0)],[hrText('أيام مرحلة من دورات سابقة','Days carried in'),items.reduce((n,x)=>n+(x.carriedIn||0),0)],[hrText('أيام مرحلة للدورة التالية','Days carried out'),items.reduce((n,x)=>n+(x.carriedOut||0),0)]);}
 const modal=document.createElement('div');modal.id='lm-pay-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Payroll breakdown');
 modal.style.cssText='position:fixed;inset:0;z-index:99999;background:#020617c9;display:flex;align-items:center;justify-content:center;padding:12px';
 modal.onclick=e=>{if(e.target===modal)lmPayCloseDetails()};
 modal.innerHTML='<div style="background:#101f37;border:1px solid #38bdf8;border-radius:18px;padding:20px;width:min(760px,100%);max-height:90vh;overflow:auto;color:#e2e8f0" dir="'+(currentLang==='ar'?'rtl':'ltr')+'"><div style="display:flex;justify-content:space-between;gap:16px;align-items:center"><h3 class="font-bold text-lg">'+escapeHtml(getEmployeeName(r.e))+' — '+escapeHtml(r.code)+'</h3><button type="button" id="lm-pay-modal-close" class="portal-ghost-btn" aria-label="Close">✕ إغلاق</button></div><div class="grid grid-cols-1 md:grid-cols-2 gap-2">'+lines.map(([k,v])=>'<div style="display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid #64748b55;padding:8px"><span>'+k+'</span><strong>'+lmPayMoney(v)+'</strong></div>').join('')+'</div><p class="text-amber-300 text-xs mt-3">'+hrText('عرض حسابي تجريبي؛ غير معتمد للصرف.','Calculation preview; not approved for payment.')+'</p></div>';
 document.body.appendChild(modal);modal.querySelector('#lm-pay-modal-close').onclick=lmPayCloseDetails;modal.querySelector('button').focus();
}
if(!window.__lmPayEscapeBound){window.__lmPayEscapeBound=true;document.addEventListener('keydown',e=>{if(e.key==='Escape')lmPayCloseDetails()});}
function lmPayParseCSV(text){
 const rows=[],line=[];let cell='',quoted=false;
 for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted;}else if(ch===','&&!quoted){line.push(cell);cell='';}else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&text[i+1]==='\n')i++;line.push(cell);if(line.some(x=>x.trim()))rows.push(line.slice());line.length=0;cell='';}else cell+=ch;}
 line.push(cell);if(line.some(x=>x.trim()))rows.push(line);return rows;
}
async function lmPayImport(file){
 if(!file)return;const box=document.getElementById('lm-pay-import-status');
 try{
 const rows=lmPayParseCSV((await file.text()).replace(/^\ufeff/,''));if(rows.length<2)throw Error('CSV empty');
 const keys=['gross','insurance','phone','transport','glasses','bonus','meal','overtime','other','penalty','loan','medical','absence','lateness'];
 const heads=rows[0].map(x=>x.trim().toLowerCase());const codeIndex=heads.findIndex(x=>['code','employee code','employee_code','كود الموظف','الكود'].includes(x));if(codeIndex<0)throw Error('Missing Code column');
 const staged=[],errors=[];const known=new Set(allEmployees.map(e=>String(getEmployeeCode(e)).trim()));
 rows.slice(1).forEach((row,i)=>{const code=String(row[codeIndex]||'').trim();if(!known.has(code)){errors.push('Row '+(i+2)+': unknown code '+code);return;}const change={};for(const key of keys){const ix=heads.indexOf(key);if(ix<0||!String(row[ix]||'').trim())continue;const raw=String(row[ix]).trim();if(!/^[-+]?\d+(?:\.\d+)?$/.test(raw)){errors.push('Row '+(i+2)+': invalid '+key);continue;}change[key]=Number(raw);}if(Object.keys(change).length)staged.push({code,change});});
 if(errors.length){box.textContent='Import blocked / الاستيراد موقوف: '+errors.slice(0,8).join(' | ');return;}
 const unique=new Set(staged.map(x=>x.code));if(unique.size!==staged.length)throw Error('Duplicate employee codes in CSV');
 if(!await lmDialog('Apply '+staged.length+' CSV rows to local payroll preview only? No Firebase writes. / تطبيق '+staged.length+' صف على المعاينة فقط؟',true))return;
 for(const {code,change} of staged)lmPayrollState.overrides[code]={...(lmPayrollState.overrides[code]||{}),...change};
 box.textContent='Imported '+staged.length+' rows into local preview. No Firebase writes / تم تحميل '+staged.length+' صف للمعاينة دون حفظ في قاعدة البيانات.';lmPayRenderRows();
 }catch(e){box.textContent='Import error / خطأ الاستيراد: '+e.message;}
}
async function lmPayApproveDisciplinaryPilot(){
 const t=hrText,month=lmPayrollState.month;
 try{
 const access=await lmPortalRequirePermission('payroll','approve');
 const period=lmPayAttendanceLink.period;
 if(lmPayAttendanceLink.month!==month||!period)throw Error(t('انتظر اكتمال ربط الحضور','Wait for attendance link'));
 const items=lmPayAttendanceLink.disciplinary||[];
 if(items.some(x=>x.days===null))throw Error(t('توجد جزاءات تحتاج مراجعة مالية','Unresolved sanctions require review'));
 const employees=lmPayCycleEmployees(period),rows={};
 for(const e of employees){
 const code=String(getEmployeeCode(e)),parts=items.filter(x=>x.code===code);
 if(!parts.length)continue;
 const input=lmPayEmployee(e),gross=Number(input.gross),days=parts.reduce((n,x)=>n+x.days,0);
 if(!(gross>0)||days>5||days<0)throw Error(t('بيانات تسوية غير صالحة: ','Invalid settlement: ')+code);
 rows[code]={gross,days,amount:lmPayRound(days*gross/30),items:parts.map(x=>({id:x.id,date:x.date,sanction:x.sanction,days:x.days,carriedIn:x.carriedIn||0,carriedOut:x.carriedOut||0}))};
 }
 if(!Object.keys(rows).length)throw Error(t('لا توجد تسويات للاعتماد','No settlements to approve'));
 if(!await lmDialog(t('اعتماد تسوية تجريبية فقط للدورة ','Approve pilot settlement only for ')+month,true))return;
 if(lmPayrollState.month!==month||lmPayAttendanceLink.period!==period)throw Error(t('تغيرت الدورة؛ أعد المراجعة','Cycle changed; review again'));
 const ledger=(await db.ref('payroll_disciplinary_pilot').once('value')).val()||{};
 if(Object.values(ledger).some(x=>x?.status==='PILOT_APPROVED'&&x.start>period.start))throw Error(t('توجد دورة لاحقة معتمدة','A later cycle is already approved'));
 const ref=db.ref('payroll_disciplinary_pilot/'+month);
 const result=await ref.transaction(current=>current===null?{status:'PILOT_APPROVED',month,start:period.start,endExclusive:period.endExclusive,approvedBy:access.uid,approvedAt:firebase.database.ServerValue.TIMESTAMP,rows}:undefined);
 if(!result.committed)throw Error(t('سبق اعتماد تسوية هذه الدورة','Cycle settlement already approved'));
 showToast(t('تم حفظ التسوية التجريبية دون صرف','Pilot settlement saved without payment'));
 }catch(e){showToast(e.message,true);}
}
function lmPayReadiness(){
 const all=lmPayCycleEmployees().map(e=>({code:String(getEmployeeCode(e)),name:getEmployeeName(e),input:lmPayEmployee(e)}));
 const issues=[];
 for(const r of all){
  if(!(r.input.gross>0))issues.push({code:r.code,name:r.name,reason:hrText('الراتب الشامل غير موجود','Gross salary missing')});
  for(const k of ['gross','insurance','phone','transport','glasses','bonus','meal','overtime','other','penalty','loan','medical','absence','lateness']){
   const v=Number(r.input[k]||0);
   if(!Number.isFinite(v)||v<0)issues.push({code:r.code,name:r.name,reason:k+': '+hrText('قيمة غير صالحة','Invalid amount')});
  }
 }
 return {count:all.length,issues};
}
function lmPayShowReadiness(){
 const box=document.getElementById('lm-pay-readiness');if(!box)return;
 const check=lmPayReadiness();
 const status=check.issues.length?hrText('غير جاهز للاعتماد','Not ready for approval'):hrText('المدخلات الأساسية مكتملة؛ ما زالت مراجعة الحضور والورديات والمالية مطلوبة','Basic inputs complete; attendance, shifts and Finance reviews still required');
 box.innerHTML='<p class="font-bold mb-2">'+check.count+' '+hrText('موظف','employees')+' — '+check.issues.length+' '+hrText('ملاحظة','issues')+' — '+status+'</p>'+
 check.issues.slice(0,100).map(x=>'<p class="text-xs">'+escapeHtml(x.code)+' — '+escapeHtml(x.name)+' — '+escapeHtml(x.reason)+'</p>').join('');
}
function lmPayExport(){
 const headers=['Code','Name','Gross','Insurance Wage','Phone','Transport','Glasses','Bonus','Meal','Overtime','Other','Penalty','Loan','Medical','Absence','Lateness','Insured','Secondary employer','Earnings','Insurance deduction','Tax base monthly','Tax base annual','Income tax','Martyrs fund','Total deductions','Net','Status'];
 const lines=[headers,...lmPayrollState.results.map(r=>[r.code,getEmployeeName(r.e),...['gross','insurance','phone','transport','glasses','bonus','meal','overtime','other','penalty','loan','medical','absence','lateness'].map(k=>r.input[k]),r.input.insured,r.input.secondary,r.calc.earning,r.calc.insuranceEmployee,r.calc.taxableMonth,r.calc.annualTaxable,r.calc.tax,r.calc.martyrs,r.calc.deductions,r.calc.net,'SIMULATION_NOT_APPROVED'])];
 const csv='﻿'+lines.map(row=>row.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='payroll_simulation_'+lmPayrollState.month+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function lmAnnualRaisePreview(){
 const root=document.getElementById('hr-payroll-view');if(!root)return;
 root.innerHTML=`<div id="lm-pay-layout" style="display:flex;flex-direction:column;align-items:stretch;width:100%;max-width:100%;min-width:0;box-sizing:border-box;margin-inline:auto"><h1 class="text-2xl font-bold mb-3">${hrText('المرتبات — ورشة الحساب والمراجعة','Payroll — Calculation workbench')}</h1><div id="lm-pay-filter-bar" class="glass-card rounded-xl p-3 mb-3 flex flex-wrap gap-3 items-end"><label>${hrText('بحث بالكود أو الاسم','Code/name')}<input id="lm-pay-search" class="hr-feature-input block" oninput="lmPaySearch()"></label><div>${hrText('شهر الدورة','Cycle month')}<div id="lm-pay-month-picker">${lmPayMonthPickerMarkup()}</div></div><label class="portal-ghost-btn" style="cursor:pointer">${hrText('استيراد CSV','Import CSV')}<input type="file" accept=".csv,text/csv" style="display:none" onchange="lmPayImport(this.files[0]);this.value=''"></label><button class="portal-action-btn" onclick="lmPayApproveDisciplinaryPilot()">${hrText('اعتماد تسوية الجزاءات التجريبية','Approve pilot sanction settlement')}</button><button class="portal-ghost-btn" onclick="lmPayShowReadiness()">${hrText('فحص جاهزية المرتبات','Payroll readiness check')}</button><button class="portal-action-btn" onclick="lmPayExport()">${hrText('تصدير كشف الحساب CSV','Export payroll CSV')}</button><button class="portal-ghost-btn" onclick="lmPayRaisePage()">${hrText('معاينة العلاوة السنوية','Annual raise preview')}</button></div><p id="lm-pay-import-status" class="text-sky-300 text-sm mb-2"></p><details class="glass-card rounded-xl p-3 mb-3"><summary class="font-bold text-sky-300" style="cursor:pointer">${hrText('إعدادات الدورة والمطابقة','Cycle settings and reconciliation')}</summary><div id="lm-pay-pilot-tools" class="mt-3"></div></details><details class="glass-card rounded-xl p-3 mb-3"><summary class="font-bold text-sky-300" style="cursor:pointer">${hrText('تفاصيل ربط الحضور','Attendance link details')} <span id="lm-pay-att-link-status" class="text-xs"></span></summary><div id="lm-pay-att-preview" class="mt-3 text-sm"></div></details><details class="glass-card rounded-xl p-3 mb-3"><summary class="font-bold text-sky-300" style="cursor:pointer">${hrText('تقرير الإضافي والتنبيهات 60%','Overtime report and 60% alerts')}</summary><section class="mt-3" id="lm-ot-radar"></section></details><div id="lm-pay-readiness" class="text-amber-300 mb-2" aria-live="polite"></div><div id="lm-pay-summary" class="text-sky-300 mb-2"></div><div class="overflow-x-auto glass-card rounded-xl" id="lm-payroll-table"></div><div id="lm-pay-pages" class="flex flex-wrap justify-center items-center gap-2 mt-3 mb-4"></div><div id="lm-pay-raise" class="mt-4 hidden"></div></div>`;
 // Layout only: shared width and internal horizontal scrolling.
 const layout=root.querySelector('#lm-pay-layout');
 for(const panel of layout.children){
  for(const [key,value] of Object.entries({'width':'100%','max-width':'100%','min-width':'0','box-sizing':'border-box','margin-left':'0','margin-right':'0','align-self':'stretch','float':'none'}))panel.style.setProperty(key,value,'important');
 }
 const tableHost=root.querySelector('#lm-payroll-table');
 tableHost.style.setProperty('overflow-x','auto','important');
 tableHost.style.setProperty('display','block','important');
 lmPayRenderRows();
 lmSafePilotMount();
 lmOtRadarRender();
 lmPayAutoStart();
}
const lmRaiseDraft={rate:7,year:2027,referenceVerified:false};
function lmPayRaisePage(){
 const root=document.getElementById('hr-payroll-view');if(!root)return;
 const year=lmRaiseDraft.year,rate=lmRaiseDraft.rate;
 const rows=allEmployees.map(e=>({code:getEmployeeCode(e),name:getEmployeeName(e),...lmRaiseRow(e,year,rate)}));
 root.innerHTML=`<div class="flex flex-wrap justify-between gap-3 mb-4"><h1 class="text-2xl font-bold">${hrText('العلاوات الدورية السنوية','Annual raises')}</h1><button class="portal-ghost-btn" onclick="lmAnnualRaisePreview()">${hrText('العودة للمرتبات','Back to payroll')}</button></div>
 <p class="text-amber-300 mb-3">${hrText('هذه معاينة مسودة فقط. لا تُغيّر أجور الموظفين أو قاعدة البيانات. يجب اعتماد أجر اشتراك ديسمبر السابق قبل تنفيذ العلاوة.','Draft preview only. No employee wages or database records are changed. Previous December insured wages must be approved before posting.')}</p>
 <div class="glass-card rounded-xl p-4 mb-4 flex flex-wrap gap-3 items-end"><label>${hrText('سنة العلاوة','Raise year')}<input id="lm-raise-work-year" type="text" inputmode="numeric" class="hr-feature-input block" value="${year}"></label><label>${hrText('نسبة العلاوة المعتمدة %','Approved raise %')}<input id="lm-raise-work-rate" type="text" inputmode="decimal" class="hr-feature-input block" value="${rate}"></label><button class="portal-action-btn" onclick="lmRaiseRecalculate()">${hrText('إعادة الحساب للجميع','Recalculate all')}</button><button class="portal-ghost-btn" onclick="lmRaiseSaveDraft()">${hrText('حفظ مسودة المعاينة','Save preview draft')}</button></div>
 <p id="lm-raise-draft-status" class="text-sky-300 mb-3"></p><div class="overflow-x-auto glass-card rounded-xl"><table class="hr-feature-table w-full"><thead><tr><th>Code</th><th>${hrText('الموظف','Employee')}</th><th>${hrText('الشهور','Months')}</th><th>${hrText('أجر الاشتراك المرجعي','Reference insured wage')}</th><th>${hrText('الشامل الحالي','Current gross')}</th><th>${hrText('العلاوة','Raise')}</th><th>${hrText('الشامل المقترح','Suggested gross')}</th><th>${hrText('الحالة','Status')}</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${escapeHtml(r.code)}</td><td>${escapeHtml(r.name)}</td><td>${r.calc.ok?r.calc.months:'—'}</td><td>${lmPayMoney(r.wage)}</td><td>${lmPayMoney(r.gross)}</td><td>${r.calc.ok?lmPayMoney(r.calc.increase):'—'}</td><td>${r.calc.ok?lmPayMoney(r.calc.updatedGross):'—'}</td><td>${r.calc.ok?'Preview':'Missing reference'}</td></tr>`).join('')}</tbody></table></div>`;
}
function lmRaiseRecalculate(){const rate=lmRaiseNum(document.getElementById('lm-raise-work-rate')?.value),year=Number(document.getElementById('lm-raise-work-year')?.value);if(!Number.isFinite(rate)||rate<0||rate>100||!Number.isInteger(year)||year<2020||year>2100){void lmDialog(hrText('سنة أو نسبة غير صحيحة','Invalid rate or year'));return;}lmRaiseDraft.rate=rate;lmRaiseDraft.year=year;lmPayRaisePage();}
function lmRaiseSaveDraft(){
 const rate=lmRaiseNum(document.getElementById('lm-raise-work-rate')?.value),year=Number(document.getElementById('lm-raise-work-year')?.value);
 if(!Number.isFinite(rate)||rate<0||rate>100||!Number.isInteger(year)||year<2020||year>2100){void lmDialog(hrText('سنة أو نسبة غير صحيحة','Invalid rate or year'));return;}
 lmRaiseDraft.rate=rate;lmRaiseDraft.year=year;
 const status=document.getElementById('lm-raise-draft-status');if(status)status.textContent=hrText('تم حفظ نسبة المسودة في جلسة البورتال الحالية فقط؛ لم تتغير مرتبات الموظفين في Firebase.','Draft rate saved for this portal session only; no Firebase employee wages changed.');
}

/* Lacto Misr attendance operational-day helpers. Pilot: no payroll authorization. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.LactoAttendanceDay=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function dayKey(timestamp){const d=new Date(Number(timestamp));if(!Number.isFinite(d.getTime()))throw Error('INVALID_TIMESTAMP');const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(d).map(p=>[p.type,p.value]));let key=`${parts.year}-${parts.month}-${parts.day}`;if(Number(parts.hour)<9){const prev=new Date(Date.parse(key+'T00:00:00Z')-86400000);key=prev.toISOString().slice(0,10);}return key;}
 function timestamp(row){const n=Number(row?.createdAt??row?.punchTimestamp??row?.attemptStartedAt);return Number.isFinite(n)&&n>0?n:NaN;}
 function events(rows,key){return Object.values(rows||{}).filter(r=>r&&Number.isFinite(timestamp(r))&&dayKey(timestamp(r))===key&&['IN','OUT'].includes(r.punchType)&&String(r.verificationStatus||'').toUpperCase()!=='REJECTED').sort((a,b)=>timestamp(a)-timestamp(b));}
 function summary(rows,key){const all=events(rows,key);const first=all.find(r=>r.punchType==='IN')||null;const last=first?all.filter(r=>r.punchType==='OUT'&&timestamp(r)>timestamp(first)).at(-1)||null:null;const lastMovement=first?all.filter(r=>timestamp(r)>=timestamp(first)).at(-1):null;const provisionalOut=!last&&first&&all.length>1?all.at(-1):null;return {key,events:all,firstIn:first,lastOut:last,provisionalOut,lastMovement,elapsedMinutes:last?Math.floor((timestamp(last)-timestamp(first))/60000):null,provisionalMinutes:provisionalOut?Math.floor((timestamp(provisionalOut)-timestamp(first))/60000):null,needsReview:!!first&&(!last||lastMovement?.punchType==='IN'),status:!first?'NO_CHECK_IN':!last?'MISSING_CHECK_OUT':lastMovement?.punchType==='IN'?'UNRESOLVED_LAST_IN':'PENDING_SHIFT_REVIEW'};}
 function canSubmit(rows,key,punchType){if(!['IN','OUT'].includes(punchType))return false;if(punchType==='IN')return true;const all=events(rows,key);const first=all.find(r=>r.punchType==='IN');return !!first;}
 return Object.freeze({dayKey,timestamp,events,summary,canSubmit});
});

function lmOvertimeFIFO(events,openingDebit=0){
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const queue=[],history=[],seen=new Set();let debt=round(Math.max(0,Number(openingDebit)||0));
 for(const e of [...events].sort((a,b)=>a.date.localeCompare(b.date)||(a.order||0)-(b.order||0)||a.id.localeCompare(b.id))){
  if(seen.has(e.id))continue;seen.add(e.id);
  if(e.type==='CANCEL'){
   let remaining=7;
   for(const lot of queue){const used=round(Math.min(lot.remaining,remaining));lot.remaining=round(lot.remaining-used);remaining=round(remaining-used);if(used)history.push({cancelId:e.id,earnId:lot.id,kind:lot.kind,hours:used});if(!remaining)break;}
   debt=round(debt+remaining);
  }else{
   const used=round(Math.min(debt,e.hours));debt=round(debt-used);
   queue.push({...e,remaining:round(e.hours-used)});
   if(used)history.push({earnId:e.id,kind:e.kind,hours:used,reason:'OUTSTANDING_CANCELLATION'});
  }
 }
 const totals={day:0,night:0,rest:0,unknown:0};
 for(const lot of queue)totals[lot.kind]=round(totals[lot.kind]+lot.remaining);
 return {payableHours:round(Object.values(totals).reduce((a,b)=>a+b,0)),carriedDebitHours:debt,totals,weightedHours:totals.unknown?null:round(totals.day*1.35+totals.night*1.70+totals.rest*2),lots:queue,history};
}
/* Lacto Misr phase 3: read-only shift calculation. No Firebase or payroll writes. */
(function(root){'use strict';
 const r=n=>Math.round((n+Number.EPSILON)*100)/100;
 const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
 function calculate(input){
  const shift=String(input?.shift||'').toUpperCase(), records=input?.records;
  if(!['A','B','C','D'].includes(shift)||!Array.isArray(records))throw Error('Invalid shift or records');
  const seen=new Set(), rows=[], flags=[];
  for(const item of records){
   const id=String(item?.id||'');
   if(!id||seen.has(id)){flags.push({id,reason:'MISSING_OR_DUPLICATE_ID'});continue;}seen.add(id);
   const date=String(item.date||'');
   if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){flags.push({id,reason:'INVALID_DATE'});continue;}
   const status=String(item.status||'');
   if(!['APPROVED','REST','LEAVE','SICK','CANCEL_SHIFT','PENDING_REVIEW'].includes(status)){flags.push({id,reason:'INVALID_STATUS'});continue;}
   if(status==='PENDING_REVIEW'||item.payrollHold===true){flags.push({id,reason:'UNRESOLVED_ATTENDANCE'});continue;}
   if(status==='APPROVED'&&!finite(item.hours)){flags.push({id,reason:'MISSING_VERIFIED_HOURS'});continue;}
   if(item.extraHours!==undefined&&!finite(item.extraHours)){flags.push({id,reason:'INVALID_EXTRA_HOURS'});continue;}
   rows.push({...item,id,date,status});
  }
  // B/C targets are scoped to the configured payroll cycle, not calendar months.
  // Fail closed rather than silently calculating a monthly target on arbitrary rows.
  const period=input?.period;
  if(shift==='B'||shift==='C'){
   if(!period||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(period.start||''))||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(period.endExclusive||''))||period.start>=period.endExclusive){
    flags.push({id:'CYCLE',reason:'PAYROLL_CYCLE_REQUIRED'});
   }else{
    for(let i=rows.length-1;i>=0;i--){
     if(rows[i].date<period.start||rows[i].date>=period.endExclusive){flags.push({id:rows[i].id,reason:'OUTSIDE_PAYROLL_CYCLE'});rows.splice(i,1);}
    }
   }
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  const worked=r(rows.filter(x=>x.status==='APPROVED').reduce((s,x)=>s+x.hours,0));
  const cancellationRows=rows.filter(x=>x.status==='CANCEL_SHIFT'&&['B','C'].includes(String(x.shift||shift).toUpperCase())&&!rows.some(y=>y.date===x.date&&y.status==='LEAVE')).filter((x,i,arr)=>arr.findIndex(y=>y.date===x.date)===i);
  const cancelled=cancellationRows.length;
  const recalled=rows.filter(x=>x.status==='APPROVED'&&x.restRecall===true).reduce((s,x)=>s+x.hours,0);
  let earned=0,target=null,creditedDays=null;
  if(['A','B','C'].includes(shift)){
   for(const x of rows.filter(x=>x.status==='APPROVED')){
    if(x.restRecall===true){earned+=x.hours;continue;}
    if(x.extraHours===undefined){flags.push({id:x.id,reason:'MISSING_APPROVED_DAILY_OT'});continue;}
    earned+=x.extraHours;
   }
  }else{
   creditedDays=new Set(rows.filter(x=>['APPROVED','REST','LEAVE','SICK','CANCEL_SHIFT'].includes(x.status)).map(x=>x.date)).size;
   // Shift D's overtime cannot be inferred from 19-day credit alone.
  }
  const events=[];
  if(shift!=='D'){
   cancellationRows.forEach(x=>events.push({id:x.id,date:x.date,type:'CANCEL',order:0}));
   for(const x of rows.filter(x=>x.status==='APPROVED')){
    const parts=x.restRecall===true?[['rest',x.hours]]:x.dayOt!=null&&x.nightOt!=null&&x.restOt!=null?(x.pattern==='night'?[['night',x.nightOt],['day',x.dayOt],['rest',x.restOt]]:[['day',x.dayOt],['night',x.nightOt],['rest',x.restOt]]):[['unknown',x.extraHours||0]];
    if(parts.some(p=>!finite(p[1]))||Math.abs(parts.reduce((n,p)=>n+p[1],0)-(x.restRecall===true?x.hours:x.extraHours||0))>.011){flags.push({id:x.id,reason:'INVALID_OVERTIME_BREAKDOWN'});continue;}
    if(parts.some(p=>p[0]==='unknown'&&p[1]>0))flags.push({id:x.id,reason:'MISSING_OVERTIME_BREAKDOWN'});
    parts.forEach(([kind,hours],i)=>{if(hours>0)events.push({id:x.id+':'+kind,date:x.date,type:'EARN',order:i+1,kind,hours});});
   }
  }
  const fifo=lmOvertimeFIFO(events,input.openingDebitHours);
  const debt=fifo.carriedDebitHours,payable=fifo.payableHours;
  const ready=flags.length===0&&rows.length>0&&shift!=='D';
  return {shift,workedHours:worked,targetHours:target,creditedDays,requiredDays:null,
   overtimeEarnedHours:shift==='D'?null:r(earned),payableOvertimeHours:shift==='D'?null:payable,
   fifo:shift==='D'?null:fifo,carriedDebitHours:shift==='D'?null:debt,cancelledShifts:cancelled,restRecallHours:r(recalled),
   readyForPayroll:ready,reviewRequired:!ready,flags,sourceRecords:rows.length,
   note:shift==='D'?'Security calculation pending; historical D records are not payable through this preview':ready?'Calculation preview; payroll approval is separate':'Blocked pending evidence or shift policy'};
 }
 root.LactoShiftEngine=Object.freeze({calculate});
 if(typeof module!=='undefined'&&module.exports)module.exports={calculate};
})(typeof window!=='undefined'?window:globalThis);

/* Shift D cycle settlement: deterministic PREVIEW only; no leave/payroll writes. */
(function(root){'use strict';
 const round=x=>Math.round((x+Number.EPSILON)*100)/100;
 const num=(x,name)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('INVALID_'+name);return x;};
 function preview(input){
  if(!input||!input.period||!/^\d{4}-\d{2}-\d{2}$/.test(input.period.start)||!/^\d{4}-\d{2}-\d{2}$/.test(input.period.endExclusive)||input.period.start>=input.period.endExclusive)throw Error('PAYROLL_CYCLE_REQUIRED');
  const credited=new Set(), flags=[], seen=new Set();
  for(const x of input.records||[]){
   if(!x||!x.id||seen.has(String(x.id))){flags.push('DUPLICATE_OR_MISSING_RECORD');continue;}
   seen.add(String(x.id));
   if(!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||x.date<input.period.start||x.date>=input.period.endExclusive){flags.push('OUTSIDE_CYCLE');continue;}
   if(x.payrollHold||x.status==='PENDING_REVIEW'){flags.push('PENDING_ATTENDANCE');continue;}
   if(['APPROVED','REST','LEAVE','SICK','CANCEL_SHIFT'].includes(x.status))credited.add(x.date);
   else flags.push('UNRECOGNIZED_DAY_STATUS');
  }
  const deficitDays=Math.max(0,19-credited.size), requiredHours=deficitDays*7;
  const earned=num(input.earnedOvertimeHours,'OVERTIME'), leave=num(input.availableLeaveDays,'LEAVE');
  const offsetOvertime=round(Math.min(requiredHours,earned));
  const afterOvertime=round(requiredHours-offsetOvertime);
  const offsetLeaveDays=round(Math.min(leave,afterOvertime/7));
  const outstandingHours=round(Math.max(0,afterOvertime-offsetLeaveDays*7));
  const approval=input.approval||null;
  let approved=false, carriedHours=0, salaryDeductionHours=0;
  if(approval){
   const carry=num(approval.carryHours,'CARRY'), salary=num(approval.salaryDeductionHours,'SALARY_DEDUCTION');
   if(Math.abs(carry+salary-outstandingHours)>.011)flags.push('APPROVAL_ALLOCATION_MISMATCH');
   if(!approval.actor||!approval.reason||!approval.approvedAt||!approval.approvalId)flags.push('APPROVAL_AUDIT_REQUIRED');
   if(flags.length===0&&approval.status==='APPROVED'){approved=true;carriedHours=carry;salaryDeductionHours=salary;}
  }
  return {requiredDays:19,creditedDays:credited.size,deficitDays,requiredHours,offsetOvertimeHours:offsetOvertime,remainingOvertimeHours:round(earned-offsetOvertime),proposedLeaveDays:offsetLeaveDays,outstandingHours,carriedHours,salaryDeductionHours,approved,readyForPosting:approved&&flags.length===0,flags,alerts:[...(deficitDays?['SHIFT_D_DAY_DEFICIT']:[]),...(offsetOvertime?['OVERTIME_OFFSET_PROPOSED']:[]),...(offsetLeaveDays?['LEAVE_OFFSET_PROPOSED']:[]),...(outstandingHours?['ADMIN_APPROVAL_REQUIRED']:[])],note:'PREVIEW_ONLY: no leave balance, overtime or salary is changed by this function'};
 }
 root.LactoShiftDSettlement=Object.freeze({preview});
 if(typeof module!=='undefined'&&module.exports)module.exports={preview};
})(typeof window!=='undefined'?window:globalThis);

/* Phase 4: auditable, read-only shift-to-payroll preview; no database writes. */
(function(root){'use strict';
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 function calculate({shiftInput,monthlyPayrollInput,approvedOvertimeRate,approvedNightHours=0,approvedRestHours=0,approvedDayHours,rateDayMultiplier=1.35,rateNightMultiplier=1.70,rateRestMultiplier=2}){
  const reasons=[];
  if(!root.LactoShiftEngine?.calculate)throw Error('Shift engine unavailable');
  const shift=root.LactoShiftEngine.calculate(shiftInput);
  if(!shift.readyForPayroll)reasons.push('SHIFT_REVIEW_REQUIRED',...shift.flags.map(x=>x.reason));
  if(!monthlyPayrollInput||typeof monthlyPayrollInput!=='object')reasons.push('MISSING_PAYROLL_INPUT');
  const total=shift.payableOvertimeHours;
  const values=[approvedOvertimeRate,approvedNightHours,approvedRestHours,rateDayMultiplier,rateNightMultiplier,rateRestMultiplier];
  if(values.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0))reasons.push('INVALID_APPROVED_RATES');
  const day=approvedDayHours===undefined&&typeof total==='number'?total-approvedNightHours-approvedRestHours:approvedDayHours;
  if(typeof day!=='number'||!Number.isFinite(day)||day<0)reasons.push('INVALID_DAY_HOURS');
  if(typeof total!=='number'||!Number.isFinite(total)||Math.abs(day+approvedNightHours+approvedRestHours-total)>0.011)reasons.push('OVERTIME_HOURS_MISMATCH');
  if(monthlyPayrollInput && (typeof monthlyPayrollInput.gross!=='number'||!Number.isFinite(monthlyPayrollInput.gross)||monthlyPayrollInput.gross<0))reasons.push('MISSING_VALID_GROSS');
  if(monthlyPayrollInput?.insured===true && !(typeof monthlyPayrollInput.insurance==='number'&&Number.isFinite(monthlyPayrollInput.insurance)&&monthlyPayrollInput.insurance>0))reasons.push('MISSING_INSURANCE_WAGE');
  if(monthlyPayrollInput?.secondary===undefined)reasons.push('SECONDARY_TAX_STATUS_UNCONFIRMED');
  if(monthlyPayrollInput?.included!==1)reasons.push('GROSS_ALLOWANCE_DOUBLE_COUNT_RISK');
  if(reasons.length)return {ready:false,reasons:[...new Set(reasons)],shift,payroll:null,approved:false};
  const overtime=round(approvedOvertimeRate*(day*rateDayMultiplier+approvedNightHours*rateNightMultiplier+approvedRestHours*rateRestMultiplier));
  return {ready:true,reasons:[],shift,approved:false,payrollInput:{...monthlyPayrollInput,overtime},overtimeBreakdown:{dayHours:day,nightHours:approvedNightHours,restHours:approvedRestHours,rate:approvedOvertimeRate,overtime},note:'PREVIEW_ONLY_NOT_APPROVED; requires payroll calculation, evidence and authorized monthly approval'};
 }
 root.LactoPayrollShiftBridge=Object.freeze({calculate});
 if(typeof module!=='undefined'&&module.exports)module.exports={calculate};
})(typeof window!=='undefined'?window:globalThis);

/* Phase 6 pilot: independent payroll cycle and parallel reconciliation. No automatic payment. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.LactoPayrollCycle=api;})(typeof window!=='undefined'?window:null,function(){
'use strict';
const DAY_MS=86400000;
function iso(d){return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0')}
function date(y,m,day){return new Date(Date.UTC(y,m-1,Math.min(day,new Date(Date.UTC(y,m,0)).getUTCDate())))}
function addDays(d,n){return new Date(d.getTime()+n*DAY_MS)}
function cycle(month,startDay=21){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Invalid month');const d=Number(startDay);if(!Number.isInteger(d)||d<1||d>31)throw Error('Invalid start day');const [y,m]=month.split('-').map(Number);const start=date(y,m-1,d);const next=date(y,m,d);if(next<=start)throw Error('Invalid cycle dates');return {id:month,start:iso(start),endExclusive:iso(next),lastAttendanceDate:iso(addDays(next,-1)),calendarDays:Math.round((next-start)/DAY_MS),salaryDivisor:30};}
function config(v){const x={startDay:Number(v.startDay),salaryDivisor:30,hrReviewLeadDays:Number(v.hrReviewLeadDays),financeReviewLeadDays:Number(v.financeReviewLeadDays),deadlineDay:Number(v.deadlineDay)};if(!Number.isInteger(x.startDay)||x.startDay<1||x.startDay>31)throw Error('Start day must be 1–31');if(!Number.isInteger(x.hrReviewLeadDays)||x.hrReviewLeadDays<1||x.hrReviewLeadDays>10)throw Error('HR review lead must be 1–10 days');if(!Number.isInteger(x.financeReviewLeadDays)||x.financeReviewLeadDays<0||x.financeReviewLeadDays>=x.hrReviewLeadDays)throw Error('Finance lead must precede HR review');if(!Number.isInteger(x.deadlineDay)||x.deadlineDay<1||x.deadlineDay>31)throw Error('Invalid deadline day');return x;}
function schedule(month,settings){const c=config(settings),period=cycle(month,c.startDay),end=new Date(period.endExclusive+'T00:00:00Z');const [y,m]=month.split('-').map(Number);return {...period,hrReviewDate:iso(addDays(end,-c.hrReviewLeadDays)),financeReviewDate:iso(addDays(end,-c.financeReviewLeadDays)),nominalDeadlineDay:c.deadlineDay,deadlineDate:iso(date(y,m,c.deadlineDay))};}
function money(v){const n=Number(v);if(!Number.isFinite(n)||n<0)throw Error('Invalid amount');return Math.round((n+Number.EPSILON)*100)/100}
function reconcile(newRows,oldRows){if(!Array.isArray(newRows)||!Array.isArray(oldRows))throw Error('Invalid rows');const make=(rows,side)=>{const m=new Map();for(const r of rows){const code=String(r.code??'').trim();if(!/^[\w-]{1,40}$/.test(code))throw Error('Invalid employee code in '+side);if(m.has(code))throw Error('Duplicate code '+code+' in '+side);m.set(code,money(r.net));}return m};const a=make(newRows,'new'),b=make(oldRows,'existing');return [...new Set([...a.keys(),...b.keys()])].sort((x,y)=>x.localeCompare(y,undefined,{numeric:true})).map(code=>({code,existing:b.get(code)??null,newSystem:a.get(code)??null,difference:a.has(code)&&b.has(code)?Math.round((a.get(code)-b.get(code))*100)/100:null,status:!a.has(code)?'MISSING_NEW':!b.has(code)?'MISSING_EXISTING':Math.abs(a.get(code)-b.get(code))<.005?'MATCH':'DIFFERENCE'}));}
return {cycle,config,schedule,reconcile};
});


/* Integrated, non-posting payroll tools. Baseline UI and employee/leave workflows unchanged. */
const lmSafeCycleSettingsKey='lm-payroll-cycle-review-v2';
function lmSafeCycleSettings(){
 const defaults={startDay:21,hrReviewLeadDays:2,financeReviewLeadDays:0,deadlineDay:30};
 try{return LactoPayrollCycle.config({...defaults,...JSON.parse(localStorage.getItem(lmSafeCycleSettingsKey)||'{}')});}catch(_){return defaults;}
}
function lmSafePilotMount(){
 const host=document.getElementById('lm-pay-pilot-tools');if(!host)return;
 const s=lmSafeCycleSettings();
 host.innerHTML=`<section class="glass-card rounded-xl p-4" dir="${currentLang==='ar'?'rtl':'ltr'}"><h2 class="font-bold text-sky-300 mb-2">${hrText('دورة المرتبات والمطابقة','Payroll cycle and reconciliation')}</h2>
 <h3 class="font-bold">${hrText('مطابقة صافي المرتبات مع النظام الحالي','Compare net salaries with existing system')}</h3>
 <p class="text-xs my-2">CSV: Code,Net</p>
 <input id="lm-safe-csv" type="file" accept=".csv,text/csv" class="hr-feature-input" onchange="lmSafeCompare(this.files[0]);this.value=''"><div id="lm-safe-comparison" class="overflow-x-auto mt-3"></div>
 <hr class="my-4 border-slate-600">
 <div class="flex flex-wrap gap-3 items-end"><label>${hrText('يوم بداية الدورة','Cycle start day')}<input id="lm-safe-start" type="number" min="1" max="31" class="hr-feature-input block" oninput="lmSafeCycleDraftPreview()" value="${s.startDay}"></label>
 <label>${hrText('مراجعة HR قبل النهاية بأيام','HR review lead days')}<input id="lm-safe-hr" type="number" min="1" max="10" class="hr-feature-input block" oninput="lmSafeCycleDraftPreview()" value="${s.hrReviewLeadDays}"></label>
 <label>${hrText('مراجعة المالية قبل النهاية بأيام','Finance review lead days')}<input id="lm-safe-fin" type="number" min="0" max="9" class="hr-feature-input block" oninput="lmSafeCycleDraftPreview()" value="${s.financeReviewLeadDays}"></label>
 <label>${hrText('موعد الإرسال المستهدف','Target day')}<input id="lm-safe-deadline" type="number" min="1" max="31" class="hr-feature-input block" oninput="lmSafeCycleDraftPreview()" value="${s.deadlineDay}"></label>
 <button type="button" class="portal-action-btn" onclick="lmSafeCycleSave()">${hrText('حفظ إعدادات الدورة','Save cycle settings')}</button></div>
 <p class="text-xs text-slate-300 mt-2">${hrText('الأيام 29–31 تُضبط تلقائيًا على آخر يوم فعلي في الشهر الأقصر. اختيار الشهر من حقل الشهر أعلى الصفحة.','Days 29–31 use the actual last day of shorter months. Select the payroll month above.')}</p><p id="lm-safe-period" class="text-sm mt-3 text-sky-300" aria-live="polite"></p>
</section>`;
 lmSafeCycleShow();
}
function lmSafeCycleShow(){const el=document.getElementById('lm-safe-period');if(!el)return;try{const s=LactoPayrollCycle.schedule(lmPayrollState.month,lmSafeCycleSettings());el.textContent=`${hrText('من','From')} ${s.start} → ${hrText('إلى','To')} ${s.lastAttendanceDate} | ${s.calendarDays} ${hrText('يوم','days')} | HR: ${s.hrReviewDate} | ${hrText('المالية','Finance')}: ${s.financeReviewDate} | ${hrText('الإرسال','Send')}: ${s.deadlineDate}`;}catch(e){el.textContent=e.message}}
function lmSafeCycleDraftPreview(){const el=document.getElementById('lm-safe-period');if(!el)return;try{const n=id=>Number(document.getElementById(id)?.value);const c=LactoPayrollCycle.config({startDay:n('lm-safe-start'),hrReviewLeadDays:n('lm-safe-hr'),financeReviewLeadDays:n('lm-safe-fin'),deadlineDay:n('lm-safe-deadline')});const p=LactoPayrollCycle.schedule(lmPayrollState.month,c);el.textContent=`${hrText('معاينة غير محفوظة','Unsaved preview')}: ${p.start} → ${p.lastAttendanceDate} | HR: ${p.hrReviewDate} | ${hrText('المالية','Finance')}: ${p.financeReviewDate} | ${hrText('الإرسال','Send')}: ${p.deadlineDate}`;}catch(e){el.textContent=e.message;}}
function lmSafeCycleSave(){const val=id=>Number(document.getElementById(id).value);const box=document.getElementById('lm-safe-period');try{const c=LactoPayrollCycle.config({startDay:val('lm-safe-start'),hrReviewLeadDays:val('lm-safe-hr'),financeReviewLeadDays:val('lm-safe-fin'),deadlineDay:val('lm-safe-deadline')});localStorage.setItem(lmSafeCycleSettingsKey,JSON.stringify(c));lmPayAttendanceLink.month=null;lmPayAttendanceLink.byCode={};lmPayAttendanceLink.period=null;lmPayRenderAttendancePreview();lmPayRenderRows(true);lmSafeCycleShow();lmPayAutoSchedule();}catch(e){box.textContent=e.message}}
async function lmSafeCompare(file){if(!file)return;const box=document.getElementById('lm-safe-comparison');try{const text=await file.text();const lines=lmPayParseCSV(text.replace(/^\ufeff/,''));const h=lines.shift().map(v=>v.trim().toLowerCase()),ci=h.findIndex(x=>['code','employee code','الكود'].includes(x)),ni=h.findIndex(x=>['net','net salary','الصافي'].includes(x));if(ci<0||ni<0)throw Error('CSV requires Code and Net');const old=lines.filter(x=>x.some(y=>y.trim())).map(x=>({code:x[ci],net:x[ni]}));const current=lmPayrollState.results.map(x=>({code:String(x.code),net:x.calc.net}));const rows=LactoPayrollCycle.reconcile(current,old);box.replaceChildren();const p=document.createElement('p');p.textContent=`${rows.length} employees | ${rows.filter(x=>x.status==='MATCH').length} matched | ${rows.filter(x=>x.status!=='MATCH').length} require review`;box.append(p);const table=document.createElement('table');table.className='hr-feature-table w-full text-xs';const tr=document.createElement('tr');for(const h of ['Code','Existing','New','Difference','Status']){const th=document.createElement('th');th.textContent=h;tr.append(th)}table.append(tr);for(const r of rows){const tr=document.createElement('tr');for(const value of [r.code,r.existing,r.newSystem,r.difference,r.status]){const td=document.createElement('td');td.textContent=value===null?'—':String(value);tr.append(td)}table.append(tr)}box.append(table);}catch(e){box.textContent='Comparison error: '+e.message}}


/* 2026-11-11 UI consolidation only: preserve original leave calculation and Firebase reads/writes. */
(function(){
 const prior=renderHRFeature;
 renderHRFeature=function(page){
  const result=prior(page);
  if(page!=='leave-balances')return result;
  const root=document.getElementById('hr-leave-balances-view');
  if(!root)return result;
  const report=root.querySelector('#lm3-report');
  if(report)report.style.display='none';
  const heading=root.querySelector('h1');
  const actions=document.createElement('div');
  actions.id='lm-leave-top-actions';
  actions.className='flex flex-wrap items-center justify-end gap-2 mb-4';
  actions.innerHTML='<button type="button" class="portal-ghost-btn px-4 py-2" onclick="lmLeaveOpenFullReport()">'+hrText('التقارير','Reports')+'</button><button type="button" class="portal-action-btn px-4 py-2" onclick="lm12OpenOrdinaryReport()">'+hrText('التسوية ودورات التسوية','Settlement & cycles')+'</button>';
  if(heading)heading.after(actions);else root.prepend(actions);
  // Pending leave requests appear below the import and current balance controls.
  // No new card or artificial figures are introduced.
  return result;
 };
})();
function lmLeaveOpenFullReport(){
 const root=document.getElementById('hr-leave-balances-view');
 if(!root){if(typeof showToast==='function')showToast(hrText('صفحة الإجازات غير متاحة','Leave page unavailable'),true);return;}
 let report=root.querySelector('#lm3-report');
 // Recover the report UI if another page renderer omitted it. This is read-only.
 if(!report&&typeof lm3UI==='function'){
   const mount=document.createElement('div');mount.id='lm-leave-report-mount';
   mount.innerHTML=lm3UI();root.appendChild(mount);
   report=mount.querySelector('#lm3-report');
 }
 if(!report){if(typeof showToast==='function')showToast(hrText('تعذر فتح تقارير الإجازات','Unable to open leave reports'),true);return;}
 if(root.dataset.reportOpen==='1')return;
 root.dataset.reportOpen='1';
 const reportHost=report.parentElement===root?report:report.closest('#lm-leave-report-mount')||report;
 const elements=[...root.children].filter(x=>x!==reportHost);
 root._lmLeaveHiddenElements=elements.map(x=>[x,x.style.display]);
 if(reportHost!==report)reportHost.style.display='block';
 elements.forEach(x=>x.style.display='none');
 report.style.display='block';
 const back=document.createElement('button');
 back.type='button';back.id='lm-leave-report-back';
 back.className='portal-ghost-btn px-4 py-2 mb-4';
 back.textContent=hrText('← العودة لأرصدة الإجازات','← Back to leave balances');
 back.onclick=lmLeaveCloseFullReport;
 report.before(back);
 if(typeof lm3Apply==='function')lm3Apply();
 report.scrollIntoView({block:'start'});
}
function lmLeaveCloseFullReport(){
 const root=document.getElementById('hr-leave-balances-view'),report=root?.querySelector('#lm3-report');
 if(!root)return;
 (root._lmLeaveHiddenElements||[]).forEach(([el,display])=>{if(el.isConnected)el.style.display=display});
 if(report)report.style.display='none';
 root.querySelector('#lm-leave-report-mount')?.remove();
 document.getElementById('lm-leave-report-back')?.remove();
 delete root.dataset.reportOpen;
 root._lmLeaveHiddenElements=null;
}


/* One attendance daily table; raw punches remain accessible and export unchanged. */
(function(){
 const prior=lmAttFilter;
 lmAttFilter=function(){
  const raw=document.getElementById('lm-att-table');
  const summary=document.getElementById('lm-att-hours-summary');
  if(!raw||!summary)return;
  let original=document.getElementById('lm-att-original-records');
  if(!original){
   original=document.createElement('details');
   original.id='lm-att-original-records';
   original.className='mt-3';
   const title=document.createElement('summary');
   title.className='cursor-pointer text-sky-300 font-semibold mb-2';
   title.textContent=hrText('الحركات الأصلية والتفاصيل','Original punch events & details');
   original.appendChild(title);
   raw.before(original);original.appendChild(raw);
   original.addEventListener('toggle',()=>{if(original.open)prior();else raw.innerHTML='';});
  }
  if(original.open)prior();else{raw.innerHTML='';}
  const rows=lmAttFiltered(),groups=new Map();
  const kpi=document.getElementById('lm-att-kpis'),count=document.getElementById('lm-att-count');
  if(count)count.textContent=rows.length+' '+hrText('سجل مطابق للفلاتر','matching records');
  if(kpi)kpi.textContent='';
  for(const r of rows){
   const code=String(r.code||'').trim(),day=String(r.reportWorkday||lmAttDate(r)||'');
   if(!code||!day)continue;
   const key=code+'|'+day;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(r);
  }
  // Calendar rows are independent of punch existence and never persisted.
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const from=lmAttWorkspace.mode==='today'?today:(document.getElementById('lm-att-from')?.value||today.slice(0,8)+'01');
  const to=lmAttWorkspace.mode==='today'?today:(document.getElementById('lm-att-to')?.value||today);
  const query=document.getElementById('lm-att-code')?.value.trim()||'',dept=document.getElementById('lm-att-dept')?.value||'';
  const department=lmV5DeptGroups().find(d=>d.key===dept),emptyDays=[];
  const codes=new Set((allEmployees||[]).map(e=>String(getEmployeeCode(e)||'').trim()).filter(c=>c&&(!query||c.includes(query))&&(!department||department.codes.has(c))));
  const start=Date.parse(from+'T12:00:00Z'),end=Date.parse(to+'T12:00:00Z');
  if(Number.isFinite(start)&&Number.isFinite(end)&&start<=end){
   for(const code of codes)for(let ms=start;ms<=end;ms+=86400000){const date=new Date(ms).toISOString().slice(0,10),key=code+'|'+date;if(!groups.has(key)){const placeholder={id:'display-only:'+key,code,date,time:'',origin:'display-only',status:'NO_PUNCH',reportWorkday:date};groups.set(key,[placeholder]);emptyDays.push(placeholder);}}
  }
  const shiftRows=new Map(lmAttWorkHourRows(rows.concat(emptyDays),lmAttHolidayRanges).map(r=>[r.code+'|'+r.date,r]));
  const th=[hrText('الكود','Code'),hrText('الموظف','Employee'),hrText('التاريخ','Date'),hrText('الوردية','Shift'),hrText('الحضور','In'),hrText('الانصراف','Out'),hrText('المدة الفعلية','Elapsed'),hrText('إضافي خام','Raw OT'),hrText('نهاري × 1.35','Day × 1.35'),hrText('ليلي × 1.70','Night × 1.70'),hrText('إضافي بالمعامل','Weighted OT'),hrText('الحالة','Status'),hrText('إجراء الوردية','Shift action'),hrText('سبب الإجراء','Action reason'),hrText('الموقع','Location')];
  const extensionPreview=lmAttExtensionPreview(lmAttWorkspace.rows,lmAttWorkspace.shiftPlans||{},lmAttWorkspace.shiftExceptions||{});
   const orderedGroups=[...groups].sort((a,b)=>b[0].localeCompare(a[0]));
  const pageSize=100,pageCount=Math.max(1,Math.ceil(orderedGroups.length/pageSize));
  const temporaryEmployees=new Map(allEmployees.map(e=>[String(getEmployeeCode(e)),e]));
  const renderPage=page=>{
  page=Math.max(0,Math.min(pageCount-1,page));
  const tableRows=orderedGroups.slice(page*pageSize,(page+1)*pageSize).map(([key,items])=>{
   const sorted=items.filter(r=>r.origin!=='display-only').map(r=>({r,ms:Date.parse(lmAttDate(r)+'T'+lmAttTime(r))})).filter(x=>Number.isFinite(x.ms)).sort((a,b)=>a.ms-b.ms);
   const preview=extensionPreview.get(key);
   const first=sorted[0],last=sorted[sorted.length-1],day=key.slice(key.indexOf('|')+1),shift=shiftRows.get(key),isEmptyDay=!sorted.length;
   const complete=sorted.length>=2&&last.ms>first.ms&&last.ms-first.ms<=(shift?.shift==='D'&&shift?.pattern==='security'?26:20)*3600000
     &&items.filter(r=>!['schedule','exception','display-only'].includes(r.origin)).every(r=>r.reportPairStatus==='PAIRED');
   const minutes=complete?Math.floor((last.ms-first.ms)/60000):null;
   const elapsed=minutes===null?'—':String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
   const exception=(lmAttWorkspace.shiftExceptions||{})[lmV5ShiftKey(items[0].code,day)];
   const exceptionKind=exception?.kind||items.find(r=>r.origin==='exception')?.exceptionKind||'';
   const exceptionReason=exception?.reason||items.find(r=>r.origin==='exception')?.exceptionReason||'';
   const dayPlan=(lmAttWorkspace.shiftPlans||{})[lmV5ShiftKey(items[0].code,day)];
   const extension=dayPlan?.extension;
   const temporary=shift?.shift==='D'||weeklyRestPlaceholder(dayPlan,day)||dayPlan?.kind==='REST'||dayPlan?.kind==='LEAVE'||exceptionKind==='CANCEL'||lmIsHoliday(day,lmAttHolidayRanges)?null:lmTemporaryHoursFor(lmAttTemporaryHours,items[0].code,day,shift?.shift||'A',temporaryEmployees.get(String(items[0].code)));
   const actionLabel=[temporary?hrText('مواعيد مؤقتة ','Temporary hours ')+temporary.start+'–'+temporary.end+' ('+temporary.id+')':'',exceptionKind?lmAttExceptionLabel(exceptionKind):'',extension?hrText('استمرار عمل حتى ','Shift extension until ')+extension.endDate+' '+extension.endTime:''].filter(Boolean).join(' / ')||'—';
   const actionReason=[temporary?.reason,exceptionReason,extension?.reason].filter(Boolean).join(' / ');
   const weeklyRest=['A','B'].includes(String(dayPlan?.shift||'A'))&&[5,6].includes(new Date(day+'T12:00:00Z').getUTCDay());
   const state=
     shift?.status==='HOLIDAY'||(isEmptyDay&&shift?.shift!=='D'&&lmIsHoliday(day,lmAttHolidayRanges))?hrText('إجازة رسمية','Official holiday'):
     shift?.status==='HOLIDAY_OVERTIME'?hrText('عمل بإجازة رسمية ×2','Official holiday work ×2'):
     exceptionKind==='CANCEL'?hrText('إلغاء عمل — مسجل','Work cancelled — recorded'):
     exceptionKind==='REST'?hrText('راحة استثنائية — مسجلة','Exceptional rest — recorded'):
     exceptionKind==='RECALL'||exceptionKind==='CANCEL_REST'?hrText('استدعاء — مراجعة البصمات','Recall — review punches'):
     isEmptyDay?((dayPlan?.shift==='D'&&lmAttWorkspace.rows.some(r=>String(r.code)===String(items[0].code)&&lmAttDate(r)===day&&r.reportWorkday===lmV5ShiftAdd(day,-1)&&r.reportPunch==='OUT'))||(dayPlan?.shift==='D'&&dayPlan?.pattern==='security'&&dayPlan?.rotationAnchor&&['WORK','REST'].includes(dayPlan.kind)?lmSecurityRotation(dayPlan.rotationAnchor,day).kind:dayPlan?.kind)==='REST'||weeklyRest?hrText('راحة','Rest'):dayPlan?.kind==='LEAVE'?hrText('إجازة','Leave'):dayPlan?.cancelled?hrText('إلغاء وردية','Cancelled shift'):(day>today?hrText('وردية مجدولة','Scheduled shift'):day===today?hrText('بانتظار البصمات','Awaiting punches'):hrText('لا توجد بصمات','No punches'))):complete?(shift?.shift==='D'?hrText('وردية أمن مكتملة','Security shift paired'):hrText('زوج بصمات','Paired')):hrText('ناقص / مراجعة','Incomplete / review');
   const map=items.map(x=>lmAttMapLink(x)).find(x=>x!=='—')||'—';
   const plan=(lmAttWorkspace.shiftPlans||{})[lmV5ShiftKey(items[0].code,day)];
   const values=[items[0].code,lmAttEmployeeName(items[0]),day,(shift?.shift||plan?.shift)==='D'?'Security':(shift?.shift||plan?.shift||'—'),first?lmAttTime(first.r):'—',complete?lmAttTime(last.r):'—',elapsed,shift?.ot==null?'—':shift.ot.toFixed(2),shift?.dayOt==null?'—':(Math.round(shift.dayOt*135)/100).toFixed(2),shift?.nightOt==null?'—':(Math.round(shift.nightOt*170)/100).toFixed(2),shift?.ot==null?'—':(Math.round(((shift.dayOt||0)*1.35+(shift.nightOt||0)*1.70+(shift.restOt||0)*2)*100)/100).toFixed(2),state,actionLabel,actionReason||'—'];
   if(!preview&&extension){values[11]=hrText('استمرار — يحتاج مراجعة شروط البصمات أو الجدول','Extension — punch or schedule review required');}
   if(preview){const clock=ms=>new Date(ms).toTimeString().slice(0,8),mins=Math.floor((preview.workedMs??(preview.last-preview.first))/60000);values[3]=preview.shift;values[4]=clock(preview.first);values[5]=clock(preview.last);values[6]=String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');const parts=lmAttExtensionHolidayParts(preview,day,lmAttHolidayRanges);values[7]=parts.ot.toFixed(2);values[8]=(parts.dayOt*1.35).toFixed(2);values[9]=(parts.nightOt*1.70).toFixed(2);values[10]=(parts.dayOt*1.35+parts.nightOt*1.70+parts.restOt*2).toFixed(2);values[11]=preview.base?hrText('وردية أصلية — معاينة','Base shift — preview'):hrText('استمرار عمل — معاينة غير مرحلة','Extension — unposted preview');if(parts.holiday)values[11]=preview.base?hrText('وردية أصلية بإجازة رسمية ×2','Base shift on official holiday ×2'):hrText('استمرار عمل بإجازة رسمية ×2','Extension on official holiday ×2');values[12]=preview.base?'—':hrText('بداية استمرار محسوبة — وردية ','Calculated extension start — shift ')+preview.extension.date;values[13]=preview.base?'—':preview.extension.reason;}
   return '<tr>'+values.map(v=>'<td>'+lmAttSafe(v)+'</td>').join('')+'<td>'+map+'</td></tr>';
  });
  const selectedCodes=[...new Set(orderedGroups.slice(page*pageSize,(page+1)*pageSize).map(([k])=>k.slice(0,k.indexOf('|'))))];
  const cCodes=new Set(Object.entries(lmAttWorkspace.shiftPlans||{}).filter(([key,p])=>String(p?.shift||'').toUpperCase()==='C').map(([key,p])=>String(p.code||key.slice(0,key.lastIndexOf('_')))));
  const holidayInfo=lmAttHolidayRanges===null?'':'<p class="text-xs text-sky-300">'+hrText('فترات الإجازات الرسمية في الفلتر: ','Official holiday periods in filter: ')+lmAttSafe(lmAttHolidayRanges.filter(h=>h.from<=to&&h.to>=from).map(h=>h.from+' → '+h.to).join(' | ')||hrText('لا توجد','None'))+'</p>';
  const holidayWarning=lmAttHolidayRanges===null?'<p class="text-amber-200">'+hrText('تعذر قراءة القرارات الإدارية؛ الحسابات غير مكتملة','Holiday decisions unavailable; calculations incomplete')+'</p>':'';
  const cCycleSummaries=query&&selectedCodes.length===1&&from<=to&&from<=today?lmAttSettlementCards(selectedCodes[0],from,to<today?to:today,groups):'';
  summary.innerHTML='<div class="flex flex-wrap justify-between items-center gap-2 mb-3"><h3 class="font-bold text-sky-300">'+hrText('السجل اليومي الموحد','Unified daily attendance')+'</h3></div>'+holidayInfo+holidayWarning+(lmAttHolidayRanges===null?'':cCycleSummaries)+
   '<div class="overflow-x-auto"><table class="hr-feature-table w-full"><thead><tr>'+th.map(x=>'<th>'+lmAttSafe(x)+'</th>').join('')+'</tr></thead><tbody>'+tableRows.join('')+'</tbody></table></div>'+
   '<div class="flex flex-wrap items-center gap-3 mt-3"><button type="button" id="lm-att-prev-page" class="portal-ghost-btn">'+hrText('السابق','Previous')+'</button><span>'+hrText('صفحة','Page')+' '+(page+1)+' / '+pageCount+' — '+orderedGroups.length+' '+hrText('يوم موظف','employee-days')+'</span><button type="button" id="lm-att-next-page" class="portal-ghost-btn">'+hrText('التالي','Next')+'</button></div>';
  const prev=summary.querySelector('#lm-att-prev-page'),next=summary.querySelector('#lm-att-next-page');prev.disabled=page===0;next.disabled=page+1>=pageCount;prev.onclick=()=>renderPage(page-1);next.onclick=()=>renderPage(page+1);
  };renderPage(0);
 };
})();

/* Administrative decisions — phase 1: Firebase draft workspace. */
let lmDecisionReviewRows=[],lmDecisionReviewSource='';
function lmDecisionReviewFingerprint(){return JSON.stringify(['type','title','recitals','body'].map(k=>document.getElementById('lm-dec-'+k)?.value||''));}
function lmDecisionReviewDate(dates){
 if(dates.length!==1)return '';
 const raw=dates[0];let y,m,d;const months=['يناير','فبراير','مارس','ابريل','مايو','يونيو','يوليو','اغسطس','سبتمبر','اكتوبر','نوفمبر','ديسمبر'];
 let a=raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
 if(a){[,y,m,d]=a;}else if(a=raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/)){[,d,m,y]=a;}else if(a=raw.match(/^(\d{1,2})\s+(\S+)\s+(\d{4})$/)){d=a[1];m=months.indexOf(a[2])+1;y=a[3];}else return '';
 const iso=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');const dt=new Date(iso+'T12:00:00Z');return Number.isFinite(dt.getTime())&&dt.toISOString().slice(0,10)===iso?iso:'';
}
function lmDecisionReviewDetail(p){
 if(!['promotion','transfer'].includes(p.type))return '';
 const m=p.source.match(/(?:إلى|الى)\s+(.+?)(?=\s+(?:اعتبار[ًااً]*|بدء[ًااً]*|و(?:زيادة|زياده|صرف|منح|نقل|ترقية))|[،؛.]|$)/);
 return m?m[1].trim():'';
}
function lmDecisionInvalidateReview(){if(lmDecisionReviewSource&&lmDecisionReviewSource!==lmDecisionReviewFingerprint()){lmDecisionReviewRows=[];lmDecisionReviewSource='';const host=document.getElementById('lm-dec-analysis');if(host)host.textContent=hrText('تغير النص أو النوع؛ أعد التحليل.','Text or type changed; analyze again.');}}

const lmDecisionDrafts=new Map();
let lmDecisionEditing=null;
function lmDecisionPage(){
 const root=document.getElementById('hr-administrative-decisions-view');if(!root)return;
 if(!portalIsAdmin()){root.textContent=hrText('غير مصرح بالدخول','Access denied');return;}
 const t=hrText;
 const field=(id,ar,en,type='text')=>'<label class="block text-sm">'+t(ar,en)+'<input id="lm-dec-'+id+'" type="'+type+'" class="hr-feature-input block w-full mt-1"></label>';
 root.innerHTML='<h1 class="text-2xl font-bold mb-4">'+t('القرارات والتعليمات الإدارية','Administrative decisions & instructions')+'</h1><div class="glass-card rounded-xl p-4 mb-4"><p class="text-amber-300 text-sm mb-4">'+t('تسجيل رسمي وإرسال إلى حساب ESS التجريبي (2)؛ الإجازة الرسمية تؤثر على معاينة الحضور.','Official registration and pilot ESS delivery (2); official holidays affect attendance preview.')+'</p><div class="grid grid-cols-1 md:grid-cols-3 gap-3">'+field('number','رقم القرار','Decision number','number')+field('year','السنة','Year','number')+field('issued','تاريخ التحرير','Issue date','date')+'<label>'+t('نوع القرار','Decision type')+'<select id="lm-dec-type" class="hr-feature-input block w-full" onchange="lmDecisionToggleHoliday()"><option value="general">'+t('قرار إداري','Administrative decision')+'</option><option value="instruction">'+t('تعليمات إدارية','Administrative instructions')+'</option></select></label>'+field('title','موضوع القرار','Subject')+'</div><div id="lm-dec-holiday" class="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3" hidden>'+field('original','تاريخ المناسبة الأصلي','Original occasion date','date')+field('from','بداية الإجازة الفعلية','Actual holiday start','date')+field('to','نهاية الإجازة الفعلية','Actual holiday end','date')+'<label><input id="lm-dec-recall" type="checkbox"> '+t('السماح بالتكليف بالعمل','Work assignment permitted')+'</label></div><label class="block mt-3">'+t('الحيثيات والمراجع','Recitals and references')+'<textarea id="lm-dec-recitals" rows="4" class="hr-feature-input block w-full"></textarea></label><label class="block mt-3">'+t('مواد القرار','Decision articles')+'<textarea id="lm-dec-body" rows="6" class="hr-feature-input block w-full"></textarea></label><div class="rounded-lg border border-sky-500/30 p-3 mt-3"><button type="button" class="portal-ghost-btn" onclick="lmDecisionAnalyzeUI()">'+t('تحليل الأثر التنفيذي','Analyze executive effects')+'</button><div id="lm-dec-analysis" class="mt-2"></div><label class="block mt-2">'+t('الأثر المؤكد','Confirmed effect')+'<select id="lm-dec-effect" class="hr-feature-input block w-full" onchange="lmDecisionToggleHoliday()"><option value="none">'+t('لا أثر تنفيذي','No executive effect')+'</option><option value="holiday">'+t('إجازة رسمية','Official holiday')+'</option><option value="schedule">'+t('تعديل مواعيد العمل مؤقتًا','Temporary working hours')+'</option><option value="annual_raise">'+t('العلاوة الدورية','Annual raise')+'</option><option value="review">'+t('أثر آخر — مراجعة دون تنفيذ','Other effect — review only')+'</option></select></label><div id="lm-dec-raise" hidden>'+field('raise-date','تاريخ سريان العلاوة','Raise effective date','date')+field('raise-rate','النسبة المعتمدة %','Approved rate %','number')+'</div><div id="lm-dec-hours" class="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3" hidden>'+field('hours-reason','سبب التعديل','Reason')+field('hours-from','بداية التطبيق','First day','date')+field('hours-to','آخر يوم للتطبيق','Last day','date')+field('hours-start','الحضور المؤقت','Temporary start','time')+field('hours-end','الانصراف المؤقت','Temporary end','time')+'<div><label>'+t('نطاق التطبيق','Scope')+'<select id="lm-dec-hours-scope" class="hr-feature-input block w-full"><option value="ALL">'+t('الشركة بالكامل','Entire company')+'</option><option value="DEPARTMENTS">'+t('إدارات محددة','Selected departments')+'</option></select></label><div id="lm-dec-hours-depts" hidden></div></div>'+'<label>'+t('الوردية','Shift')+'<select id="lm-dec-hours-shift" class="hr-feature-input"><option>ALL</option><option>A</option><option>B</option><option>C</option></select></label><p id="lm-dec-hours-return"></p></div></div><label class="block mt-3">'+t('صفة جهة الاعتماد','Approving authority title')+'<input id="lm-dec-authority" class="hr-feature-input block w-full"></label><p class="text-sm text-sky-300 mt-3">'+t('إقرار الاطلاع إلزامي عند النشر.','Acknowledgement is mandatory upon publishing.')+'</p><div class="flex flex-wrap gap-2 mt-4"><button class="portal-action-btn" onclick="lmDecisionSave()">'+t('اعتماد وتسجيل القرار','Register decision')+'</button><button class="portal-ghost-btn" onclick="lmDecisionEditing=null;lmDecisionPage()">'+t('قرار جديد','New decision')+'</button></div><p id="lm-dec-status" class="mt-3 text-sm" aria-live="polite"></p></div><div class="glass-card rounded-xl p-4"><h2 class="font-bold mb-3">'+t('سجل القرارات','Decision register')+'</h2><div id="lm-dec-list"></div></div>';
 const today=essCairoDay(Date.now());
 const defaults={year:today.slice(0,4),issued:today,type:'general',authority:t('رئيس مجلس الإدارة والعضو المنتدب','Chairman and Managing Director')};
 const data=lmDecisionDrafts.get(lmDecisionEditing)||defaults;
 for(const key of ['number','year','issued','type','title','original','from','to','recitals','body','authority'])document.getElementById('lm-dec-'+key).value=data[key]||'';
 document.getElementById('lm-dec-recall').checked=!!data.recall;
 lmDecisionReviewRows=[];lmDecisionReviewSource='';
 for(const k of ['type','title','recitals','body']){const el=document.getElementById('lm-dec-'+k);el.addEventListener('input',lmDecisionInvalidateReview);el.addEventListener('change',lmDecisionInvalidateReview);}
 const scopeEl=document.getElementById('lm-dec-hours-scope'),deptHost=document.getElementById('lm-dec-hours-depts');deptHost.style.cssText='max-height:180px;overflow:auto;padding:8px';const deptMap=new Map();for(const e of allEmployees){const k=lmV5ShiftDept(e),d=lmV5Dept(e);if(k)deptMap.set(k,(currentLang==='en'?d.en||d.ar:d.ar||d.en)||k);}for(const [k,name] of [...deptMap].sort((a,b)=>a[1].localeCompare(b[1]))){const label=document.createElement('label'),cb=document.createElement('input');cb.type='checkbox';cb.value=k;label.className='flex items-center gap-2 py-1';label.append(cb,document.createTextNode(name));deptHost.append(label);}scopeEl.onchange=()=>{deptHost.hidden=scopeEl.value!=='DEPARTMENTS';};scopeEl.value='ALL';document.getElementById('lm-dec-hours-to').onchange=()=>{const v=document.getElementById('lm-dec-hours-to').value;document.getElementById('lm-dec-hours-return').textContent=v?t('العودة للمواعيد الأصلية: ','Normal hours resume: ')+lmV5ShiftAdd(v,1):'';};document.getElementById('lm-dec-number').readOnly=true;document.getElementById('lm-dec-year').readOnly=true;lmPortalTimePicker(document.getElementById('lm-dec-hours-start'));lmPortalTimePicker(document.getElementById('lm-dec-hours-end'));lmDecisionToggleHoliday();lmDecisionList();lmDecisionLoad();
}
function lmDecisionCandidateEffects(body){
 const normalize=v=>String(v||'').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[أإآ]/g,'ا').replace(/[\u064B-\u065F\u0640]/g,'').replace(/ة/g,'ه');
 const patterns=[['holiday_change',/(?:الغاء|ترحيل|تاجيل|استبدال).{0,50}اجازه/],['holiday',/اجازه\s+رسميه/],['schedule',/مواعيد العمل|تعديل الوردي|ساعات العمل/],['promotion',/ترقيه|ترقيت/],['transfer',/نقل\s+(?:الموظف|العامل|السيد)/],['salary',/علاوه\s+دوريه/]];
 const result=[];
 for(const raw of String(body||'').split(/[\n؛;]+|[.!؟](?=\s|$)/).map(x=>x.trim()).filter(Boolean)){
  const n=normalize(raw), matches=patterns.flatMap(([type,re])=>{const m=re.exec(n);return m?[{type,index:m.index}]:[]}).filter(x=>x.type!=='holiday'||!patterns[0][1].test(n)).sort((a,b)=>a.index-b.index);
  const codes=[...new Set([...n.matchAll(/(?:كود|رقم الموظف)\s*[:：]?\s*(\d+)/g)].map(m=>m[1]))];
  const dates=[...n.matchAll(/(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{1,2}\s+(?:يناير|فبراير|مارس|ابريل|مايو|يونيو|يوليو|اغسطس|سبتمبر|اكتوبر|نوفمبر|ديسمبر)\s+\d{4})/g)].map(m=>m[0]);
  for(let i=0;i<matches.length;i++){
   const m=matches[i],part=n.slice(m.index,matches[i+1]?.index??n.length);
   const amounts=[...part.matchAll(/(\d+(?:[.,]\d+)*)\s*(جنيها?|%|٪)/g)].map(x=>({text:x[1],unit:x[2]}));
   result.push({type:m.type,source:raw,candidateCodes:codes,candidateDates:dates,candidateAmounts:amounts,reviewRequired:true});
  }
 }
 return result;
}
function lmDecisionAnalyzeText(title,body){
 const norm=v=>String(v||'').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[أإآ]/g,'ا').replace(/[\u064B-\u065F\u0640]/g,'').replace(/ة/g,'ه');
 const text=norm(title+' '+body), dates=[];
 const add=(y,m,d)=>{const iso=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');if(Number.isFinite(Date.parse(iso+'T12:00:00Z'))&&new Date(iso+'T12:00:00Z').toISOString().slice(0,10)===iso&&!dates.includes(iso))dates.push(iso);};
 for(const m of text.matchAll(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b|\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/g)){if(m[1])add(m[1],m[2],m[3]);else add(m[6],m[5],m[4]);}
 const months=['يناير','فبراير','مارس','ابريل','مايو','يونيو','يوليو','اغسطس','سبتمبر','اكتوبر','نوفمبر','ديسمبر'];
 for(const m of text.matchAll(/(\d{1,2})\s+(يناير|فبراير|مارس|ابريل|مايو|يونيو|يوليو|اغسطس|سبتمبر|اكتوبر|نوفمبر|ديسمبر)\s+(\d{4})/g))add(m[3],months.indexOf(m[2])+1,m[1]);
 const effects=[];for(const [key,re] of [['holiday_change',/(الغاء|ترحيل|تاجيل|استبدال).{0,50}اجازه/],['holiday',/اجازه\s+رسميه/],['schedule',/مواعيد العمل|تعديل الوردي|ساعات العمل/],['promotion',/ترقيه|ترقيت/],['transfer',/نقل الموظف|نقل العامل|نقل السيد/],['salary',/علاوه\s+دوريه/]])if(re.test(text))effects.push(key);
 const codes=[...new Set([...text.matchAll(/(?:كود|رقم الموظف)\s*[:：]?\s*(\d+)/g)].map(m=>m[1]))];
 const amounts=[...text.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:جنيه|جنيها|%)/g)].map(m=>m[0]);
 return {effects,dates,codes,amounts};
}
function lmDecisionToggleHoliday(){
 const instruction=document.getElementById('lm-dec-type').value==='instruction',effect=document.getElementById('lm-dec-effect'),el=document.getElementById('lm-dec-holiday');
 if(instruction)effect.value='none';effect.disabled=instruction;
 const raise=document.getElementById('lm-dec-raise');if(raise){raise.hidden=instruction||effect.value!=='annual_raise';raise.style.display=raise.hidden?'none':'block';}const holiday=!instruction&&effect.value==='holiday';el.hidden=!holiday;el.style.display=holiday?'grid':'none';const h=document.getElementById('lm-dec-hours');if(h){h.hidden=instruction||effect.value!=='schedule';h.style.display=h.hidden?'none':'grid';}
}
function lmDecisionAnalyzeUI(){
 const get=id=>document.getElementById('lm-dec-'+id),a=lmDecisionAnalyzeText(get('title').value,get('body').value),t=hrText;
 const names={holiday:t('إجازة رسمية','Official holiday'),holiday_change:t('إلغاء أو ترحيل إجازة','Holiday change'),schedule:t('مواعيد العمل','Schedule'),promotion:t('ترقية','Promotion'),transfer:t('نقل','Transfer'),salary:t('راتب / علاوة','Salary'),bonus:t('مكافأة','Bonus'),penalty:t('جزاء','Penalty')};
 const instruction=get('type').value==='instruction';
 get('effect').value=instruction?'none':a.effects.length===1&&a.effects[0]==='holiday'?'holiday':a.effects.length===1&&a.effects[0]==='schedule'?'schedule':a.effects.length===1&&a.effects[0]==='salary'?'annual_raise':a.effects.length?'review':'none';
 if(get('effect').value==='holiday'&&a.dates.length===1){get('from').value=a.dates[0];get('to').value=a.dates[0];}
 get('analysis').textContent=(instruction?t('تعليمات دون تنفيذ. ','Instructions without execution. '):'')+t('الآثار المقترحة: ','Suggested effects: ')+(a.effects.map(x=>names[x]).join(' / ')||t('لم يتم التعرف على أثر','No recognized effect'))+' | '+t('التواريخ: ','Dates: ')+(a.dates.join(' / ')||'—')+' | '+t('الأكواد: ','Codes: ')+(a.codes.join(' / ')||'—')+' | '+t('القيم: ','Amounts: ')+(a.amounts.join(' / ')||'—')+' — '+t('راجع الأثر والتواريخ والنطاق قبل الاعتماد؛ الآثار الأخرى لا تنفذ آليًا.','Verify effect, dates and scope before approval; other effects are not executed automatically.');
 const candidates=instruction?[]:lmDecisionCandidateEffects(get('body').value);
 if(!instruction&&candidates.some(p=>p.type==='holiday_change')){
  const panel=document.createElement('div');panel.className='rounded border border-amber-500/40 p-3 mt-2';
  const heading=document.createElement('strong');heading.textContent=t('تصحيح إجازة رسمية — اختياري بعد المراجعة','Official holiday correction — optional after review');panel.append(heading);
  const add=(id,ar,en,type='text')=>{const label=document.createElement('label');label.className='block text-sm mt-2';label.textContent=t(ar,en);const input=document.createElement('input');input.id='lm-dec-correction-'+id;input.type=type;input.className='hr-feature-input block w-full';label.append(input);panel.append(label);return input;};
  const originalLabel=document.createElement('label');originalLabel.className='block text-sm mt-2';originalLabel.textContent=t('اختر قرار الإجازة الأصلي','Select original holiday decision');
  const original=document.createElement('select');original.id='lm-dec-correction-original';original.className='hr-feature-input block w-full';
  const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent=t('اختر القرار الأصلي','Select original decision');original.append(placeholder);
  for(const [key,d] of lmDecisionDrafts){if(d.type!=='holiday'||d.status!=='REGISTERED')continue;const opt=document.createElement('option');opt.value=key;opt.textContent=key+' — '+d.title+' | '+d.from+' → '+d.to;original.append(opt);}
  originalLabel.append(original);panel.append(originalLabel);
  const action=document.createElement('select');action.id='lm-dec-correction-action';action.className='hr-feature-input block w-full mt-2';
  for(const [v,ar,en] of [['none','مراجعة فقط','Review only'],['cancel','إلغاء كامل الإجازة','Cancel entire holiday'],['replace','استبدال فترة الإجازة','Replace holiday period']]){const opt=document.createElement('option');opt.value=v;opt.textContent=t(ar,en);action.append(opt);}panel.append(action);
  add('from','بداية الفترة البديلة','Replacement start','date');add('to','نهاية الفترة البديلة','Replacement end','date');
  const hint=document.createElement('p');hint.textContent=t('التصحيح يغير معاينة الحضور فقط، ولا يرحل المرتبات. لا يسمح بتصحيح مستقبلي أو تصحيح ثان لنفس القرار في هذه النسخة.','Correction changes attendance preview only, not payroll. Future or repeated corrections are not supported in this version.');panel.append(hint);get('analysis').append(panel);
 }
 lmDecisionReviewSource=lmDecisionReviewFingerprint();
 lmDecisionReviewRows=[];
 for(const p of candidates){
  const row=document.createElement('div');row.className='rounded border border-sky-500/30 p-3 mt-2';
  const heading=document.createElement('strong');heading.textContent=names[p.type]||p.type;row.append(heading);
  const source=document.createElement('div');source.className='text-xs opacity-80 mt-1';source.textContent=p.source;row.append(source);
  const fields=document.createElement('div');fields.className='grid grid-cols-1 md:grid-cols-2 gap-2 mt-2';row.append(fields);
  const add=(key,ar,en,value='',type='text')=>{const label=document.createElement('label');label.className='block text-sm';label.textContent=t(ar,en);const input=document.createElement('input');input.type=type;input.className='hr-feature-input block w-full mt-1';input.value=value;label.append(input);fields.append(label);input.addEventListener('input',()=>{status.value='pending';});return input;};
  const status=document.createElement('select');status.className='hr-feature-input block w-full mt-2';
  for(const [v,ar,en] of [['pending','بانتظار المراجعة','Pending review'],['accepted','قبول المقترح للمراجعة','Accept proposal for review'],['rejected','رفض المقترح','Reject proposal']]){const opt=document.createElement('option');opt.value=v;opt.textContent=t(ar,en);status.append(opt);}
  const code=add('code','كود الموظف / النطاق','Employee code / scope',p.candidateCodes.length===1?p.candidateCodes[0]:'');
  const date=add('date','تاريخ السريان (تحقق يدوي)','Effective date (verify manually)',lmDecisionReviewDate(p.candidateDates),'date');
  const detail=add('detail','التغيير المقترح / التفاصيل','Proposed change / details',lmDecisionReviewDetail(p));
  const amount=add('amount','القيمة أو النسبة المقترحة','Proposed amount or percentage',p.candidateAmounts.length===1?p.candidateAmounts[0].text+' '+p.candidateAmounts[0].unit:'');
  const note=add('note','ملاحظات المسؤول','Reviewer notes');
 if(p.type==='schedule'||p.type==='salary'){for(const el of [code,date,detail,amount])el.parentElement.hidden=true;const hint=document.createElement('p');hint.textContent=p.type==='schedule'?t('تؤخذ الفترة والمواعيد والنطاق من نموذج تعديل المواعيد أدناه.','Dates, hours and scope come from the schedule form below.'):t('تؤخذ النسبة والتاريخ من نموذج العلاوة أدناه.','Rate and date come from the raise form below.');fields.prepend(hint);}else if(!['bonus','penalty'].includes(p.type))amount.parentElement.hidden=true;
  row.append(status);get('analysis').append(row);
  lmDecisionReviewRows.push({type:p.type,source:p.source,code,date,detail,amount,note,status});
 }
 if(candidates.length){const hint=document.createElement('p');hint.className='text-sm mt-2';hint.textContent=t('هذه معاينة فقط. قبول المقترح لا ينفذ أي تعديل ولا يحفظه في قاعدة البيانات.','Preview only. Accepting a proposal neither executes nor persists changes.');get('analysis').append(hint);}
 lmDecisionToggleHoliday();
}
async function lmDecisionAudit(action,key,d,ip,code=''){
 const ref=db.ref('shift_audit').push();
 await ref.set({action,key,code,date:d.issued||'',reason:d.number+'/'+d.year+' — '+d.title,actorUid:portalAuth.currentUser.uid,actorCode:'778',actorRole:'ADMIN',at:firebase.database.ServerValue.TIMESTAMP,workstationIP:ip,decisionId:key});
}
function lmDecisionCollectReviews(rows,documentType,effect){
 if(documentType==='instruction')return [];
 return rows.map((r,i)=>{
 const status=r.status.value;
 if(!['accepted','rejected'].includes(status))throw Error('REVIEW_PENDING');
 if(effect==='holiday'&&r.type==='holiday'&&status!=='accepted')throw Error('HOLIDAY_REJECTED');
 if(effect==='holiday'&&r.type!=='holiday'&&status==='accepted')throw Error('MIXED_HOLIDAY');
 const schedule=r.type==='schedule'&&effect==='schedule',raise=r.type==='salary'&&effect==='annual_raise',get=id=>document.getElementById('lm-dec-'+id)?.value.trim()||'';
 const code=schedule?get('hours-scope'):raise?'ALL':r.code.value.trim(),date=schedule?get('hours-from'):raise?get('raise-date'):r.date.value,detail=schedule?get('hours-reason'):r.detail.value.trim(),amount=schedule?'':raise?get('raise-rate'):r.amount.value.trim();
 if(status==='accepted'&&r.type!=='holiday'&&(!date||(!code&&!['holiday_change','schedule','salary'].includes(r.type))))throw Error('REVIEW_FIELDS');
 if(status==='accepted'&&['promotion','transfer','schedule','holiday_change'].includes(r.type)&&!detail)throw Error('REVIEW_FIELDS');
 if(status==='accepted'&&['bonus','penalty'].includes(r.type)&&!amount)throw Error('REVIEW_FIELDS');
 return {id:'effect-'+(i+1),type:r.type,source:r.source,scope:code,effectiveDate:date,detail,amount,note:r.note.value.trim(),reviewStatus:status,executionStatus:status==='rejected'?'REJECTED':r.type==='holiday'&&effect==='holiday'?'ATTENDANCE_RULE_REGISTERED':'REVIEW_ONLY'};
 });
}
let lmDecisionSaving=false;
async function lmDecisionSave(){
 if(lmDecisionSaving)return;
 lmDecisionSaving=true;
 const button=document.querySelector('#hr-administrative-decisions-view button[onclick="lmDecisionSave()"]');
 if(button)button.disabled=true;
 try{await lmDecisionSaveInternal();}
 catch(e){console.error('Decision registration',e);await lmDialog(hrText('تعذر تسجيل القرار: ','Decision registration failed: ')+(e.code||e.message||String(e)));}
 finally{lmDecisionSaving=false;if(button&&!button.dataset.registered)button.disabled=false;}
}
async function lmDecisionSaveInternal(){
 if(!portalIsAdmin())throw Error(hrText('جلسة المسؤول غير متاحة','Administrator session unavailable'));
 const t=hrText,out=document.getElementById('lm-dec-status'),d={};
 for(const key of ['number','year','issued','type','title','original','from','to','recitals','body','authority'])d[key]=document.getElementById('lm-dec-'+key).value.trim();
 d.documentType=d.type==='instruction'?'instruction':'decision';
 const effect=document.getElementById('lm-dec-effect').value,analysis=lmDecisionAnalyzeText(d.title,d.body);
 d.executionEffect=d.documentType==='instruction'?'none':effect;
 d.analysis=analysis;
 try{
  const candidates=d.documentType==='instruction'?[]:lmDecisionCandidateEffects(d.body);
  if(candidates.length&&(lmDecisionReviewSource!==lmDecisionReviewFingerprint()||lmDecisionReviewRows.length!==candidates.length))throw Error('REVIEW_PENDING');
  d.reviewedEffects=lmDecisionCollectReviews(lmDecisionReviewRows,d.documentType,effect);
  if(effect==='holiday'&&d.reviewedEffects.some(r=>r.type==='holiday'&&r.reviewStatus==='accepted'&&r.scope&&r.scope!=='ALL'))throw Error('HOLIDAY_SCOPE');
  if(effect==='holiday'&&d.reviewedEffects.some(r=>r.type==='holiday_change'))throw Error('HOLIDAY_CHANGE');
  if(effect==='none'&&d.reviewedEffects.some(r=>r.reviewStatus==='accepted'))throw Error('REVIEW_MODE');
  d.reviewVersion=2;
 }catch(e){const messages={REVIEW_PENDING:t('حلل النص وراجع جميع الآثار أولاً','Analyze text and review every effect first'),HOLIDAY_REJECTED:t('لا يمكن تنفيذ إجازة مرفوضة','Rejected holiday cannot be applied'),MIXED_HOLIDAY:t('القرار المركب يحتاج مراجعة منفصلة قبل تفعيل الإجازة','Mixed decision requires separate review before activating holiday'),REVIEW_FIELDS:t('استكمل تاريخ السريان والتفاصيل المطلوبة في نموذج الأثر المختار','Complete effective date and required details in the selected effect form'),HOLIDAY_SCOPE:t('الإجازة الحالية عامة فقط؛ راجع النطاق','Current holiday rule is company-wide only'),HOLIDAY_CHANGE:t('ترحيل الإجازة غير مفعل؛ اختر المراجعة فقط','Holiday changes are not enabled; select review only'),REVIEW_MODE:t('اختر المراجعة فقط أو الإجازة المؤكدة للآثار المقبولة','Select review only or confirmed holiday for accepted effects')};out.textContent=messages[e.message]||e.message;await lmDialog(out.textContent);return;}
 d.type=d.executionEffect==='holiday'?'holiday':'general';
 if(d.documentType==='decision'&&analysis.effects.length&&effect==='none'&&!await lmDialog(t('تم اكتشاف أثر محتمل. هل تؤكد التسجيل دون تنفيذ؟','Possible effect detected. Confirm registration without execution?'),true))return;
 if(d.type==='holiday'&&!await lmDialog(t('تأكيد إجازة رسمية لجميع العاملين من ','Confirm company-wide official holiday from ')+d.from+' → '+d.to,true))return;
 d.recall=document.getElementById('lm-dec-recall').checked;d.requiresAcknowledgement=true;
 if(!d.issued||!d.title||!d.body||!d.authority){out.textContent=t('استكمل البيانات الأساسية ومواد القرار','Complete required fields');return;}
 if(d.type==='holiday'&&(!d.from||!d.to||d.from>d.to)){out.textContent=t('راجع فترة الإجازة','Check holiday dates');return;}
 if(d.type!=='holiday'){d.original=d.from=d.to='';d.recall=false;}
 d.year=essCairoDay(Date.now()).slice(0,4); d.testMode=d.year==='2026';
 if(!await lmDialog(t('تأكيد تسجيل القرار رسميًا وإرساله إلى الموظف التجريبي 2؟','Register officially and send to pilot employee 2?'),true))return;
 const btn=out.parentElement.querySelector('button[onclick="lmDecisionSave()"]');if(btn)btn.disabled=true;
 try{
 const uid=portalAuth.currentUser.uid;
 const snap=await db.ref('administrative_decisions').once('value');
 if(d.documentType==='decision'&&effect==='annual_raise'){
 const date=document.getElementById('lm-dec-raise-date').value,raw=document.getElementById('lm-dec-raise-rate').value,rate=Number(raw),year=Number(date.slice(0,4));
 if(!date||!raw.trim()||!Number.isFinite(rate)||rate<=0||rate>100||year<2020||year>2100)throw Error(t('راجع تاريخ ونسبة العلاوة','Check raise date and rate'));
 if(d.reviewedEffects.some(x=>x.reviewStatus==='accepted'&&x.type!=='salary')||d.reviewedEffects.some(x=>x.type==='salary'&&x.reviewStatus==='rejected'))throw Error(t('راجع الآثار أو سجلها بقرار مستقل','Review effects or register separately'));
 if(Object.values(snap.val()||{}).some(v=>v.status==='REGISTERED'&&v.annualRaise?.year===year))throw Error(t('توجد علاوة دورية مسجلة لهذه السنة','Annual raise already registered for this year'));
 if(!await lmDialog(t('تأكيد ربط العلاوة بمحرك المعاينة دون تعديل الأجور: ','Link raise to preview without changing wages: ')+date+' | '+rate+'%',true))return;
 d.annualRaise={year,rate,effectiveDate:date,mode:'PREVIEW_ONLY'};
 for(const x of d.reviewedEffects)if(x.type==='salary'&&x.reviewStatus==='accepted')x.executionStatus='RAISE_PREVIEW_LINKED';
 }
 if(d.documentType==='decision'&&effect==='schedule'){
 const get=k=>document.getElementById('lm-dec-hours-'+k).value.trim(),from=get('from'),to=get('to'),start=get('start'),end=get('end'),reason=get('reason'),scope=get('scope'),shift=get('shift');
 if(!from||!to)throw Error(t('حدد بداية ونهاية التطبيق','Select start and end dates'));
 if(from>to)throw Error(t('آخر يوم للتطبيق يسبق البداية','End date precedes start date'));
 if(!start)throw Error(t('حدد ساعة الحضور المؤقت','Select temporary arrival time'));
 if(!end)throw Error(t('حدد ساعة الانصراف المؤقت','Select temporary departure time'));
 if(start===end)throw Error(t('لا يمكن تطابق الحضور والانصراف','Arrival and departure cannot match'));
 if(!reason||!scope)throw Error(t('حدد سبب التعديل ونطاقه','Select reason and scope'));
 if(d.reviewedEffects.some(x=>x.reviewStatus==='accepted'&&x.type!=='schedule'))throw Error(t('سجل الآثار الأخرى بقرار مستقل','Register other effects separately'));
 const departments=[...document.querySelectorAll('#lm-dec-hours-depts input:checked')].map(el=>el.value);
 if(scope==='DEPARTMENTS'&&!departments.length)throw Error(t('اختر إدارة واحدة على الأقل','Select at least one department'));
 if(d.reviewedEffects.some(x=>x.type==='schedule'&&x.reviewStatus==='rejected'))throw Error(t('راجع قبول أثر تعديل المواعيد','Review acceptance of schedule effect'));
 const codes=allEmployees.filter(e=>scope==='ALL'||departments.includes(lmV5ShiftDept(e))).map(e=>String(getEmployeeCode(e))).filter(Boolean);
 if(!codes.length)throw Error(t('لا يوجد موظفون مطابقون','No matching employees'));
 if(lmTemporaryHoursRules(snap.val()||{},essCairoDay(Date.now())).some(x=>{return x.from<=to&&x.to>=from&&(x.shift==='ALL'||shift==='ALL'||x.shift===shift)&&lmTemporaryHoursOverlap(x,{scope,departments,codes});}))throw Error(t('توجد فترة متعارضة','Overlapping temporary hours'));
 if(!await lmDialog(t('تأكيد المواعيد المؤقتة لعدد ','Confirm temporary hours for ')+codes.length+' | '+from+' → '+to+' | '+start+'–'+end+' | '+t('العودة: ','Resume: ')+lmV5ShiftAdd(to,1),true))return;
 d.temporaryHours={approved:true,from,to,start,end,reason,scope,departments:scope==='DEPARTMENTS'?departments:[],shift,codes:[...new Set(codes)]};
 for(const x of d.reviewedEffects)if(x.type==='schedule'&&x.reviewStatus==='accepted')x.executionStatus='ATTENDANCE_RULE_REGISTERED';
 }
 const action=document.getElementById('lm-dec-correction-action')?.value||'none';
 if(d.documentType==='decision'&&action!=='none'){
  const rows=(d.reviewedEffects||[]).filter(r=>r.type==='holiday_change'&&r.reviewStatus==='accepted');
  const originalId=document.getElementById('lm-dec-correction-original')?.value.trim()||'',from=document.getElementById('lm-dec-correction-from')?.value||'',to=document.getElementById('lm-dec-correction-to')?.value||'';
  const records=snap.val()||{},original=records[originalId],today=essCairoDay(Date.now());
  if(effect!=='review')throw Error(t('اختر أثر آخر — مراجعة دون تنفيذ','Select other effect — review only'));
  if(rows.length!==1)throw Error(t('يجب قبول أثر ترحيل أو إلغاء واحد فقط. العدد المقبول: ','Accept exactly one holiday correction effect. Accepted count: ')+rows.length);
  if(!/^\d{4}-\d+$/.test(originalId))throw Error(t('رقم سجل القرار الأصلي يجب أن يكون مثل 2026-1','Original record ID must look like 2026-1'));
  if(!original)throw Error(t('القرار الأصلي غير موجود في السجل: ','Original decision not found: ')+originalId);
  if(original.type!=='holiday'||original.status!=='REGISTERED')throw Error(t('القرار الأصلي ليس إجازة رسمية مسجلة: ','Original is not a registered holiday: ')+originalId);
  if(!rows[0].effectiveDate)throw Error(t('حدد تاريخ السريان داخل بطاقة الأثر المقبول','Set effective date inside the accepted effect card'));
  if(rows[0].effectiveDate>today)throw Error(t('تاريخ السريان مستقبلي: ','Effective date is in the future: ')+rows[0].effectiveDate+' > '+today);
  if(Object.values(records).some(x=>x?.status==='REGISTERED'&&x.holidayCorrection?.approved===true&&x.holidayCorrection.originalId===originalId))throw Error(t('يوجد بالفعل تصحيح مسجل لهذا القرار: ','A correction already exists for: ')+originalId);
  if(!['cancel','replace'].includes(action)||(action==='replace'&&(!from||!to||from>to)))throw Error(t('راجع الفترة البديلة','Check replacement period'));
  if(!await lmDialog(t('تأكيد تصحيح الإجازة الأصلية ','Confirm original holiday correction ')+originalId+' | '+original.from+' → '+original.to+' | '+(action==='cancel'?t('إلغاء','Cancel'):from+' → '+to),true))return;
  d.holidayCorrection={approved:true,originalId,action,from:action==='replace'?from:'',to:action==='replace'?to:'',effectiveDate:rows[0].effectiveDate,beforeFrom:original.from,beforeTo:original.to};
  rows[0].executionStatus='ATTENDANCE_CORRECTION_REGISTERED';
 }
 let n=0;snap.forEach(c=>{const v=c.val();if(v.year===d.year)n=Math.max(n,Number(v.number)||0);});
 let saved;
 for(let attempt=0;attempt<20;attempt++){
 d.number=String(++n);const key=d.year+'-'+d.number;
 const stamp=firebase.database.ServerValue.TIMESTAMP;
 const record={...d,workstationIP:await lmAuditWorkstation(),status:'REGISTERED',revision:1,createdBy:uid,createdAt:stamp,updatedBy:uid,updatedAt:stamp};
 const res=await db.ref('administrative_decisions/'+key).transaction(old=>old===null?{...record,history:{1:record}}:undefined,undefined,false);
 if(res.committed){saved={key,data:res.snapshot.val()};break;}
 }
 if(!saved)throw Error('NUMBER_CONFLICT');
 lmDecisionDrafts.set(saved.key,saved.data);lmDecisionList();
 lmAttReadCache=null;
 try{await lmAttAfterShiftSave();}catch(e){console.warn('Attendance refresh after decision',e);}
 document.getElementById('lm-dec-number').value=saved.data.number;
 if(btn)btn.dataset.registered='1';
 out.textContent=t('تم تسجيل القرار؛ جاري إرسال الإشعار','Registered; sending notification');
 try{await lmDecisionAudit('DECISION_REGISTER',saved.key,saved.data,saved.data.workstationIP);await lmDecisionDeliver(saved.key,saved.data);out.textContent=t('تم التسجيل وإرسال الإشعار','Registered and notification sent');}catch(e){out.textContent=t('تم التسجيل؛ تعذر الإرسال. استخدم إعادة الإرسال من السجل: ','Registered; delivery failed. Retry from register: ')+(e.code||e.message);}
 }catch(e){out.textContent=t('تعذر التسجيل: ','Registration failed: ')+(e.code||e.message);console.error('Decision registration',e);await lmDialog(out.textContent);}
 finally{if(btn&&!btn.dataset.registered)btn.disabled=false;}
}
async function lmDecisionDeliver(key,d){
 if(!portalIsAdmin()||d.status!=='REGISTERED')throw Error('UNAUTHORIZED');
 const ref=db.ref('notifications/2/decision-'+key);
 const ip=await lmAuditWorkstation();
 const result=await ref.transaction(old=>old===null?{title:(d.documentType==='instruction'?'تعليمات إدارية ':'قرار إداري ')+d.number+'/'+d.year+' — '+d.title,body:[d.recitals,d.body,d.type==='holiday'?d.from+' — '+d.to:''].filter(Boolean).join('\n'),requiresAcknowledgement:true,createdAt:firebase.database.ServerValue.TIMESTAMP,senderUid:portalAuth.currentUser.uid,portalSenderUid:portalAuth.currentUser.uid,batchId:'decision-'+key,decisionId:key,testMode:d.testMode===true,workstationIP:ip}:undefined,undefined,false);
 await lmDecisionAudit(result.committed?'DECISION_SEND':'DECISION_DELIVERY_CHECK',key,d,ip,'2');
}
function lmDecisionCanRemove(key,d){return essCairoDay(Date.now())<'2027-01-01' && d?.year==='2026' && (d.testMode===true || ['2026-1','2026-2'].includes(key));}
async function lmDecisionRemoveDraft(key){
 if(!portalIsAdmin()||!lmDecisionCanRemove(key,lmDecisionDrafts.get(key)))return;
 if(!await lmDialog(hrText('حذف القرار التجريبي وإشعاره وإقراره نهائيًا؟','Permanently delete test decision and its notification and acknowledgement?'),true))return;
 try{
 const records=(await db.ref('administrative_decisions').once('value')).val()||{};
 const selected=records[key],originalKey=selected?.personnelCorrection?.originalId||selected?.temporaryHoursCorrection?.originalId||selected?.holidayCorrection?.originalId||key,d=records[originalKey];
 if(!lmDecisionCanRemove(key,selected)||!lmDecisionCanRemove(originalKey,d))throw Error('NOT_TEST');
 const linked=Object.entries(records).filter(([id,v])=>v.personnelCorrection?.originalId===originalKey||v.temporaryHoursCorrection?.originalId===originalKey||v.holidayCorrection?.originalId===originalKey);
 const ids=[originalKey,...linked.map(([id])=>id)],updates={},markers=[];
 if(linked.some(([id,v])=>!lmDecisionCanRemove(id,v)))throw Error('NOT_TEST');
 for(const e of Object.values(d.reviewedEffects||{})){
 if(!['promotion','transfer'].includes(e.type)||!/^\d+$/.test(e.scope))continue;
 const path=PORTAL_EMPLOYEE_COLLECTION+'/'+e.scope,emp=(await db.ref(path).once('value')).val(),marker=originalKey+'_'+e.id,applied=emp?.hr_decision_executions?.[marker];
 if(!emp)throw Error('EMPLOYEE_MISSING');
 const related=linked.filter(([id,v])=>v.personnelCorrection?.effectId===e.id);
 if(!applied){if(related.length)throw Error(hrText('يوجد تصحيح غير مكتمل','Incomplete correction'));continue;}
 const c=applied.correction;
 if(!c||c.mode!=='cancel'||related.length!==1||related[0][0]!==c.decisionId||Object.keys(applied.before||{}).some(k=>emp[k]!==applied.before[k]))throw Error(hrText('يلزم إلغاء الأثر واستعادة القيم الأصلية قبل التنظيف','Cancel effect and restore original values before cleanup'));
 markers.push(path+'/hr_decision_executions/'+marker);
 }
 if(linked.some(([id,v])=>v.personnelCorrection&&!Object.values(d.reviewedEffects||{}).some(e=>e.id===v.personnelCorrection.effectId)))throw Error('ORPHAN_CORRECTION');
 if(ids.length>1&&!await lmDialog(hrText('سيتم حذف القرار الأصلي والتصحيحات التجريبية المرتبطة معًا بعد التحقق من استعادة البيانات: ','Delete original and linked test corrections together after verifying restoration: ')+ids.join(' / '),true))return;
 for(const path of markers)updates[path]=null;
 const ip=await lmAuditWorkstation();
 for(const id of ids){
 const rec=records[id],notification='notifications/2/decision-'+id,msg=(await db.ref(notification).once('value')).val();
 if(msg&&msg.decisionId!==id)throw Error('NOTIFICATION_MISMATCH');
 updates['administrative_decisions/'+id]=null;if(msg)updates[notification]=null;
 updates['decision_cleanup_audit/'+db.ref('decision_cleanup_audit').push().key]={decisionId:id,actorUid:portalAuth.currentUser.uid,createdAt:firebase.database.ServerValue.TIMESTAMP,action:'DELETE_TEST',number:rec.number,year:rec.year};
 updates['shift_audit/'+db.ref('shift_audit').push().key]={action:'DECISION_DELETE_TEST',key:id,code:'',date:rec.issued||'',reason:rec.number+'/'+rec.year+' — '+rec.title,actorUid:portalAuth.currentUser.uid,actorCode:'778',actorRole:'ADMIN',at:firebase.database.ServerValue.TIMESTAMP,workstationIP:ip,decisionId:id};
 }
 await db.ref().update(updates);await lmDecisionLoad();
 const saveButton=document.querySelector('#hr-administrative-decisions-view button[onclick="lmDecisionSave()"]');if(saveButton?.dataset.registered==='1'){lmDecisionEditing=null;lmDecisionPage();}
 lmAttReadCache=null;
 try{await lmAttAfterShiftSave();}catch(e){console.warn('Attendance refresh after decision deletion',e);}
 }catch(e){await lmDialog(hrText('تعذر حذف القرار التجريبي: ','Test deletion failed: ')+(e.code||e.message));}
}

function lmDecisionPersonnelPlan(emp,type,ar,en){
 if(!emp||!ar.trim()||!en.trim())throw Error('MISSING_FIELDS');
 const aliases=type==='promotion'?[['الوظيفة'],['job title']]:type==='transfer'?[['الإدارة','department_ar'],['department','department_en']]:null;
 if(!aliases)throw Error('UNSUPPORTED');
 const norm=k=>k.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
 const keys=aliases.map(a=>Object.keys(emp).filter(k=>a.includes(norm(k))));
 if(keys.some(k=>!k.length))throw Error('BILINGUAL_FIELDS_MISSING');
 const before={},after={};keys.forEach((ks,i)=>ks.forEach(k=>{before[k]=emp[k];after[k]=i?en.trim():ar.trim();}));return {before,after};
}
async function lmDecisionApplyPersonnel(key,effectId,ar,en){
 const t=hrText;
 if(!portalIsAdmin())return;
 try{
 const d=(await db.ref('administrative_decisions/'+key).once('value')).val();
 const e=Object.values(d?.reviewedEffects||{}).find(x=>x.id===effectId);
 if(d?.status!=='REGISTERED'||d.documentType!=='decision'||e?.reviewStatus!=='accepted'||!['promotion','transfer'].includes(e.type)||!/^\d+$/.test(e.scope)||!e.effectiveDate||e.effectiveDate>essCairoDay(Date.now()))throw Error(t('الأثر غير مستحق التنفيذ أو غير معتمد','Effect not due or not approved'));
 const ref=db.ref(PORTAL_EMPLOYEE_COLLECTION+'/'+e.scope),emp=(await ref.once('value')).val(),marker=key+'_'+effectId;
 if(!emp||String(getEmployeeCode(emp))!==e.scope)throw Error(t('تعذر مطابقة الموظف','Employee mismatch'));
 if(emp.hr_decision_executions?.[marker]){const saved=emp.hr_decision_executions[marker];await lmDialog(t('تم تنفيذ الأثر سابقًا. القيم الحالية: ','Effect already executed. Current values: ')+Object.keys(saved.after||{}).map(k=>k+': '+emp[k]).join(' | '));return;}
 const p=lmDecisionPersonnelPlan(emp,e.type,ar,en);
 if(!await lmDialog(t('تأكيد التنفيذ للموظف ','Confirm execution for employee ')+e.scope+' | '+JSON.stringify(p.before)+' → '+JSON.stringify(p.after),true))return;
 const uid=portalAuth.currentUser.uid,ip=await lmAuditWorkstation();
 const result=await ref.transaction(current=>{
 if(current===null)return null; // Firebase transaction may initially see an empty local cache; allow server retry.
 if(current.hr_decision_executions?.[marker]||Object.keys(p.before).some(k=>current[k]!==p.before[k]))return;
 return {...current,...p.after,hr_decision_executions:{...(current.hr_decision_executions||{}),[marker]:{decisionId:key,effectId,type:e.type,effectiveDate:e.effectiveDate,before:p.before,after:p.after,actorUid:uid,workstationIP:ip||'',at:firebase.database.ServerValue.TIMESTAMP}}};
 },undefined,false);
 if(!result.committed){
 const live=(await ref.once('value')).val();
 if(!live)throw Error(t('سجل الموظف غير موجود','Employee record missing'));
 if(live.hr_decision_executions?.[marker])throw Error(t('سبق تنفيذ الأثر؛ القيم الحالية: ','Already executed; current values: ')+Object.keys(p.after).map(k=>k+': '+live[k]).join(' | '));
 const changed=Object.keys(p.before).filter(k=>live[k]!==p.before[k]);
 throw Error(changed.length?t('تغيرت الحقول أثناء التنفيذ: ','Fields changed during execution: ')+changed.join(' | '):t('توقفت المعاملة رغم تطابق البيانات؛ راجع اتصال Firebase','Transaction aborted despite matching fields; check Firebase connection'));
 }
 const verified=(await ref.once('value')).val();
 if(!verified?.hr_decision_executions?.[marker]||Object.keys(p.after).some(k=>verified[k]!==p.after[k]))throw Error(t('لم تتطابق القراءة بعد الحفظ؛ راجع السجل قبل إعادة التنفيذ','Read-back mismatch; review record before retry'));
 const fresh=portalSafeRecord(verified,e.scope,PORTAL_EMPLOYEE_COLLECTION+'/'+e.scope);
 await loadEmployeesFromFirebase();
 allEmployees=allEmployees.map(x=>String(getEmployeeCode(x))===e.scope?fresh:x);
 filterEmployees();updateDashboardStats();
 if(String(activeEmployeeCode)===e.scope&&!fahdHasUnsavedChanges())fahdRender(fresh);
 await lmDecisionLoad();await lmDialog(t('تم التحقق من الحفظ في Firebase للموظف ','Firebase save verified for employee ')+e.scope+' | '+Object.values(p.after).join(' / '));
 }catch(err){await lmDialog(t('تعذر تنفيذ الأثر: ','Effect execution failed: ')+(err.code||err.message));}
}


async function lmDecisionCorrectPersonnel(key,effectId,reason,mode,ar,en){
 const t=hrText;
 if(!portalIsAdmin()||!reason.trim())return lmDialog(t('سبب التصحيح إجباري','Correction reason required'));
 let stage='READ_DECISIONS';
 try{
 const records=(await db.ref('administrative_decisions').once('value')).val()||{},d=records[key],e=Object.values(d?.reviewedEffects||{}).find(x=>x.id===effectId);
 if(d?.status!=='REGISTERED'||e?.reviewStatus!=='accepted'||!['promotion','transfer'].includes(e.type)||!/^\d+$/.test(e.scope))throw Error('INVALID_EFFECT');
 stage='READ_EMPLOYEE';
 const ref=db.ref(PORTAL_EMPLOYEE_COLLECTION+'/'+e.scope),emp=(await ref.once('value')).val(),marker=key+'_'+effectId;
 if(!emp||String(getEmployeeCode(emp))!==e.scope)throw Error('EMPLOYEE_MISMATCH');
 const applied=emp.hr_decision_executions?.[marker];
 if(applied?.correction)throw Error(t('سبق تصحيح الأثر','Already corrected'));
 if(!applied&&mode!=='cancel')throw Error(t('الأثر غير منفذ؛ اختر الإلغاء','Pending effect: select cancel'));
 const before=applied?.after||{},after=applied?(mode==='cancel'?applied.before:lmDecisionPersonnelPlan(emp,e.type,ar,en).after):{};
 if(Object.keys(before).some(k=>emp[k]!==before[k]))throw Error(t('تغيرت البيانات بعد القرار؛ يلزم مراجعة يدوية','Fields changed since execution; manual review required'));
 if(!await lmDialog(t('تأكيد التصحيح للموظف ','Confirm correction for employee ')+e.scope+' | '+JSON.stringify(before)+' → '+JSON.stringify(after)+' | '+reason,true))return;
 const year=essCairoDay(Date.now()).slice(0,4),uid=portalAuth.currentUser.uid,ip=await lmAuditWorkstation(),stamp=firebase.database.ServerValue.TIMESTAMP;
 let correctionId='',record;
 // Reuse an existing pending correction on retry rather than allocate another.
 const existing=Object.entries(records).find(([k,v])=>v.personnelCorrection?.originalId===key&&v.personnelCorrection?.effectId===effectId);
 if(existing){[correctionId,record]=existing;if(record.personnelCorrection.mode!==mode||record.personnelCorrection.reason!==reason||JSON.stringify(record.personnelCorrection.after)!==JSON.stringify(after))throw Error(t('يوجد تصحيح مسجل؛ أعد المحاولة بنفس البيانات','Existing correction; retry with identical values'));}
 else{
 let n=Math.max(0,...Object.values(records).filter(v=>v.year===year).map(v=>Number(v.number)||0));
 for(let i=0;i<20;i++){
 const number=String(++n),id=year+'-'+number;
 const rec={number,year,issued:essCairoDay(Date.now()),title:t('تصحيح القرار ','Correction of decision ')+key,body:reason,authority:d.authority||'',documentType:'decision',type:'general',status:'REGISTERED',testMode:year==='2026',requiresAcknowledgement:true,createdBy:uid,createdAt:stamp,workstationIP:ip||'',personnelCorrection:{originalId:key,effectId,scope:e.scope,mode,reason,before,after}};
 stage='REGISTER_CORRECTION';
 const full={...rec,original:'',from:'',to:'',recitals:'',recall:false,executionEffect:'none',reviewVersion:2,revision:1,updatedBy:uid,updatedAt:stamp};
 const res=await db.ref('administrative_decisions/'+id).transaction(old=>old===null?{...full,history:{1:full}}:undefined,undefined,false);
 if(res.committed){correctionId=id;record=res.snapshot.val();break;}
 }
 }
 if(!correctionId)throw Error('NUMBER_CONFLICT');
 stage='RESTORE_EMPLOYEE';
 const res=await ref.transaction(current=>{
 if(current===null)return null;
 const old=current.hr_decision_executions?.[marker];
 if(old?.correction||Boolean(old)!==Boolean(applied)||Object.keys(before).some(k=>current[k]!==before[k]))return;
 return {...current,...after,hr_decision_executions:{...(current.hr_decision_executions||{}),[marker]:{...(old||{decisionId:key,effectId,type:e.type,executionStatus:'CANCELLED_BEFORE_EXECUTION'}),correction:{decisionId:correctionId,mode,reason,before,after,actorUid:uid,at:stamp,workstationIP:ip||''}}}};
 },undefined,false);
 if(!res.committed||res.snapshot.val()?.hr_decision_executions?.[marker]?.correction?.decisionId!==correctionId)throw Error(t('تم تسجيل التصحيح لكن لم ينفذ؛ راجع البيانات وأعد المحاولة','Correction registered but not applied; review and retry'));
 stage='REFRESH';
 await loadEmployeesFromFirebase();await lmDecisionLoad();
 try{await lmDecisionAudit('DECISION_PERSONNEL_CORRECTION',correctionId,record,ip,e.scope);}catch(err){console.warn('Correction audit mirror',err);}
 try{await lmDecisionDeliver(correctionId,record);}catch(err){await lmDialog(t('تم تنفيذ التصحيح؛ تعذر إرسال الإشعار. استخدم إعادة الإرسال من السجل: ','Correction applied; notification failed. Retry delivery from register: ')+correctionId+' | '+(err.code||err.message));return;}
 await lmDialog(t('تم تنفيذ التصحيح رقم ','Correction applied: ')+correctionId);
 }catch(err){await lmDialog(t('تعذر التصحيح: ','Correction failed: ')+' ['+stage+'] '+(err.code||err.message));}
}

function lmDecisionWindow(title){
 const dlg=document.createElement('dialog');dlg.dir=currentLang==='ar'?'rtl':'ltr';dlg.className='glass-card rounded-xl p-4';Object.assign(dlg.style,{width:'min(900px,94vw)',maxHeight:'85vh',overflow:'auto',color:'inherit',background:'var(--panel-bg,#101b30)'});
 const head=document.createElement('div');head.className='flex justify-between items-center mb-4';const h=document.createElement('strong');h.textContent=title;const close=document.createElement('button');close.type='button';close.textContent='×';close.className='portal-ghost-btn';close.onclick=()=>dlg.close();head.append(h,close);dlg.append(head);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});return dlg;
}
function lmDecisionDocument(d){
 const w=window.open('','_blank');if(!w){lmDialog(hrText('اسمح بالنوافذ المنبثقة','Allow popups'));return;}
 const doc=w.document;doc.documentElement.lang='ar';doc.title=(d.documentType==='instruction'?'تعليمات إدارية':'قرار إداري')+' '+d.number+'-'+d.year;
 const style=doc.createElement('style');style.textContent='@page{size:A4;margin:30mm 18mm 18mm}*{box-sizing:border-box}body{font:16px Arial,sans-serif;color:#222;background:#e5e7eb;margin:0}main{background:#fff;width:210mm;min-height:297mm;margin:18px auto;padding:30mm 18mm 18mm;direction:rtl;line-height:1.9;box-shadow:0 3px 16px #0002}.company{text-align:center;color:#173d65;font-size:22px;font-weight:bold;border-bottom:2px solid #173d65;padding-bottom:12px;margin:0 0 26px}h1,h2{text-align:center;color:#111}h1{font-size:24px;margin:0 0 16px}h2{font-size:20px;margin:22px 0 18px}.authority{text-align:center;font-weight:bold;margin:0 0 24px}.recital,.article{white-space:pre-wrap;overflow-wrap:anywhere;margin:12px 0}.decision-footer{display:flex;justify-content:space-between;align-items:flex-start;gap:12mm;margin-top:12mm;break-inside:avoid}.issued{margin:0;font-size:15px}.signature{width:78mm;text-align:center;font-weight:bold;min-height:28mm;padding-bottom:18mm;overflow-wrap:anywhere}nav{text-align:center;padding:12px}button{padding:10px 20px;margin:4px;background:#173d65;color:white;border:0;border-radius:6px;cursor:pointer}@media screen and (max-width:820px){main{width:96%;min-height:0;padding:30mm 7vw 18mm}}@media print{nav{display:none}body{background:white}main{width:auto;min-height:0;margin:0;padding:0;box-shadow:none}.company{display:none}h1,h2,.authority{break-after:avoid}.issued{break-inside:avoid}}';doc.head.append(style);
 const nav=doc.createElement('nav'),print=doc.createElement('button');print.textContent='طباعة / حفظ PDF';print.onclick=()=>w.print();nav.append(print);doc.body.append(nav);const paper=doc.createElement('main');doc.body.append(paper);
 const add=(tag,value,cls)=>{const el=doc.createElement(tag);el.textContent=value||'';if(cls)el.className=cls;paper.append(el);return el;};
 add('h1',(d.documentType==='instruction'?'تعليمات إدارية':'قرار إداري')+' رقم ( '+d.number+' ) لسنة '+d.year);add('p',d.authority,'authority');
 for(const line of String(d.recitals||'').split(/\n+/).map(x=>x.trim()).filter(Boolean))add('p',/^[◄•▪-]/.test(line)?line:'◄ '+line,'recital');
 add('h2',d.documentType==='instruction'?'تعليمات':'قــــــــــــرر');for(const line of String(d.body||'').split(/\n+/).filter(x=>x.trim()))add('p',line,'article');const date=/^\d{4}-\d{2}-\d{2}$/.test(d.issued||'')?d.issued.split('-').reverse().join('/'):d.issued||'';const footer=doc.createElement('div');footer.className='decision-footer';const issued=doc.createElement('p');issued.className='issued';issued.textContent='تحريرًا في: '+date;const signature=doc.createElement('div');signature.className='signature';signature.textContent=d.authority||'رئيس مجلس الإدارة والعضو المنتدب';footer.append(issued,signature);paper.append(footer);
}
function lmDecisionList(){
 const host=document.getElementById('lm-dec-list');if(!host)return;
 host.replaceChildren();
 const filter=document.createElement('input');filter.className='hr-feature-input block w-full mb-3';filter.placeholder=hrText('بحث برقم القرار أو السنة أو الموضوع أو التاريخ','Search number, year, subject or date');host.append(filter);const wrap=document.createElement('div');wrap.style.overflowX='auto';const table=document.createElement('table');table.className='hr-feature-table w-full';table.style.cssText='width:100%;border-collapse:collapse;table-layout:auto';const head=table.createTHead().insertRow();for(const [ar,en] of [['الرقم','Number'],['الموضوع','Subject'],['المعاينة','Preview'],['الإجراءات','Actions']]){const th=document.createElement('th');th.scope='col';th.textContent=hrText(ar,en);th.style.cssText='padding:12px 10px;text-align:start;border-bottom:1px solid #64748b55;white-space:nowrap';head.append(th);}const listing=table.createTBody();wrap.append(table);host.append(wrap);
 for(const [key,d] of lmDecisionDrafts){
  const row=document.createElement('div');row.className='flex flex-wrap items-center gap-3 border-b border-slate-600 py-3';
  const label=document.createElement('span');label.textContent=d.number+'/'+d.year+' — '+(d.documentType==='instruction'?hrText('تعليمات إدارية','Instructions'):hrText('قرار إداري','Decision'))+' — '+d.title+(d.type==='holiday'?' | '+d.from+' → '+d.to:'');
  if(d.annualRaise){const x=d.annualRaise,p=document.createElement('p');p.textContent=hrText('العلاوة الدورية — معاينة فقط: ','Annual raise — preview only: ')+x.effectiveDate+' | '+x.rate+'%';label.append(p);const open=document.createElement('button');open.className='portal-action-btn';open.textContent=hrText('فتح محرك العلاوات','Open raise engine');open.onclick=()=>{lmRaiseDraft.year=x.year;lmRaiseDraft.rate=x.rate;showHRPage('payroll');lmPayRaisePage();};row.append(open);}
  if(d.temporaryHours){const p=document.createElement('p'),x=d.temporaryHours;const correction=[...lmDecisionDrafts].find(([id,v])=>v.temporaryHoursCorrection?.originalId===key);if(correction){const note=document.createElement('p');note.textContent=hrText('تم التصحيح بالقرار ','Corrected by ')+correction[0];label.append(note);}else if(x.to>=essCairoDay(Date.now())){const panel=document.createElement('div');panel.className='w-full border rounded p-3';const add=(type,placeholder,value='')=>{const el=document.createElement('input');el.type=type;el.placeholder=placeholder;el.value=value;el.className='hr-feature-input';panel.append(el);return el;};const reason=add('text',hrText('سبب التصحيح','Correction reason')),date=add('date','',essCairoDay(Date.now())),from=add('date','',x.from>date.value?x.from:date.value),to=add('date','',x.to),start=add('time','',x.start),end=add('time','',x.end);for(const [mode,ar,en] of [['cancel','إلغاء المواعيد من اليوم','Cancel hours from today'],['replace','تصحيح المواعيد','Correct hours']]){const btn=document.createElement('button');btn.className='portal-ghost-btn';btn.textContent=hrText(ar,en);btn.onclick=()=>lmDecisionCorrectHours(key,mode,reason.value,date.value,from.value,to.value,start.value,end.value);panel.append(btn);}lmPortalTimePicker(start);lmPortalTimePicker(end);row.append(panel);}p.textContent=x.reason+' | '+x.from+' → '+x.to+' | '+x.start+'–'+x.end+' | '+hrText('العودة: ','Resume: ')+lmV5ShiftAdd(x.to,1);label.append(p);}if(d.reviewedEffects){const details=document.createElement('details');details.className='w-full text-sm';const summary=document.createElement('summary');summary.textContent=hrText('الآثار المسجلة للمراجعة','Recorded reviewed effects');details.append(summary);for(const r of Object.values(d.reviewedEffects)){const line=document.createElement('div');line.textContent=[r.type,r.scope,r.effectiveDate,r.detail,r.amount,r.reviewStatus==='rejected'?hrText('مرفوض','Rejected'):['ATTENDANCE_RULE_REGISTERED','ATTENDANCE_CORRECTION_REGISTERED'].includes(r.executionStatus)?hrText('قاعدة حضور مسجلة','Attendance rule registered'):hrText('مراجعة فقط — غير منفذ','Review only — not executed'),r.note].filter(Boolean).join(' | ');details.append(line);}label.append(details);}
  for(const e of Object.values(d.reviewedEffects||{})){
   if(d.status!=='REGISTERED'||e.reviewStatus!=='accepted'||!['promotion','transfer'].includes(e.type))continue;
   const panel=document.createElement('div');panel.className='w-full border border-sky-500/30 rounded p-3';
   const emp=allEmployees.find(x=>String(getEmployeeCode(x))===e.scope),done=emp?.hr_decision_executions?.[key+'_'+e.id];
   const title=document.createElement('p');title.textContent=e.type+' | '+e.scope+' | '+e.effectiveDate+' | '+(done?hrText('تم التنفيذ','Executed'):hrText('تنفيذ يدوي بعد السريان','Manual execution after effective date'));panel.append(title);
   if(!done){const hint=document.createElement('p');hint.textContent=hrText('تسجيل القرار وحده لا يعدل الملف؛ أدخل القيمتين واضغط معاينة وتنفيذ.','Registration alone does not update the profile; enter both values and apply.');panel.append(hint);const ar=document.createElement('input'),en=document.createElement('input');for(const [el,ph] of [[ar,'القيمة العربية'],[en,'English value']]){el.className='hr-feature-input';el.placeholder=ph;panel.append(el);}ar.value=e.detail||'';const apply=document.createElement('button');apply.className='portal-action-btn';apply.textContent=hrText('معاينة وتنفيذ','Preview and apply');apply.disabled=!e.effectiveDate||e.effectiveDate>essCairoDay(Date.now());apply.onclick=()=>lmDecisionApplyPersonnel(key,e.id,ar.value,en.value);panel.append(apply);}if(!done?.correction){const reason=document.createElement('input');reason.className='hr-feature-input';reason.placeholder=hrText('سبب الإلغاء أو التصحيح','Cancellation or correction reason');panel.append(reason);const cancel=document.createElement('button');cancel.className='portal-ghost-btn';cancel.textContent=hrText('إلغاء الأثر','Cancel effect');cancel.onclick=()=>lmDecisionCorrectPersonnel(key,e.id,reason.value,'cancel','','');panel.append(cancel);if(done){const ar=document.createElement('input'),en=document.createElement('input');ar.placeholder='القيمة العربية المصححة';en.placeholder='Corrected English value';ar.className=en.className='hr-feature-input';panel.append(ar,en);const fix=document.createElement('button');fix.className='portal-ghost-btn';fix.textContent=hrText('تصحيح الأثر','Correct effect');fix.onclick=()=>lmDecisionCorrectPersonnel(key,e.id,reason.value,'replace',ar.value,en.value);panel.append(fix);}}else{const note=document.createElement('p');note.textContent=hrText('تم الإلغاء / التصحيح بالقرار ','Cancelled / corrected by ')+done.correction.decisionId;panel.append(note);}row.append(panel);
  }
  const btn=document.createElement('button');btn.className='portal-ghost-btn';btn.textContent=d.status==='DRAFT'?hrText('حذف المسودة','Delete draft'):hrText('إعادة إرسال / متابعة الإقرار','Retry delivery / check acknowledgement');btn.onclick=async()=>{if(d.status==='DRAFT')return lmDecisionRemoveDraft(key);try{await lmDecisionDeliver(key,d);const a=(await db.ref('notifications/2/decision-'+key+'/acknowledgement').once('value')).val();await lmDialog(a?.status==='ACKNOWLEDGED'?hrText('تم الإقرار بالاطلاع','Acknowledged'):hrText('لم يتم الإقرار بالاطلاع بعد','Not acknowledged yet'));}catch(e){await lmDialog(e.code||e.message);}};
  if(lmDecisionCanRemove(key,d)){label.append(document.createTextNode(' — '+hrText('تجريبي','TEST')));const del=document.createElement('button');del.className='portal-ghost-btn';del.textContent=hrText('حذف تجريبي','Delete test');del.onclick=()=>lmDecisionRemoveDraft(key);row.append(label);if(d.status!=='DRAFT')row.append(btn);row.append(del);}else{row.append(label);if(d.status!=='DRAFT')row.append(btn);}const compact=listing.insertRow();compact.dataset.search=[d.number,d.year,d.number+'/'+d.year,d.title,d.issued,d.documentType].join(' ').toLowerCase();const cell=()=>{const td=compact.insertCell();td.style.cssText='padding:10px;border-bottom:1px solid #64748b33;vertical-align:middle';return td;};const number=cell();number.textContent=d.number+'/'+d.year;number.style.whiteSpace='nowrap';const subject=cell();subject.textContent=d.title||'';subject.style.width='100%';const iconButton=(title,svg,fn)=>{const btn=document.createElement('button');btn.type='button';btn.className='portal-ghost-btn';btn.title=title;btn.setAttribute('aria-label',title);btn.style.cssText='display:inline-flex;align-items:center;justify-content:center;width:36px;height:34px;padding:6px';btn.innerHTML=svg;btn.onclick=fn;return btn;};const preview=iconButton(hrText('معاينة / PDF','Preview / PDF'),'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>',()=>lmDecisionDocument(d));const actions=iconButton(hrText('الإجراءات','Actions'),'<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',()=>{const dlg=lmDecisionWindow(d.number+'/'+d.year+' — '+(d.title||''));dlg.append(row);dlg.showModal();});cell().append(preview);cell().append(actions);
 }
 filter.oninput=()=>{const q=filter.value.trim().toLowerCase();for(const el of listing.children)el.hidden=!(el.dataset.search||'').includes(q);};
 if(!lmDecisionDrafts.size){const td=listing.insertRow().insertCell();td.colSpan=4;td.textContent=hrText('لا توجد قرارات','No decisions');td.style.padding='12px';}
}

async function lmDecisionLoad(){
 const host=document.getElementById('lm-dec-list');if(!host||!portalIsAdmin())return;
 try{
  const snap=await db.ref('administrative_decisions').once('value');
  if(!host.isConnected||!portalIsAdmin())return;
  lmDecisionDrafts.clear();
  snap.forEach(child=>{const d=child.val();if(['DRAFT','REGISTERED'].includes(d?.status))lmDecisionDrafts.set(child.key,d);});
  lmDecisionList();
 }catch(e){if(host.isConnected)host.textContent=hrText('تعذر تحميل القرارات: ','Cannot load decisions: ')+(e.code||e.message);}
}

/* Shared segmented loading presentation; no fabricated percentage. */
(function lmUnifiedLoading(){
 const labels=new Set(["تحميل آخر دفعة محفوظة...","Loading latest saved batch...","جاري تحميل الطلبات...","Loading requests...","جاري سحب السجلات...","Pulling records...","جاري التحميل","Loading","جاري تحميل البصمات...","Loading punches...","جاري قراءة سجلات Firebase","Reading Firebase records","جاري تحميل المأموريات...","Loading missions...","جاري تحميل السجلات","Loading audit records","جارٍ تحميل الطلبات","Loading requests","جاري تحميل الورديات...","Loading shifts...","جارٍ قراءة البصمات والورديات من Firebase...","Reading punches and shift plans from Firebase...","جارٍ قراءة مؤثرات الحضور","Loading attendance effects","جاري التحميل...","جارٍ التحميل...","Loading...","Loading…","جارٍ التحميل"]);
 const style=document.createElement('style');style.textContent='.lm-segment-load{display:inline-flex;align-items:center;gap:3px;width:min(180px,100%);height:10px;vertical-align:middle;direction:ltr}.lm-segment-load i{flex:1;height:6px;border-radius:2px;background:#94a3b855;animation:lmSegmentPulse 1.4s linear infinite;animation-delay:calc(var(--i)*100ms)}@keyframes lmSegmentPulse{0%,65%,100%{background:#94a3b855}20%,45%{background:#0ea5e9}}@media(prefers-reduced-motion:reduce){.lm-segment-load i{animation:none;background:#0ea5e9}}';document.head.append(style);
 function visit(el){if(!el||el.nodeType!==1||el.closest('script,style,textarea,input,select,option,button,[contenteditable],.lm-segment-load'))return;if(el.childElementCount===0&&labels.has(el.textContent.trim())){const label=el.textContent.trim();const bar=document.createElement('span');bar.className='lm-segment-load';bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',label);for(let i=0;i<12;i++){const seg=document.createElement('i');seg.style.setProperty('--i',i);seg.setAttribute('aria-hidden','true');bar.append(seg)}el.replaceChildren(bar);return;}for(const child of el.children)visit(child);}
 function start(){visit(document.body);new MutationObserver(records=>{for(const r of records){if(r.type==='characterData')visit(r.target.parentElement);else{if(r.target.nodeType===1&&r.target.childElementCount===0)visit(r.target);for(const n of r.addedNodes)if(n.nodeType===1)visit(n);}}}).observe(document.body,{childList:true,characterData:true,subtree:true});}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

// Read-only FIFO preview for the loaded attendance range; never posts payroll.
function lmAttExtensionHolidayParts(ext,date,holidays){
 const holiday=['A','B','C'].includes(ext.shift)&&lmIsHoliday(date,holidays);
 const hours=Math.round((ext.workedMs??(ext.last-ext.first))/36000)/100;
 return holiday?{holiday,ot:hours,dayOt:0,nightOt:0,restOt:hours}:{holiday,ot:ext.ot,dayOt:ext.dayOt,nightOt:ext.nightOt,restOt:ext.restOt||0};
}
function lmAttFifoPreview(code,from,to,groups,holidays=null){
 const records=[],plans=lmAttWorkspace.shiftPlans||{},exceptions=lmAttWorkspace.shiftExceptions||{};
 const source=lmAttWorkspace.rows.filter(x=>String(x.code)===code);
 const daily=new Map(lmAttWorkHourRows(source,holidays).map(x=>[x.date,x]));
 const extensions=lmAttExtensionPreview(source,plans,exceptions);
 for(let date=from;date<=to;date=lmV5ShiftAdd(date,1)){
  const key=lmV5ShiftKey(code,date),p=plans[key],ex=exceptions[key],d=daily.get(date);
  const shift=String(p?.shift||d?.shift||'A').toUpperCase(),id=code+':'+date;
  const weekly=['A','B'].includes(shift)&&[5,6].includes(new Date(date+'T12:00:00Z').getUTCDay());
  if(d?.reason==='MISSION_ATTENDANCE_REVIEW'){records.push({id,date,shift,status:'PENDING_REVIEW'});continue;}
  const ext=extensions.get(code+'|'+date);
  if(ext){
   const hours=Math.round((ext.workedMs??(ext.last-ext.first))/36000)/100;
   const original=ext.extension.date||date;
   const originalPlan=plans[lmV5ShiftKey(code,original)];
   const rest=['A','B'].includes(ext.shift)&&[5,6].includes(new Date(original+'T12:00:00Z').getUTCDay());
   if(ext.shift==='D'||shift==='D'||rest||p?.kind==='LEAVE'||p?.cancelled||ex){records.push({id,date,shift,status:'PENDING_REVIEW'});continue;}
   const parts=lmAttExtensionHolidayParts(ext,date,holidays);
   records.push({id,date,shift:ext.shift,status:'APPROVED',hours,extraHours:parts.ot,dayOt:parts.dayOt,nightOt:parts.nightOt,restOt:parts.restOt,pattern:ext.base?originalPlan?.pattern:'long'});continue;
  }
  if(p?.extension?.status==='APPROVED_REGISTRATION'||plans[lmV5ShiftKey(code,lmV5ShiftAdd(date,-1))]?.extension?.endDate===date){records.push({id,date,shift,status:'PENDING_REVIEW'});continue;}
  if(shift==='D'){records.push({id,date,shift,status:'PENDING_REVIEW'});continue;}
  if(lmIsHoliday(date,holidays)){
   if(d?.status==='HOLIDAY_OVERTIME'){records.push({id,date,shift,status:'APPROVED',hours:d.hours,extraHours:d.ot,dayOt:0,nightOt:0,restOt:d.restOt,pattern:d.pattern});}
   else records.push({id,date,shift,status:!d||d.status==='HOLIDAY'?'REST':'PENDING_REVIEW'});continue;
  }
  if(p?.kind==='LEAVE'){records.push({id,date,shift,status:'LEAVE'});continue;}
  if((ex?.kind==='CANCEL'||p?.cancelled)&&['B','C'].includes(shift)&&!weekly&&p?.kind!=='REST'){records.push({id,date,shift,status:'CANCEL_SHIFT'});continue;}
  if(d?.ot!=null&&d.hours!=null){records.push({id,date,shift,status:'APPROVED',hours:d.hours,extraHours:d.ot,dayOt:d.dayOt,nightOt:d.nightOt,restOt:d.restOt,pattern:d.pattern,restRecall:!!d.restRecall});continue;}
  if((weekly||p?.kind==='REST')&&!['RECALL','CANCEL_REST'].includes(ex?.kind)&&(!d||d.status==='REST'||d.reason==='PROTECTED_REST')){records.push({id,date,shift,status:'REST'});continue;}
  records.push({id,date,shift,status:'PENDING_REVIEW'});
 }
 return LactoShiftEngine.calculate({shift:'B',period:{start:from,endExclusive:lmV5ShiftAdd(to,1)},records});
}
/* Security settlement: independent, read-only preview. */
function lmSecuritySettlementPreview(days,gross){
 const x={days:0,reference:0,scheduled:0,completed:0,leave:0,cancelled:0,review:0,recall:0,actual:0};
 for(const d of days){
  x.days++;if(![5,6].includes(new Date(d.date+'T12:00:00Z').getUTCDay())&&!d.holiday)x.reference+=8;
  if(d.recall){if(d.status==='REST_RECALL_OVERTIME'&&d.hours!=null)x.recall+=d.hours;else x.review++;continue;}
  if(d.kind==='REST'&&!d.cancelled)continue;
  x.scheduled++;
  if(d.cancelled){x.cancelled++;continue;}
  if(d.kind==='LEAVE'){x.leave++;continue;}
  if(d.status==='CALCULATED_D'&&d.hours!=null){x.completed++;x.actual+=d.hours;}else x.review++;
 }
 x.credited=(x.completed+x.leave)*24;
 x.raw=x.credited-x.reference+x.recall;
 x.weighted=Math.max(0,x.raw)*2;
 x.amount=Math.round(x.weighted*Math.max(0,Number(gross)||0)/240*100)/100;
 return x;
}
function lmAttSettlementCards(code,from,to,groups){
 const plans=lmAttWorkspace.shiftPlans||{},exceptions=lmAttWorkspace.shiftExceptions||{};
 const source=lmAttWorkspace.rows.filter(r=>String(r.code)===code);
 const daily=new Map(lmAttWorkHourRows(source,lmAttHolidayRanges).map(r=>[r.date,r]));
 const security=[];let ordinary=false;
 for(let date=from;date<=to;date=lmV5ShiftAdd(date,1)){
  const key=lmV5ShiftKey(code,date),p=plans[key],ex=exceptions[key],d=daily.get(date);
  if(p?.shift!=='D'||p?.pattern!=='security'){ordinary=true;continue;}
  const kind=p.kind==='LEAVE'?'LEAVE':p.rotationAnchor?lmSecurityRotation(p.rotationAnchor,date).kind:p.kind;
  security.push({date,kind,holiday:lmIsHoliday(date,lmAttHolidayRanges),cancelled:!!p.cancelled||ex?.kind==='CANCEL',recall:['RECALL','CANCEL_REST'].includes(ex?.kind),status:d?.status,hours:d?.hours});
 }
 let html=ordinary?lmAttFifoCard(code,from,to,groups):'';
 if(!security.length)return html;
 const emp=(allEmployees||[]).find(e=>String(getEmployeeCode(e))===code);
 const gross=emp?lmPayNum(lmPayField(emp,['الراتب الشامل','المرتب الشامل','gross salary','gross_salary','total salary','الشامل','الاجر الشامل','الأجر الشامل','comprehensiveSalary','grossSalary'])):0;
 const x=lmSecuritySettlementPreview(security,gross),t=hrText;
 const fields=[[t('أيام فترة الأمن','Security period days'),x.days],[t('ورديات مجدولة','Scheduled shifts'),x.scheduled],[t('ورديات مكتملة','Completed shifts'),x.completed],[t('ساعات اعتبارية شاملة الإجازة','Credited hours including leave'),x.credited],[t('ساعات مرجعية','Reference hours'),x.reference],[t('ورديات إجازة','Leave shifts'),x.leave],[t('ورديات ملغاة','Cancelled shifts'),x.cancelled],[t('استدعاء الراحة خام','Recall raw hours'),x.recall],[t('فرق التسوية الخام','Raw settlement'),x.raw],[t('فرق بالمعامل ×2','Weighted settlement'),x.weighted],[t('قيمة تقديرية بالجنيه','Estimated EGP'),gross>0?x.amount:null],[t('ورديات للمراجعة','Shifts requiring review'),x.review]];
 return html+'<section class="rounded-lg border border-sky-500/30 p-3 mt-3"><strong class="text-sky-300">'+t('فرق تسوية وردية الأمن — معاينة','Security shift settlement — preview')+'</strong><p class="text-xs">'+lmAttSafe(from)+' → '+lmAttSafe(to)+'</p><div class="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">'+fields.map(([label,v])=>'<div><small>'+label+'</small><div class="font-bold">'+(v==null?'—':Number(v).toFixed(2))+'</div></div>').join('')+'</div><p class="text-xs text-amber-200 mt-2">'+t('معاينة مؤقتة للفترة المعروضة؛ الإجازات الرسمية محتسبة؛ اعتماد معالجة العجز والغياب يحتاج مراجعة قبل الترحيل. لا خصم أو ترحيل مالي.','Provisional displayed-range preview; holidays included; deficit/absence settlement requires review before posting. No deductions or payroll posting.')+'</p></section>';
}
function lmAttFifoCard(code,from,to,groups){
 try{
 const x=lmAttFifoPreview(code,from,to,groups,lmAttHolidayRanges),f=x.fifo;if(!f)return '';
 const n=v=>v==null?'—':Number(v).toFixed(2),t=hrText;
 const fields=[[t('إضافي خام مكتسب','Raw earned'),x.overtimeEarnedHours],[t('إلغاءات ×7','Cancellation debit'),x.cancelledShifts*7],[t('متبقي خام','Raw remaining'),f.payableHours],[t('نهاري متبقي','Day remaining'),f.totals.day],[t('ليلي متبقي','Night remaining'),f.totals.night],[t('راحات متبقية','Rest remaining'),f.totals.rest],[t('عجز الإلغاء','Outstanding debit'),f.carriedDebitHours],[t('صافي بالمعامل','Weighted net'),f.weightedHours]];
 return '<details class="rounded-lg border border-sky-500/30 p-3 mt-3"><summary class="cursor-pointer font-bold text-sky-300">'+t('تسوية الإضافي FIFO — معاينة','FIFO overtime settlement — preview')+' | '+lmAttSafe(code)+' | '+lmAttSafe(from)+' → '+lmAttSafe(to)+'</summary><div class="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">'+fields.map(([label,v])=>'<div><small>'+label+'</small><div class="font-bold">'+n(v)+'</div></div>').join('')+'</div><p class="text-xs mt-2 text-amber-200">'+t('معاينة للفترة المعروضة فقط، دون رصيد افتتاحي أو ترحيل مالي.','Displayed range only; no opening balance or payroll posting.')+' '+t('سجلات تحتاج مراجعة: ','Records requiring review: ')+x.flags.length+'</p><div class="overflow-x-auto"><table class="hr-feature-table w-full"><thead><tr>'+[t('تاريخ الاكتساب','Earned date'),t('النوع','Type'),t('خام','Raw'),t('المخصوم','Used'),t('المتبقي','Remaining')].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+f.lots.map(l=>'<tr><td>'+lmAttSafe(l.date)+'</td><td>'+({day:t('نهاري','Day'),night:t('ليلي','Night'),rest:t('راحة','Rest'),unknown:t('غير محدد','Unknown')}[l.kind])+'</td><td>'+n(l.hours)+'</td><td>'+n(l.hours-l.remaining)+'</td><td>'+n(l.remaining)+'</td></tr>').join('')+'</tbody></table></div></details>';
 }catch(e){return '<p class="text-amber-200">'+hrText('تعذر حساب معاينة التسوية','Settlement preview unavailable')+'</p>';}
}

function lmFifoAuditImpact(plan,previous,next){
 const eligible=['B','C'].includes(String(plan?.shift||'').toUpperCase())&&plan?.kind!=='REST'&&plan?.kind!=='LEAVE'&&!(String(plan?.shift).toUpperCase()==='B'&&[5,6].includes(new Date(plan.date+'T12:00:00Z').getUTCDay()));
 const before=eligible&&(previous?.kind==='CANCEL'||plan?.cancelled===true)?7:0;
 const after=eligible&&(next?.kind==='CANCEL'||plan?.cancelled===true)?7:0;
 return {policy:'FIFO_RAW',beforeDebit:before,afterDebit:after,delta:after-before};
}


/* Portal presentation only: ESS wheel time selector, retaining native input value. */
function lmPortalTimePicker(input,options={}){
 if(!input||input.dataset.lmWheelReady)return;
 input.dataset.lmWheelReady='1';
 const ar=currentLang==='ar',t=(a,b)=>ar?a:b;
 const root=document.createElement('div');root.dir='ltr';root.className='lm-digital-time';
 if(!document.getElementById('lm-digital-time-style')){
 const style=document.createElement('style');style.id='lm-digital-time-style';style.textContent=`
 .lm-digital-time{display:flex;align-items:center;justify-content:center;gap:8px;padding:8px;border:1px solid #24547c;border-radius:14px;background:linear-gradient(135deg,#0b1329,#142b49);width:fit-content;max-width:100%;margin-top:5px}
 .lm-digital-time .lm-time-unit{display:grid;justify-items:center;gap:2px;min-width:46px}
 .lm-digital-time button{margin:0;cursor:pointer;color:#38bdf8;background:#142c46;border:1px solid #24547c;border-radius:7px;padding:2px 9px;line-height:1.3;font-weight:700}
 .lm-digital-time button:hover,.lm-digital-time button:focus-visible{background:#24547c;outline:1px solid #38bdf8}
 .lm-digital-time input.lm-time-digit{width:46px;min-width:0;padding:4px 0;margin:0;text-align:center;font:700 24px monospace;color:#7dd3fc;background:#0b1329;border:1px solid #24547c;border-radius:8px;box-shadow:inset 0 1px 6px #0008}
 .lm-digital-time .lm-time-colon{font:700 24px monospace;color:#38bdf8}
 .lm-digital-time .lm-time-period{font-size:11px;white-space:nowrap;min-width:44px;padding:7px 5px}
 .lm-digital-time .lm-time-caption{font-size:10px;color:#94a3b8}
 `;document.head.append(style);}
 const button=(label,aria,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',aria);b.onclick=fn;return b};
 const h24=options.hour24===true,seconds=options.seconds===true;let pm=false;
 const unit=(max,min,label)=>{
 const col=document.createElement('div');col.className='lm-time-unit';
 const field=document.createElement('input');field.type='text';field.inputMode='numeric';field.maxLength=2;field.className='lm-time-digit';field.setAttribute('aria-label',label);
 const step=n=>{let v=Number(field.value);if(!field.value||!Number.isInteger(v)||v<min||v>max)v=min;else v=min+((v-min+n+max-min+1)%(max-min+1));field.value=String(v).padStart(2,'0');commit()};
 const up=button('▲',label+' +',()=>step(1)),down=button('▼',label+' −',()=>step(-1));
 field.addEventListener('input',()=>{field.value=field.value.replace(/[^0-9]/g,'');commit()});
 field.addEventListener('blur',()=>{if(field.value&&Number(field.value)>=min&&Number(field.value)<=max)field.value=field.value.padStart(2,'0')});
 field.addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(e.key==='ArrowUp'?1:-1)}});
 const cap=document.createElement('span');cap.className='lm-time-caption';cap.textContent=label;col.append(up,field,down,cap);return {col,field};
 };
 const h=unit(h24?23:12,h24?0:1,t('ساعة','Hour')),m=unit(59,0,t('دقيقة','Minute')),sec=seconds?unit(59,0,t('ثانية','Second')):null;
 const period=button('',t('تبديل صباحاً ومساءً','Toggle AM/PM'),()=>{pm=!pm;paint();commit()});period.className='lm-time-period';
 function paint(){period.textContent=pm?t('مساءً','PM'):t('صباحًا','AM');period.setAttribute('aria-pressed',String(pm))}
 function commit(){if(h.field.value!==''&&m.field.value==='')m.field.value='00';if(sec&&h.field.value!==''&&sec.field.value==='')sec.field.value='00';const a=Number(h.field.value),b=Number(m.field.value),c=sec?Number(sec.field.value):0;const valid=h.field.value!==''&&m.field.value!==''&&Number.isInteger(a)&&a>=(h24?0:1)&&a<=(h24?23:12)&&Number.isInteger(b)&&b>=0&&b<=59&&(!sec||(sec.field.value!==''&&Number.isInteger(c)&&c>=0&&c<=59));input.value=valid?String(h24?a:a%12+(pm?12:0)).padStart(2,'0')+':'+String(b).padStart(2,'0')+(sec?':'+String(c).padStart(2,'0'):''):'';input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}
 const colon=document.createElement('span');colon.className='lm-time-colon';colon.textContent=':';
 if(input.value){const [a,b,c=0]=input.value.split(':').map(Number);if(sec)sec.field.value=String(c).padStart(2,'0');h.field.value=String(h24?a:a%12||12).padStart(2,'0');m.field.value=String(b).padStart(2,'0');pm=a>=12;}else{h.field.placeholder='--';m.field.placeholder='--';}
 paint();root.append(h.col,colon,m.col);if(sec)root.append(colon.cloneNode(true),sec.col);if(!h24)root.append(period);input.after(root);input.style.display='none';
}


const lmDisciplinaryCatalogue=[
{"id":"85","group":4,"ar":"تحميل أو تثبيت برامج أو تطبيقات أو أدوات إلكترونية غير مصرح بها على أجهزة المنشأة أو أنظمتها الإلكترونية","max":["إنذار","يوم","يومان","ثلاثة أيام"]},
{"id":"86","group":4,"ar":"مشاركة كلمات المرور أو بيانات الدخول إلى الأنظمة الإلكترونية مع الغير أو تمكين الغير من استخدامها دون تصريح كتابي مسبق","max":["ثلاثة أيام","خمسة أيام","الحرمان من نصف العلاوة","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"87","group":4,"ar":"استخدام حسابات أو هويات إلكترونية تخص عاملين آخرين أو تمكين الغير من استخدام الحساب الوظيفي الخاص بالعامل","max":["ثلاثة أيام","خمسة أيام","الحرمان من نصف العلاوة","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"88","group":4,"ar":"نسخ أو نقل أو حذف أو تعديل البيانات الإلكترونية الخاصة بالمنشأة دون تصريح","max":["خمسة أيام","الحرمان من نصف العلاوة","الخفض إلى الوظيفة الأدنى مباشرة","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"89","group":4,"ar":"استخدام وسائل وأدوات الذكاء الاصطناعي أو الخدمات السحابية لإدخال بيانات شخصية أو تجارية أو مستندات سرية تخص المنشأة بالمخالفة للتعليمات المقررة","max":["خمسة أيام","الحرمان من نصف العلاوة","الخفض إلى الوظيفة الأدنى مباشرة","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"90","group":4,"ar":"تصوير مستندات أو بيانات أو أشخاص داخل المنشأة ونشرها على مواقع التواصل الاجتماعي دون تصريح","max":["خمسة أيام","الحرمان من نصف العلاوة","الخفض إلى الوظيفة الأدنى مباشرة","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"91","group":4,"ar":"تسجيل الاجتماعات أو المحادثات المتعلقة بالعمل بالمخالفة للتعليمات الصادرة بشأنها أو نشر صور أو مقاطع فيديو من داخل مقر العمل دون تصريح بذلك","max":["خمسة أيام","الحرمان من نصف العلاوة","الخفض إلى الوظيفة الأدنى مباشرة","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"92","group":4,"ar":"تعمد العبث بأنظمة الحماية أو وسائل أمن المعلومات أو إجراءات التأمين الإلكتروني المعتمدة بالمنشأة أو تعطيلها أو محاولة اختراقها","max":["خمسة أيام","الحرمان من نصف العلاوة","الخفض إلى الوظيفة الأدنى مباشرة","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"93","group":4,"ar":"مخالفة العامل للقواعد المقررة للعمل عن بعد أو العمل الهجين وفقاً لنظام العمل بالمنشأة وعدم التواجد الإلكتروني في المواعيد المقررة لذلك","max":["إنذار","يوم","يومان","ثلاثة أيام"]},
{"id":"94","group":4,"ar":"إساءة استخدام المحافظ الإلكترونية أو بطاقات الدفع الخاصة بالمنشأة أو التلاعب بالأنظمة المالية والتحصيلات الإلكترونية لتحقيق منافع شخصية أو إجراء عمليات دون وجه حق","max":["خمسة أيام","الحرمان من نصف العلاوة","الخفض إلى الوظيفة الأدنى مباشرة","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"96","group":5,"ar":"الامتناع دون مبرر عن توقيع الكشف الطبي عند طلبه متى كان مقرراً","max":["إنذار","يوم","ثلاثة أيام","خمسة أيام"]},
{"id":"97","group":5,"ar":"عدم استخدام مهمات الوقاية الشخصية دون مبرر مشروع","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"98","group":5,"ar":"العبث بوسائل السلامة أو أجهزة الإنذار أو مكافحة الحريق أو تعطيلها أو استخدامها في غير الغرض المخصص لها","max":["يومان","ثلاثة أيام","خمسة أيام","الخفض إلى الوظيفة الأدنى مباشرة"]},
{"id":"99","group":5,"ar":"دخول المناطق المحظورة أو الخطرة دون تصريح أو دون الالتزام بإجراءات السلامة والصحة المهنية المقررة","max":["يومان","ثلاثة أيام","خمسة أيام","الخفض إلى الوظيفة الأدنى مباشرة"]},
{"id":"100-أ","group":5,"ar":"مخالفة التعليمات المكتوبة والمعلنة في مكان ظاهر اللازم اتباعها لسلامة العمل أو المنشأة، إذا لم يترتب على المخالفة ضرر أو تعريض الأشخاص أو الممتلكات للخطر","max":["يومان","ثلاثة أيام","أربعة أيام","خمسة أيام"]},
{"id":"100-ب","group":5,"ar":"مخالفة التعليمات المكتوبة والمعلنة في مكان ظاهر اللازم اتباعها لسلامة العمل أو المنشأة، إذا ترتب على المخالفة ضرر غير جسيم أو كان من شأنها تعريض الأشخاص أو الممتلكات لخطر محتمل","max":["الحرمان من نصف العلاوة","الإحالة إلى المحكمة العمالية للفصل من العمل"],"spans":[1,3]},
{"id":"100-ج","group":5,"ar":"مخالفة التعليمات المكتوبة والمعلنة في مكان ظاهر اللازم اتباعها لسلامة العمل أو المنشأة، إذا ترتب على المخالفة ضرر جسيم للعمل أو المنشأة","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"101","group":5,"ar":"تكرار العامل مخالفة التعليمات المكتوبة والمعلنة في مكان ظاهر اللازم اتباعها لسلامة العمل أو المنشأة رغم التنبيه عليه كتابة بمراعاة ذلك","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"102","group":5,"ar":"عدم حضور دورة تدريبية في السلامة والصحة المهنية دون عذر مسبق إذا كان مقرراً حضورها أو مكلفاً بذلك","max":["يومان","ثلاثة أيام","أربعة أيام","خمسة أيام"]},
{"id":"70","group":3,"ar":"تكليف المرؤوسين بأعمال او خدمات شخصية لا تتصل بالعمل","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"62","group":3,"ar":"ارتكاب أي فعل أو سلوك في مكان العمل أو بمناسبته يتضمن إيحاءات أو تلميحات جنسية أو إباحية سواء بالإشارة أو بالقول أو بالفعل وبأية وسيلة بما في ذلك وسائل الاتصالات السلكية أو اللاسلكية أو الإلكترونية أو أية وسيلة تقنية أخرى","max":["الخفض إلى الوظيفة الأدنى مباشرة","الإحالة إلى المحكمة العمالية للفصل من العمل"],"spans":[1,3]},
{"id":"63","group":3,"ar":"ارتكاب أي فعل أو سلوك من الأفعال المشار إليها في البند السابق وكان مصحوباً بإكراه أو وقع الفعل من الرئيس على مرؤوسيه","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"64","group":3,"ar":"ارتكاب أي فعل أو سلوك في مكان العمل أو بمناسبته يعد تحرشاً سواء بالقول أو باستعراض القوة أو السيطرة على الغير أو بقصد تخويفه أو وضعه موضع السخرية أو الحط من شأنه أو إقصائه من محيطه الاجتماعي بأية وسيلة بما في ذلك وسائل الاتصالات السلكية واللاسلكية أو الإلكترونية أو أية وسيلة تقنية أخرى","max":["الخفض إلى الوظيفة الأدنى مباشرة","الإحالة إلى المحكمة العمالية للفصل من العمل"],"spans":[1,3]},
{"id":"66","group":3,"ar":"ممارسة أي فعل من أفعال التمييز أو التنمر إذا صدر من الرئيس ضد مرؤوسيه مع إساءة استخدام السلطة","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"67","group":3,"ar":"الإخلال بالنظام أو الآداب العامة داخل مقر العمل أو الأماكن التابعة له","max":["إنذار","يوم","يومان","خمسة أيام"]},
{"id":"68","group":3,"ar":"التمارض أو تعمد إحداث إصابات بالنفس بقصد الحصول على مزايا أو حقوق لا يستحقها","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"69","group":3,"ar":"الصياح أو رفع الصوت أو التلفظ بألفاظ غير لائقة أثناء العمل أو داخل مقره","max":["إنذار","يوم","يومان","خمسة أيام"]},
{"id":"71","group":3,"ar":"الاعتداء بالقول أو الإشارة على الرؤساء أو الزملاء أو المتعاملين مع المنشأة سواء كان ذلك بشكل مباشر أو غير مباشر باستخدام الطرق التقليدية أو باستخدام الوسائل الإلكترونية أو وسائل التواصل الاجتماعي المختلفة","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"72","group":3,"ar":"الاعتداء بالضرب على الزملاء أو المتعاملين مع المنشأة","max":["خمسة أيام","الخفض إلى الوظيفة الأدنى مباشرة","الإحالة إلى المحكمة العمالية للفصل من العمل"],"spans":[1,1,2]},
{"id":"73","group":3,"ar":"الاعتداء على صاحب العمل أو المدير العام أو الاعتداء الجسيم على أحد رؤسائه أثناء العمل أو بسببه","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"74","group":3,"ar":"قبول أو أخذ هدايا بمناسبة القيام بواجبات عمله أو الامتناع عن القيام بها أو التراخي في القيام بها","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"75","group":3,"ar":"ارتكاب أفعال خارج العمل تمس شرفه أو أمانته بحيث يكون من شأنها المساس بسمعة وكرامة المنشأة وعملائها ونشاطها","max":["خمسة أيام","الحرمان من نصف العلاوة","الخفض إلى الوظيفة الأدنى مباشرة","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"76","group":3,"ar":"وجود العامل في حالة سكر بين أو متأثراً بما تعاطاه من مادة مخدرة أثناء ساعات العمل","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"77","group":3,"ar":"الامتناع غير المشروع عن العمل أو التحريض على ذلك أو الاعتصام داخل مواقع العمل بالمخالفة لأحكام القانون","max":["يوم","ثلاثة أيام","خمسة أيام","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"78","group":3,"ar":"الجمع بين عمله وبين أي عمل آخر يؤديه للغير ولو كان في غير أوقات العمل إذا ترتب على ذلك الإخلال بحسن أداء عمله أو تمكين الغير من التعرف على أسرار عمله أو منافسة المنشأة في ذلك","max":["يوم","يومان","خمسة أيام","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"79","group":3,"ar":"ممارسة نشاط مماثل لنشاط صاحب العمل أو الاشتراك في ذلك سواء بصفة شريك أو عامل وأدى ذلك إلى منافسة صاحب العمل","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"80","group":3,"ar":"اقتراض من عملاء صاحب العمل أو ممن يمارسون نشاطاً مماثلاً لنشاط صاحب العمل ولم يترتب على ذلك الإضرار بمصلحة المنشأة أو صاحب العمل","max":["يومان","ثلاثة أيام","خمسة أيام","الحرمان من نصف العلاوة"]},
{"id":"81","group":3,"ar":"اقتراض من عملاء صاحب العمل أو ممن يمارسون نشاطاً مماثلاً لنشاط صاحب العمل إذا ترتب على ذلك الإضرار بمصلحة المنشأة أو صاحب العمل","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"82","group":3,"ar":"الامتناع دون مبرر عن حضور برامج التدريب والتطوير وتنمية المهارات المكلف بها من المنشأة","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"83","group":3,"ar":"عدم إخطار المنشأة عن مرضه خلال 24 ساعة من تغيبه عن العمل دون مبرر أو عذر مقبول","max":["إنذار","يوم","يومان","ثلاثة أيام"]},
{"id":"43","group":2,"ar":"استعمال ممتلكات المنشأة من أدوات وأجهزة وغيرها لأغراض شخصية","max":["نصف يوم","يوم","يومان","ثلاثة أيام"]},
{"id":"44","group":2,"ar":"استخدام اسم أو شعار المنشأة أو صفته الوظيفية لتحقيق منفعة شخصية","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"45","group":2,"ar":"رفض تسليم العهد أو الممتلكات أو المستندات عند انتهاء علاقة العمل أو عند طلبها","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"46","group":2,"ar":"إتلاف أو ارتكاب أي فعل عن طريق العمد ترتب عليه إتلاف الممتلكات أو الآلات أو الخامات أو العهد أو غير ذلك من ممتلكات المنشأة أو التحريض على ذلك","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"47","group":2,"ar":"الإهمال الذي ترتب عليه ضرر جسيم بالأرواح أو بممتلكات المنشأة أو ممتلكات عملاء المنشأة المودعة لديها بمناسبة العمل بشرط أن يبلغ صاحب العمل الجهات المختصة بالواقعة أو الحادث خلال أربع وعشرين ساعة من وقت علمه بوقوعه","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"48","group":2,"ar":"أداء أعمال للغير بأجر أو بدون أجر في أوقات العمل بدون إذن مسبق","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"49","group":2,"ar":"إفشاء الأسرار التي يطلع عليها بحكم عمله ووظيفته إذا كانت سرية بطبيعتها أو بموجب تعليمات تقتضي ذلك ولم يترتب على ذلك ضرر جسيم للمنشأة","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"50","group":2,"ar":"إفشاء أسرار المنشأة التي يعمل بها وأدى ذلك إلى إحداث أضرار جسيمة بالمنشأة","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"51","group":2,"ar":"الاحتفاظ بأصول الأوراق أو المستندات أو صور منها أو نزعها من الملفات المخصصة لحفظها ولو كانت خاصة بعمل كلف به العامل شخصياً ولم يكن القصد من ذلك التستر على مخالفة أو جريمة جنائية أو الإضرار بمصلحة المنشأة","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"52","group":2,"ar":"الاحتفاظ بأصول الأوراق أو المستندات أو صور منها أو نزعها من الملفات المخصصة لحفظها ولو كانت خاصة بعمل كلف به العامل شخصياً إذا كان القصد من ذلك التستر على مخالفة أو جريمة جنائية أو الإضرار بمصلحة المنشأة","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"53","group":2,"ar":"نقل الأوراق أو المستندات أو ما يقوم مقامها مما يتعلق بالعمل خارج مقر العمل دون إذن بذلك","max":["يومان","ثلاثة أيام","أربعة أيام","خمسة أيام"]},
{"id":"54","group":2,"ar":"مخالفة القواعد المنظمة لاستخدام المركبات ووسائل النقل التابعة للمنشأة","max":["يومان","ثلاثة أيام","أربعة أيام","خمسة أيام"]},
{"id":"55","group":2,"ar":"سوء استعمال السلطات المخولة للرؤساء ولم يترتب عليها مخالفة أو جريمة جنائية","max":["يومان","ثلاثة أيام","خمسة أيام","الحرمان من نصف العلاوة"]},
{"id":"56","group":2,"ar":"سوء استعمال السلطات المخولة للرؤساء إذا ترتب عليها مخالفة تأديبية","max":["ثلاثة أيام","خمسة أيام","الحرمان من نصف العلاوة","الخفض إلى الوظيفة الأدنى مباشرة"]},
{"id":"57","group":2,"ar":"سوء استعمال السلطات المخولة للرؤساء إذا ترتب عليها جريمة جنائية","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"58","group":2,"ar":"تستر الرؤساء المباشرين على المخالفات التي تصل إلى علمهم وعدم الإبلاغ عنها","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"59","group":2,"ar":"انتحال العامل شخصية غير صحيحة أو قدم مستندات مزورة للمنشأة","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"60","group":2,"ar":"إثبات وقائع أو بيانات غير صحيحة أو مخالفة للواقع بدفاتر وسجلات المنشأة أو ما يقوم مقامها سواء بالإضافة أو الحذف أو الاستبعاد أو تمزيق الأوراق لتحقيق منفعة لنفسه أو للغير","max":["الإحالة إلى المحكمة العمالية للفصل من العمل"],"merged":true},
{"id":"61","group":2,"ar":"مزاولة أنشطة تجارية أو أعمال المقاولات أو غيرها مما يتعلق بأعمال الوظيفة ويترتب عليه تعارض المصالح مع مقتضيات وظيفته","max":["خمسة أيام","الحرمان من نصف العلاوة","الإحالة إلى المحكمة العمالية للفصل من العمل"],"spans":[1,1,2]},
{"id":"32","group":2,"ar":"الإهمال في إمساك الدفاتر أو الملفات أو السجلات أو أي مستندات مستخدمة في العمل أو ما يقوم مقامها أو عدم حفظها في الأماكن المخصصة لذلك بعد انتهاء الاستخدام","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"33","group":2,"ar":"التدخين أو إشعال النار في أماكن العمل","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"34","group":2,"ar":"عدم الإبلاغ عن المخالفات التي يعلم بها بمناسبة قيامه بالعمل وتستوجب القوانين أو اللوائح أو التعليمات الإبلاغ عنها","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"35","group":2,"ar":"الامتناع عن الإدلاء بالشهادة في التحقيقات أو الحضور أو التوقيع على محاضرها دون مبرر","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"36","group":2,"ar":"عدم التعاون مع لجان التفتيش أو المراجعة الداخلية أو الامتناع عن تقديم المستندات المطلوبة دون مبرر","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"37","group":2,"ar":"التدخل في أعمال الآخرين دون اختصاص أو تصريح أو تكليف على نحو يضر بمصلحة العمل","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"38","group":2,"ar":"القيام بعمل ليس من مهام وظيفته أو تجاوز حدود الاختصاص دون تكليف بذلك أو دون مقتضى","max":["يومان","ثلاثة أيام","خمسة أيام","الحرمان من نصف العلاوة"]},
{"id":"39","group":2,"ar":"عدم الحرص في استعمال خامات أو أدوات العمل أو الإسراف في استهلاكها دون مبرر","max":["يومان","ثلاثة أيام","أربعة أيام","خمسة أيام"]},
{"id":"40","group":2,"ar":"مخالفة أو عدم تنفيذ التعليمات الخاصة بالأمن ولو لم يترتب عليها ضرر","max":["يومان","ثلاثة أيام","خمسة أيام","الحرمان من نصف العلاوة"]},
{"id":"41","group":2,"ar":"التحريض على مخالفة الأوامر والتعليمات الخاصة بالعمل","max":["يومان","ثلاثة أيام","خمسة أيام","الإحالة إلى المحكمة العمالية للفصل من العمل"]},
{"id":"42","group":2,"ar":"الإهمال في المحافظة على أموال أو ممتلكات المنشأة أو ما يكون مودعاً لديها من أموال عملاء المنشأة بما يعرضها للتلف أو الفقد","max":["يومان","ثلاثة أيام","خمسة أيام","الحرمان من نصف العلاوة"]},
{"id":"22","group":2,"ar":"إدخال منشورات أو مطبوعات أو توزيعها أو جمع توقيعات عليها لأغراض غير مشروعة قانوناً","max":["خمسة أيام","الإحالة إلى المحكمة العمالية للفصل من العمل"],"spans":[1,3]},
{"id":"23","group":2,"ar":"الاشتراك في أية مناقشات دينية أو طائفية أو سياسية أثناء وقت العمل","max":["يومان","ثلاثة أيام","أربعة أيام","خمسة أيام"]},
{"id":"24","group":2,"ar":"نشر أو توزيع أو تداول شائعات أو بيانات كاذبة من شأنها الإضرار بمصالح المنشأة أو سير العمل بها، أو الاشتراك في ذلك أو التحريض عليه","max":["خمسة أيام","الإحالة إلى المحكمة العمالية للفصل من العمل"],"spans":[1,3]},
{"id":"25","group":2,"ar":"كتابة بيانات أو عبارات أو لصق إعلانات أو مطبوعات على الجدران بدون إذن ولو كان لا يترتب عليها تعطيل الإنتاج أو الإضرار بالمنشأة","max":["إنذار","يوم","يومان","خمسة أيام"]},
{"id":"26","group":2,"ar":"كتابة بيانات أو عبارات أو لصق إعلانات أو مطبوعات على الجدران بدون إذن إذا ترتب عليها تعطيل الإنتاج أو الإضرار بالمنشأة","max":["خمسة أيام","الإحالة إلى المحكمة العمالية للفصل من العمل"],"spans":[1,3]},
{"id":"27","group":2,"ar":"تنظيم الاجتماعات أو المشاركة فيها داخل أماكن ومواقع العمل دون إذن","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"28","group":2,"ar":"الادعاء الكاذب على الرؤساء أو الزملاء أو تقديم شكاوى كيدية ضدهم","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"29","group":2,"ar":"إدخال مشروبات روحية أو أية أشياء غير مصرح بها من المأكولات والمشروبات","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"30","group":2,"ar":"رفض التوقيع بالعلم على القرارات أو الأوامر أو التعليمات أو المنشورات المتعلقة بالعمل دون مبرر مشروع","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"31","group":2,"ar":"الامتناع عن تنفيذ الأوامر الشفوية أو الكتابية الخاصة بالعمل دون مبرر قانوني","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"16","group":2,"ar":"الانشغال عن العمل بما يضر مصلحة العمل ومظهره وعلى الاخص (النوم أثناء العمل ، قراءة الصحف، مطالعة مواقع التواصل الاجتماعي، استخدام التليفون المحمول لغير الضرورة وغيرها).","max":["يومان","ثلاثة أيام","أربعة أيام","خمسة أيام"]},
{"id":"11","group":2,"ar":"عدم حمل أو إبراز الشارة أو البطاقة الخاصة بدخول مكان العمل والمواقع التابعة له","max":["نصف يوم","يوم","يومان","ثلاثة أيام"]},
{"id":"12","group":2,"ar":"عدم ارتداء الزي الخاص بالعمل أثناء ساعات العمل","max":["يوم","يومان","ثلاثة أيام","أربعة أيام"]},
{"id":"13","group":2,"ar":"رفض الخضوع للتفتيش عند دخول مكان العمل والمواقع التابعة له أو عند الخروج منه وفقاً للتعليمات المعتمدة","max":["يومان","ثلاثة أيام","خمسة أيام","الحرمان من نصف العلاوة"]},
{"id":"14","group":2,"ar":"عدم الإخطار عن تغيير الحالة الاجتماعية ومحل الإقامة خلال شهر على الأكثر من تاريخ التغيير","max":["إنذار","نصف يوم","يوم","يومان"]},
{"id":"17","group":2,"ar":"استقبال الزائرين من غير المتعاملين مع المنشأة في أماكن العمل بدون إذن","max":["إنذار","يوم","يومان","ثلاثة أيام"]},
{"id":"18","group":2,"ar":"الإهمال أو التهاون أو التقصير أو عدم الدقة في العمل الذي لم يؤد إلى الإضرار بالعمل أو العاملين","max":["يومان","ثلاثة أيام","أربعة أيام","خمسة أيام"]},
{"id":"19","group":2,"ar":"نزع أو تمزيق المنشورات أو المطبوعات المتعلقة بالعمل","max":["يوم","يومان","ثلاثة أيام","أربعة أيام"]},
{"id":"20","group":2,"ar":"جمع نقود أو إعانات أو تبرعات ولو كانت لأغراض مشروعة دون إذن","max":["يوم","يومان","ثلاثة أيام","أربعة أيام"]},
{"id":"21","group":2,"ar":"إدخال منشورات أو مطبوعات أو توزيعها أو جمع توقيعات عليها ولو كانت لأغراض مشروعة قانوناً دون إذن","max":["يوم","يومان","ثلاثة أيام","خمسة أيام"]},
{"id":"3","group":1,"ar":"التأخير عن مواعيد الحضور لمدة تتجاوز 60 دقيقة دون إذن أو عذر مقبول.","max":["يعتبر العامل غائباً عن العمل دون إذن في هذا اليوم ولا يسمح له بالدخول ويجازى بالجزاء المقرر عن الغياب دون إذن"],"merged":true},
{"id":"1-أ","group":1,"ar":"التأخير عن مواعيد الحضور لمدة لا تتجاوز 30 دقيقة دون إذن أو عذر مقبول، إذا لم يترتب على هذا التأخير تعطيل العمل أو الإنتاج أو تعطيل عمل الآخرين","max":["إنذار","ربع يوم","نصف يوم","يوم"]},
{"id":"1-ب","group":1,"ar":"التأخير عن مواعيد الحضور لمدة لا تتجاوز 30 دقيقة دون إذن أو عذر مقبول، إذا ترتب على هذا التأخير تعطيل العمل أو الإنتاج أو تعطيل عمل الآخرين","max":["نصف يوم","يوم","يومان","ثلاثة أيام"]},
{"id":"2-أ","group":1,"ar":"التأخير عن مواعيد الحضور لمدة أكثر من 30 دقيقة حتى 60 دقيقة دون إذن أو عذر مقبول، إذا لم يترتب على هذا التأخير تعطيل العمل أو الإنتاج أو تعطيل عمل الآخرين","max":["نصف يوم","يوم","يومان","ثلاثة أيام"]},
{"id":"2-ب","group":1,"ar":"التأخير عن مواعيد الحضور لمدة أكثر من 30 دقيقة حتى 60 دقيقة دون إذن أو عذر مقبول، إذا ترتب على هذا التأخير تعطيل العمل أو الإنتاج أو تعطيل عمل الآخرين","max":["يوم","يومان","ثلاثة أيام","أربعة أيام"]},
{"id":"4","group":1,"ar":"عدم إثبات الحضور والانصراف في المواعيد المحددة في السجلات المخصصة لذلك أو من خلال الأجهزة أو الوسائل الإلكترونية المعتمدة أو ما يقوم مقامها، دون إذن أو عذر مقبول","max":["إنذار","يوم","يومان","ثلاثة أيام"]},
{"id":"7","group":1,"ar":"ترك العمل والانصراف منه قبل المواعيد المحددة دون إذن أو عذر مقبول إذا ترتب عليه تعطيل عمل الآخرين أو تعطيل العمل أو الإنتاج","max":["يومان","ثلاثة أيام","أربعة أيام","خمسة أيام"]},
{"id":"8","group":1,"ar":"البقاء في مكان العمل أو العودة إليه بعد انقضاء مواعيد العمل المحددة دون تكليف أو إذن أو مبرر مقبول","max":["إنذار","يوم","يومان","ثلاثة أيام"]},
{"id":"9","group":1,"ar":"التلاعب في بيانات الحضور والانصراف والسجلات المخصصة لذلك أو ما يقوم مقامها من وسائل إلكترونية، سواء كان لمصلحته أو لمصلحة غيره أو الاشتراك مع الغير في ذلك بغرض إثبات بيانات تخالف الواقع","max":["ثلاثة أيام","خمسة أيام","الحرمان من نصف العلاوة","الخفض إلى الوظيفة الأدنى مباشرة"]},
 {id:'5',group:1,ar:'مغادرة موقع العمل المحدد له أثناء ساعات العمل المقررة دون إذن أو مبرر مشروع',max:['إنذار','ربع يوم','نصف يوم','يوم']},
 {id:'6',group:1,ar:'ترك العمل والانصراف منه قبل المواعيد المحددة دون إذن أو عذر مقبول ولم يترتب عليه تعطيل سير العمل',max:['إنذار','يوم','يومان','ثلاثة أيام']},
 {id:'10',group:1,ar:'الغياب عن العمل دون عذر مقبول',max:['يوم','يومان','ثلاثة أيام','خمسة أيام']},
 {id:'15',group:2,ar:'عدم تخصيص وقت العمل لأداء واجبات ومهام العمل أو التواجد في غير محل العمل دون إذن أو عذر مقبول',max:['يوم','يومان','ثلاثة أيام','أربعة أيام']},
 {id:'65',group:3,ar:'ممارسة أي فعل يعد تمييزاً أو تفرقة غير مشروعة في المعاملة أو فرص العمل أو التدريب أو الترقية أو الأجور أو المزايا الوظيفية بين العاملين',max:['إنذار','يوم','يومان','خمسة أيام']},
 {id:'84',group:4,ar:'استخدام البريد الإلكتروني أو الأنظمة أو التطبيقات الإلكترونية الخاصة بالمنشأة في غير الأغراض المصرح بها أو بالمخالفة للتعليمات',max:['إنذار','يوم','يومان','ثلاثة أيام']},
 {id:'95',group:5,ar:'مخالفة القواعد والتعليمات الصحية المقررة في أماكن العمل أو التابعة للعمل',max:['يوم','يومان','ثلاثة أيام','أربعة أيام']}
];
function lmDisciplinaryPage(scopedStaff=null){
 const root=document.getElementById('hr-disciplinary-view');if(!root)return;
 if(!portalIsAdmin()&&!scopedStaff){root.textContent=hrText('غير مصرح بالدخول','Access denied');return;}
 const t=hrText,groups=['مواعيد العمل','نظام العمل والانضباط الوظيفي','السلوك الوظيفي','التحول الرقمي وأمن المعلومات','السلامة والصحة المهنية وتأمين بيئة العمل'];
 root.innerHTML='<h1 class="text-2xl font-bold mb-4">'+t('الجزاءات والمخالفات التأديبية','Disciplinary offences and sanctions')+'</h1><div class="glass-card rounded-xl p-4 mb-4"><p class="text-amber-300">'+t('تسجيل واقعة للمراجعة؛ لا اعتماد أو خصم مالي تلقائي.','Submit an incident for review; no automatic approval or deduction.')+'</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px;align-items:end;margin-top:12px"><label style="display:block;min-width:0">'+t('الإدارة','Department')+'<select id="lm-disc-dept" class="hr-feature-input block w-full" style="box-sizing:border-box!important;height:46px!important;min-height:46px!important;max-height:none!important;padding:0 14px 0 32px!important;line-height:normal!important;margin:4px 0 0!important;font-size:14px!important;vertical-align:middle"></select></label><div id="lm-disc-picker" style="position:relative;min-width:0"><label style="display:block">'+t('الموظف','Employee')+'<input id="lm-disc-search" autocomplete="off" placeholder="'+t('اختر الموظف أو ابحث بالكود أو الاسم','Select or search by code or name')+'" class="hr-feature-input block w-full" style="box-sizing:border-box!important;height:46px!important;min-height:46px!important;max-height:none!important;padding:0 14px!important;line-height:normal!important;margin:4px 0 0!important;font-size:14px!important;vertical-align:middle" aria-expanded="false" aria-controls="lm-disc-popup"></label><div id="lm-disc-popup" hidden style="position:absolute;top:100%;inset-inline:0;z-index:100;background:var(--panel-bg,#101b30);border:1px solid #24547c;border-radius:10px;box-shadow:0 8px 24px #0005;padding:8px"><p id="lm-disc-matches" class="text-xs text-sky-300 mb-2"></p><div id="lm-disc-options" style="max-height:220px;overflow:auto"></div></div><span id="lm-disc-confirmed" hidden></span></div><label style="display:block;min-width:0">'+t('تصنيف المخالفات','Offence category')+'<select id="lm-disc-group" class="hr-feature-input block w-full" style="box-sizing:border-box!important;height:46px!important;min-height:46px!important;max-height:none!important;padding:0 14px 0 32px!important;line-height:normal!important;margin:4px 0 0!important;font-size:14px!important;vertical-align:middle"></select></label></div><div class="overflow-x-auto mt-3"><table class="hr-feature-table w-full"><thead><tr>'+['البند','المخالفة','الأولى','الثانية','الثالثة','الرابعة','اختيار'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody id="lm-disc-table"></tbody></table></div></div><dialog id="lm-disc-selection" class="glass-card rounded-xl p-5" style="position:fixed;inset:0;margin:auto;width:min(540px,92vw);max-height:85vh;overflow:auto;background:var(--panel-bg,#101b30);color:inherit;border:1px solid #24547c;box-shadow:0 20px 70px #0009"><div class="flex justify-between items-center mb-4"><h2 class="font-bold text-lg">'+t('تسجيل واقعة','Record incident')+'</h2><button type="button" id="lm-disc-close" class="portal-ghost-btn px-3 py-2 rounded-xl" aria-label="Close">✕</button></div><p id="lm-disc-person" class="mb-2 font-bold"></p><p id="lm-disc-result" class="mb-3"></p><div id="lm-disc-history" class="rounded-xl p-3 mb-3" style="border:1px solid #24547c" aria-live="polite"></div><label class="block mt-3">'+t('تاريخ الواقعة','Incident date')+'<input type="date" id="lm-disc-date" class="hr-feature-input block w-full"></label><label class="block mt-3">'+t('تفاصيل الواقعة','Incident details')+'<textarea id="lm-disc-notes" class="hr-feature-input block w-full" maxlength="1000"></textarea></label><button type="button" id="lm-disc-save" class="portal-action-btn px-4 py-2 rounded-xl mt-3">'+t('إرسال للمراجعة','Submit for review')+'</button><p id="lm-disc-feedback" aria-live="polite"></p></dialog>';
 const reviewBar=document.createElement('div');reviewBar.className='flex flex-wrap gap-2 mb-4';const reviewBtn=document.createElement('button'),catalogueBtn=document.createElement('button');for(const [b,label] of [[catalogueBtn,t('تسجيل مخالفة','Record incident')],[reviewBtn,t('سجل الوقائع والمراجعة','Incident review register')]]){b.type='button';b.className='portal-ghost-btn px-4 py-2 rounded-xl';b.textContent=label;reviewBar.append(b);}const cataloguePanel=root.querySelector('.glass-card');const reviewPanel=document.createElement('section');reviewPanel.className='glass-card rounded-xl p-4 mb-4';reviewPanel.hidden=true;cataloguePanel.before(reviewBar);cataloguePanel.after(reviewPanel);
 catalogueBtn.onclick=()=>{reviewPanel.hidden=true;cataloguePanel.hidden=false;};
 reviewBtn.onclick=async()=>{cataloguePanel.hidden=true;reviewPanel.hidden=false;reviewPanel.textContent=t('جاري تحميل الوقائع...','Loading incidents...');try{const uid=portalAuth.currentUser?.uid;await lmPortalRequirePermission('disciplinary','view');const staff=scopedStaff||allEmployees;let rows=[];if(portalIsAdmin()){const data=(await db.ref('disciplinary_incidents').once('value')).val()||{};for(const [code,items] of Object.entries(data))for(const [id,v] of Object.entries(items||{}))rows.push({...v,code,id});}else{for(let i=0;i<staff.length;i+=12){const batch=await Promise.all(staff.slice(i,i+12).map(async e=>{const code=String(getEmployeeCode(e));const items=(await db.ref('disciplinary_incidents/'+code).once('value')).val()||{};return Object.entries(items).map(([id,v])=>({...v,code,id}));}));rows.push(...batch.flat());}}await lmPortalRequirePermission('disciplinary','view');if(!reviewPanel.isConnected||portalAuth.currentUser?.uid!==uid)return;rows.sort((a,b)=>String(b.date).localeCompare(String(a.date)));reviewPanel.replaceChildren();const filters=document.createElement('div');filters.className='flex flex-wrap gap-2 mb-4';filters.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:10px';const status=document.createElement('select');status.className='hr-feature-input';status.style.cssText='width:220px;max-width:100%;height:42px;min-height:42px;box-sizing:border-box;padding:0 12px;line-height:normal;font-size:inherit;';for(const [v,l] of [['Pending',t('بانتظار المراجعة','Pending')],['all',t('كل الوقائع','All incidents')],['Approved',t('معتمد','Approved')],['Executed',t('منفذ','Executed')],['Rejected',t('مرفوض','Rejected')],['Cancelled',t('ملغى','Cancelled')]]){const o=document.createElement('option');o.value=v;o.textContent=l;status.append(o);}const search=document.createElement('input');search.className='hr-feature-input';search.style.cssText='width:300px;max-width:100%;height:42px;min-height:42px;box-sizing:border-box;padding:0 12px;line-height:normal;';search.placeholder=t('بحث بالكود أو الاسم','Search code or name');filters.append(status,search);reviewPanel.append(filters);const count=document.createElement('p');count.className='mb-3';reviewPanel.append(count);const wrap=document.createElement('div');wrap.className='overflow-x-auto';const table=document.createElement('table');table.className='hr-feature-table w-full';const head=table.createTHead().insertRow();for(const l of [t('الكود','Code'),t('الموظف','Employee'),t('التاريخ','Date'),t('البند','Clause'),t('المخالفة','Offence'),t('التفاصيل','Details'),t('الحالة','Status')]){const th=document.createElement('th');th.textContent=l;head.append(th);}const body=table.createTBody();wrap.append(table);reviewPanel.append(wrap);const canApprove=portalIsAdmin()||lmPortalNavigationAccess?.permissions?.disciplinary?.approve===true;const sanctionHead=document.createElement('th');sanctionHead.textContent=t('الجزاء','Sanction');sanctionHead.style.whiteSpace='nowrap';head.append(sanctionHead);const actionHead=document.createElement('th');actionHead.textContent=t('الإجراء','Action');head.append(actionHead);const names=new Map(staff.map(e=>[String(getEmployeeCode(e)),getEmployeeName(e)]));const render=()=>{body.replaceChildren();const q=search.value.trim().toLowerCase();const filtered=rows.filter(v=>(status.value==='all'||v.status===status.value)&&(!q||(v.code+' '+(names.get(v.code)||'')).toLowerCase().includes(q)));count.textContent=t('عدد الوقائع: ','Incidents: ')+filtered.length;if(!filtered.length){const empty=body.insertRow().insertCell();empty.colSpan=head.cells.length;empty.style.cssText='text-align:center;padding:24px;opacity:.75';empty.textContent=t('لا توجد وقائع مطابقة للفلتر الحالي','No incidents match the current filter');}for(const v of filtered){const clause=lmDisciplinaryCatalogue.find(x=>String(x.id)===String(v.clause)&&Number(x.group)===Number(v.group));const tr=body.insertRow();for(const val of [v.code,names.get(v.code),v.date,v.clause,clause?.ar,v.notes,({Pending:t('بانتظار المراجعة','Pending'),Approved:t('معتمد','Approved'),Executed:t('منفذ','Executed'),Rejected:t('مرفوض','Rejected'),Cancelled:t('ملغى','Cancelled')})[v.status]||v.status]){const td=tr.insertCell();td.textContent=String(val??'—');if(td.cellIndex===2||td.cellIndex===3||td.cellIndex===6)td.style.whiteSpace='nowrap';td.style.verticalAlign='middle';}const sanctionCell=tr.insertCell();sanctionCell.textContent=v.sanction||'—';sanctionCell.style.cssText='white-space:nowrap;vertical-align:middle;text-align:center';const cell=tr.insertCell();cell.style.cssText='white-space:nowrap;vertical-align:middle;text-align:center';if(v.status==='Pending'&&canApprove){const btn=document.createElement('button');btn.type='button';btn.className='portal-action-btn px-3 py-2 rounded-xl';btn.textContent=t('مراجعة','Review');btn.onclick=()=>lmOpenDisciplinaryReview(v,names.get(v.code),()=>reviewBtn.click());cell.append(btn);}else {cell.textContent='';if(v.status==='Approved'&&portalIsAdmin()){const btn=document.createElement('button');btn.type='button';btn.className='portal-ghost-btn px-3 py-2 rounded-xl';btn.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-width:112px;min-height:38px;padding:8px 12px;border-radius:10px;background:#b91c1c;color:#fff;border:1px solid #dc2626;white-space:nowrap;';btn.textContent=t('إلغاء الجزاء','Cancel sanction');btn.onclick=()=>lmCancelDisciplinary(v,()=>reviewBtn.click());cell.append(btn);}}}};status.onchange=render;search.oninput=render;render();}catch(e){if(reviewPanel.isConnected)reviewPanel.textContent=t('تعذر تحميل الوقائع: ','Unable to load incidents: ')+(e.code||e.message);}};
 const get=id=>document.getElementById('lm-disc-'+id),add=(el,v,label)=>{const o=document.createElement('option');o.value=v;o.textContent=label;el.append(o);};
 let chosen=null,employee=null;
 add(get('group'),'0',t('جميع التصنيفات','All categories'));groups.forEach((g,i)=>add(get('group'),String(i+1),g));get('date').value=essCairoDay(Date.now());add(get('dept'),'',t('جميع الإدارات','All departments'));[...new Set((scopedStaff||allEmployees).map(e=>lmV5ShiftDept(e)).filter(Boolean))].sort((a,b)=>a.localeCompare(b)).forEach(d=>add(get('dept'),d,d));
 const norm=v=>String(v||'').trim().toLowerCase().replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[أإآ]/g,'ا').replace(/\s+/g,' ');
 const closePicker=()=>{get('popup').hidden=true;get('search').setAttribute('aria-expanded','false');};
 const search=()=>{get('popup').hidden=false;get('search').setAttribute('aria-expanded','true');const q=employee?'':norm(get('search').value),host=get('options');host.replaceChildren();const dept=get('dept').value;const hits=(scopedStaff||allEmployees).filter(e=>(!dept||lmV5ShiftDept(e)===dept)&&(!q||norm(getEmployeeCode(e)).includes(q)||norm(getEmployeeName(e)).includes(q)));get('matches').textContent=hits.length+' '+t('موظف مطابق','matching employees');for(const e of hits){const btn=document.createElement('button');btn.type='button';btn.className='portal-ghost-btn block w-full text-start';btn.style.cssText='padding:8px 10px;border-radius:6px;margin:2px 0;white-space:normal';btn.textContent=String(getEmployeeCode(e))+' — '+getEmployeeName(e);btn.onclick=()=>{employee=e;get('search').value=btn.textContent;closePicker();host.replaceChildren();get('confirmed').textContent=t('تم اختيار الموظف: ','Selected employee: ')+btn.textContent;};host.append(btn);}};
 const fill=()=>{chosen=null;if(get('selection').open)get('selection').close();const host=get('table');host.replaceChildren();for(const x of lmDisciplinaryCatalogue.filter(x=>get('group').value==='0'||x.group===Number(get('group').value)).sort((a,b)=>parseInt(a.id)-parseInt(b.id)||a.id.localeCompare(b.id,'ar'))){const tr=document.createElement('tr');for(const v of [x.id,x.ar]){const td=document.createElement('td');td.textContent=v;tr.append(td);}for(const [i,v] of x.max.entries()){const td=document.createElement('td');td.textContent=v;if(x.merged)td.colSpan=4;else if(x.spans)td.colSpan=x.spans[i]||1;tr.append(td);}const td=document.createElement('td'),btn=document.createElement('button');btn.type='button';btn.className='portal-action-btn';btn.textContent=t('اختيار','Select');btn.onclick=async()=>{if(!employee){get('search').scrollIntoView({block:'center'});get('search').focus();return;}chosen=x;get('result').textContent=t('تم اختيار المخالفة: ','Selected offence: ')+x.id+' — '+x.ar;get('person').textContent=String(getEmployeeCode(employee))+' — '+getEmployeeName(employee);get('date').value=essCairoDay(Date.now());get('notes').value='';get('feedback').textContent='';get('selection').showModal();loadHistory(String(getEmployeeCode(employee)),x);};td.append(btn);tr.append(td);host.append(tr);}};
 const loadHistory=async(code,offence)=>{const host=get('history');host.textContent=t('جاري تحميل سجل المخالفات...','Loading incident history...');try{await lmPortalRequirePermission('disciplinary','view');const snap=await db.ref('disciplinary_incidents/'+code).once('value');if(!host.isConnected||chosen!==offence||String(getEmployeeCode(employee||{}))!==code)return;const rows=Object.values(snap.val()||{}).filter(v=>v&&String(v.clause)===String(offence.id)&&Number(v.group)===Number(offence.group));const approved=rows.filter(v=>v.status==='Approved'||v.status==='Executed'),pending=rows.filter(v=>v.status==='Pending');host.replaceChildren();const p=document.createElement('p');p.className='font-bold';p.textContent=t('السوابق المعتمدة لنفس البند: ','Approved prior incidents: ')+approved.length;host.append(p);const q=document.createElement('p');q.textContent=t('وقائع معلقة: ','Pending incidents: ')+pending.length;host.append(q);const n=document.createElement('p');n.textContent=t('ترتيب مبدئي عند الاعتماد: ','Provisional repetition on approval: ')+(approved.length+1);host.append(n);for(const v of rows.sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,10)){const line=document.createElement('p');line.className='text-sm mt-1';line.textContent=String(v.date||'—')+' — '+(v.status==='Pending'?t('بانتظار المراجعة','Pending'):v.status==='Approved'?t('معتمد','Approved'):v.status==='Executed'?t('منفذ','Executed'):String(v.status||'—'));host.append(line);}}catch(e){host.textContent=t('تعذر قراءة السوابق؛ لا يمكن تحديد التكرار الآن: ','History unavailable; repetition cannot be determined: ')+(e.code||e.message);}};
 get('close').onclick=()=>{if(!get('save').disabled)get('selection').close();};get('selection').addEventListener('cancel',e=>{if(get('save').disabled)e.preventDefault();});
 get('save').onclick=async()=>{const code=String(getEmployeeCode(employee||{})||''),date=get('date').value,notes=get('notes').value.trim(),offence=chosen;if(!/^\d+$/.test(code)||!offence||!date||date>essCairoDay(Date.now())||!notes){get('feedback').textContent=t('اختر الموظف والبند والتاريخ واكتب تفاصيل الواقعة','Select employee, clause, date and enter details');return;}const btn=get('save');btn.disabled=true;try{const access=await lmPortalRequirePermission('disciplinary','create');await lmPortalRequirePermission('disciplinary','create');await db.ref('disciplinary_incidents/'+code).push({code,clause:String(offence.id),group:Number(offence.group),date,notes,status:'Pending',actorUid:portalAuth.currentUser.uid,createdAt:firebase.database.ServerValue.TIMESTAMP});get('feedback').textContent=t('تم إرسال الواقعة للمراجعة','Incident submitted for review');get('notes').value='';await loadHistory(code,offence);}catch(e){get('feedback').textContent=t('تعذر الحفظ: ','Save failed: ')+(e.code||e.message);}finally{btn.disabled=false;}};
 get('search').oninput=()=>{employee=null;search();};get('search').onfocus=()=>{if(employee)get('search').select();search();};get('search').onclick=()=>{if(get('popup').hidden)search();};get('search').onkeydown=e=>{if(e.key==='Escape')closePicker();};get('picker').addEventListener('focusout',e=>{if(!get('picker').contains(e.relatedTarget))closePicker();});get('dept').onchange=()=>{employee=null;get('search').value='';get('confirmed').textContent='';closePicker();};get('group').onchange=fill;fill();
}

// Deployment retry: preserve existing application behavior.


/* Manager operational workspace: scoped, read-only until server approval rules are verified. */
async function lmManagerOperationalPage(page){
 const root=document.getElementById('hr-'+page+'-view');if(!root)return;
 const config={'leave-balances':['leave','leave_requests','أرصدة الإجازات','Leave balances'],permissions:['permissions','permission_requests','أرصدة الأذون','Permission balances'],missions:['missions','mission_requests','المأموريات المعتمدة','Approved missions']}[page];
 if(!config)return;
 const [module,path,ar,en]=config,uid=portalAuth.currentUser?.uid;
 root.innerHTML=hrFeatureShell(hrText(ar,en),'', '<div class="hr-panel" data-lm-manager-load>'+hrText('جاري التحميل...','Loading...')+'</div>');
 const host=root.querySelector('[data-lm-manager-load]');
 try{
 const access=await lmPortalRequirePermission(module,'view');
  const employees=await lmPortalScopeStaff(access);
  if(page==='leave-balances'&&!lmPortalHasPermission(lmPortalNavigationAccess,'employees')){
   const entries=Object.entries(employees);for(let i=0;i<entries.length;i+=12)await Promise.all(entries.slice(i,i+12).map(async ([code,emp])=>{
    const keys=['رصيد الاجازات','رصيد الإجازات','annual leave balance','hr_five_percent/enabled','hr_five_percent/workStatus'];await Promise.all(keys.map(async key=>{try{const v=(await db.ref(PORTAL_EMPLOYEE_COLLECTION+'/'+code+'/'+key).once('value')).val();if(v!=null){if(key.startsWith('hr_five_percent/'))(emp.hr_five_percent||(emp.hr_five_percent={}))[key.split('/')[1]]=v;else emp[key]=v;}}catch(e){}}));
   }));
  }
 const records=(await lmScopedRequestSnapshot(path,module)).val()||{};
 await lmPortalRequirePermission(module,'view');
 if(!host.isConnected||portalAuth.currentUser?.uid!==uid)return;
 const staff=Object.entries(employees).filter(([code,e])=>/^\d+$/.test(code)&&e&&typeof e==='object');
 const name=(code,e)=>getEmployeeName(e)||code;
 const requests=staff.flatMap(([code,e])=>Object.entries(records[code]||{}).filter(([,v])=>v&&typeof v==='object').map(([id,v])=>({code,e,id,v})));
 const pending=requests.filter(x=>['Pending','ManagerApproved'].includes(x.v.status||'Pending'));
 const t=hrText,esc=hrEscape;
 const table=(cols,rows)=>'<div class="overflow-x-auto"><table class="hr-feature-table w-full"><thead><tr>'+cols.map(v=>'<th>'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 host.innerHTML='<div class="flex flex-wrap gap-2 mb-4"><button class="portal-action-btn" data-main>'+esc(t(ar,en))+'</button><button class="portal-ghost-btn" data-pending>'+esc(t('الطلبات المعلقة','Pending requests'))+' ('+pending.length+')</button></div><div class="flex gap-3 mb-4"><input class="hr-feature-input" data-search placeholder="'+esc(t('بحث بالاسم أو الكود','Search name or code'))+'"><input class="hr-feature-input" type="month" data-month></div><div data-table></div>';
 const search=host.querySelector('[data-search]'),month=host.querySelector('[data-month]'),out=host.querySelector('[data-table]');
 month.value=essCairoDay(Date.now()).slice(0,7);month.hidden=page!=='permissions';
 let showPending=false;
 const match=(code,e)=>!search.value.trim()||(code+' '+name(code,e)).toLowerCase().includes(search.value.trim().toLowerCase());
 const fmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
 const draw=()=>{
 if(showPending||page==='missions'){
 const rows=(showPending?pending:requests.filter(x=>x.v.status==='Approved')).filter(x=>match(x.code,x.e));
 out.innerHTML=table([t('الكود','Code'),t('الموظف','Employee'),t('التاريخ','Date'),t('التفاصيل','Details'),t('الحالة','Status')],rows.map(({code,e,v})=>[code,name(code,e),v.date||[v.startDate,v.endDate].filter(Boolean).join(' — '),v.destination||v.notes||v.type||'—',lmBilingualStatus(v.status||'Pending')]));
 }else if(page==='leave-balances'){
 out.innerHTML=table([t('الكود','Code'),t('الموظف','Employee'),t('الرصيد','Balance'),t('المستهلك','Used'),t('المتبقي','Remaining')],staff.filter(([c,e])=>match(c,e)).map(([c,e])=>{const opening=lm3Num(lmBField(e,['رصيد الاجازات','رصيد الإجازات','annual leave balance']));const used=Object.values(records[c]||{}).reduce((n,v)=>n+(v?.status==='Approved'&&v.type!=='unpaid'?lmLeaveDays(v):0),0);const outside=e.hr_five_percent?.enabled&&e.hr_five_percent?.workStatus==='outside';return [c,name(c,e),outside?0:opening??'—',used,outside?0:opening===null?'—':Math.round((opening-used)*100)/100];}));
 }else{
 out.innerHTML='<p class="text-xs mb-3">'+esc(t('الاستهلاك الفعلي يحتاج مطابقة الحضور؛ المعروض حاليًا مدة الأذون المعتمدة فقط.','Actual usage requires attendance reconciliation; approved duration only is shown.'))+'</p>'+table([t('الكود','Code'),t('الموظف','Employee'),t('الرصيد','Allowance'),t('المدة المعتمدة','Approved duration'),t('المتبقي الفعلي','Actual remaining')],staff.filter(([c,e])=>match(c,e)).map(([c,e])=>{const n=Object.values(records[c]||{}).filter(v=>v?.status==='Approved'&&String(v.date||'').startsWith(month.value)).reduce((n,v)=>n+Math.max(0,Math.floor(Number(v.durationMins)||0)),0);return [c,name(c,e),'4:00',month.value?fmt(n):'—','—'];}));
 }
 };
 host.querySelector('[data-main]').onclick=()=>{showPending=false;draw();};host.querySelector('[data-pending]').onclick=()=>{showPending=true;draw();};search.oninput=draw;month.onchange=draw;draw();
 }catch(e){if(host.isConnected&&portalAuth.currentUser?.uid===uid)host.textContent=hrText('تعذر تحميل البيانات: ','Unable to load data: ')+(e.code||e.message);}
}
(function(){
 const previous=renderHRFeature;
 renderHRFeature=function(page){if(!portalIsAdmin()&&['leave-balances','permissions'].includes(page))return lmManagerOperationalPage(page);return previous(page);};
 const previousMission=lmMissionPage;
 lmMissionPage=function(){if(!portalIsAdmin())return lmManagerOperationalPage('missions');return previousMission();};
})();


/* Staff appraisal preview: no persisted scores until appraisal rules are deployed. */
async function lmManagerAppraisalPreview(){
 const root=document.getElementById('hr-appraisal-view');if(!root)return;
 const t=hrText,uid=portalAuth.currentUser?.uid;
 root.innerHTML=hrFeatureShell(t('تقييم الأداء','Performance appraisal'),t('اعتماد مدير الإدارة — المرحلة الأولى','Department manager approval — first stage'),'<div class="hr-panel" id="lm-manager-appraisal-host">'+t('جاري التحميل','Loading')+'</div>');
 const host=root.querySelector('#lm-manager-appraisal-host');
 try{
 const access=await lmPortalRequirePermission('appraisal','view');
  const staff=Object.entries(await lmPortalScopeStaff(access)).filter(([c,e])=>/^\d+$/.test(c)&&c!==String(access.code)&&e&&e.portalActive!==false&&!lm23IsArchived(e));
 await lmPortalRequirePermission('appraisal','view');
 if(!host.isConnected||portalAuth.currentUser?.uid!==uid)return;
 const criteria=[['جودة العمل','Quality',30],['الإنتاجية','Productivity',25],['الحضور والالتزام','Attendance',20],['التعاون والسلوك','Teamwork',15],['المبادرة والتطوير','Initiative',10]];
 const esc=hrEscape;
 host.innerHTML=`<section data-list><div class="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">${hrCard(t('الموظفون المستمرون','Active employees'),String(staff.length),t('داخل الإدارة','Within department'))}</div><label>${t('دورة التقييم','Review cycle')}<button type="button" class="hr-feature-input block mt-2" data-cycle></button></label><input data-search type="search" class="hr-feature-input w-full my-3" placeholder="${t('بحث بالكود أو الاسم','Search code or name')}"><div style="overflow:auto"><table class="hr-feature-table w-full"><thead><tr><th>${t('الكود','Code')}</th><th>${t('الموظف','Employee')}</th><th>${t('التقييم','Review')}</th></tr></thead><tbody data-rows></tbody></table></div><p data-count></p></section><section data-form hidden class="hr-panel" style="width:100%;min-width:0"><div class="flex justify-between items-center mb-4"><h2 data-name class="text-xl font-bold text-sky-300"></h2><button data-back class="portal-ghost-btn">${t('رجوع','Back')}</button></div><div class="flex gap-3 mb-4"><button type="button" data-history class="portal-action-btn">${t('السجل والتقييم السنوي','Annual appraisal record')}</button></div><div class="flex items-center justify-between gap-4 rounded-xl border border-sky-500/20 p-4 mb-4"><div><strong>${t('إجمالي التقييم','Overall score')}</strong><p data-progress></p></div><div id="lm-ma-score" style="min-width:190px;display:grid;justify-items:center"></div></div>${criteria.map(([ar,en,w],i)=>`<div class="mb-4"><div class="flex justify-between"><label>${t(ar,en)}</label><span>${w}%</span></div><div class="flex items-center gap-3 mt-2"><input type="range" min="0" max="100" value="0" data-slider="${i}" style="flex:1;accent-color:#38bdf8"><input type="number" min="0" max="100" step="1" data-score="${i}" class="hr-feature-input" style="width:76px" placeholder="—"></div><p data-value="${i}" class="text-xs opacity-70"></p></div>`).join('')}<label>${t('ملاحظات المدير','Manager notes')}<textarea class="hr-feature-input block w-full mt-2" rows="3"></textarea></label><button type="button" data-submit class="portal-action-btn mt-3">${t('اعتماد مدير الإدارة','Department manager approval')}</button><p data-result role="status"></p></section>`;
 const cycle=host.querySelector('[data-cycle]');const setCycle=v=>{cycle.value=v;cycle.textContent=new Date(Number(v.slice(0,4)),Number(v.slice(5,7))-1,1).toLocaleDateString(currentLang==='ar'?'ar-EG':'en-US',{month:'long',year:'numeric'})+' ▾';};setCycle(essCairoDay(Date.now()).slice(0,7));cycle.onclick=()=>lmPayMonthPickerOpen(cycle,cycle.value,setCycle);
 const form=host.querySelector('[data-form]'),list=host.querySelector('[data-list]'),select={value:''},submit=form.querySelector('[data-submit]'),result=form.querySelector('[data-result]');let busy=false;
 const inputs=[...form.querySelectorAll('[data-score]')],sliders=[...form.querySelectorAll('[data-slider]')];
 const score=()=>{const values=inputs.map(x=>x.value===''||!x.validity.valid?null:Number(x.value)),n=values.filter(v=>v!==null).length,total=lmAppraisalWeightedScore(values);host.querySelector('#lm-ma-score').innerHTML=lmSharedRateGauge(n?lmAppraisalWeightedScore(values.map(v=>v??0)):null,'lm-ma','PERFORMANCE','APPRAISAL').replace('max-width:116px;height:91px','max-width:190px;height:149px');form.querySelector('[data-progress]').textContent=n+'/5';values.forEach((v,i)=>form.querySelector('[data-value="'+i+'"]').textContent=(v===null?'—':(v*criteria[i][2]/100).toFixed(2))+' / '+criteria[i][2]);submit.disabled=busy||total===null||select.value===access.code;};
 inputs.forEach((x,i)=>x.oninput=()=>{if(x.value!==''&&x.validity.valid)sliders[i].value=x.value;score();});sliders.forEach((x,i)=>x.oninput=()=>{inputs[i].value=x.value;score();});
 const search=list.querySelector('[data-search]'),draw=()=>{const rows=list.querySelector('[data-rows]');rows.replaceChildren();const q=search.value.trim().toLowerCase(),matches=staff.filter(([c,e])=>!q||c.includes(q)||getEmployeeName(e).toLowerCase().includes(q));for(const [c,e] of matches){const tr=document.createElement('tr');for(const v of [c,getEmployeeName(e)]){const td=tr.insertCell();td.textContent=v;}const btn=document.createElement('button');btn.className='portal-action-btn';btn.textContent=t('تقييم','Review');btn.onclick=()=>{select.value=c;list.hidden=true;form.hidden=false;form.querySelector('[data-name]').textContent=getEmployeeName(e)+' — '+c;inputs.forEach(x=>x.value='');sliders.forEach(x=>x.value=0);form.querySelector('textarea').value='';result.textContent='';score();root.style.width='100%';host.style.width='100%';host.style.maxWidth='none';form.scrollIntoView({block:'start'});};tr.insertCell().append(btn);rows.append(tr);}list.querySelector('[data-count]').textContent=t('عدد النتائج: ','Results: ')+matches.length;};search.oninput=draw;draw();form.querySelector('[data-history]').onclick=()=>{if(busy||!select.value)return;form.hidden=true;lmAppraisalAnnualPreview(select.value,cycle.value.slice(0,4),form,staff.find(([c])=>c===select.value)?.[1]);};form.querySelector('[data-back]').onclick=()=>{if(busy)return;form.hidden=true;list.hidden=false;select.value='';};
 submit.onclick=async()=>{const code=select.value,month=cycle.value,values=[...form.querySelectorAll('[data-score]')].map(x=>x.value===''||!x.validity.valid?null:Number(x.value));if(!staff.some(([c])=>c===code)||!/^\d{4}-\d{2}$/.test(month)||code===access.code)return;const total=lmAppraisalWeightedScore(values);if(total===null)return;if(!await lmDialog(t('اعتماد الدرجات وإرسالها للمدير التجاري والفني؟','Approve scores and submit to the Commercial & Technical Director?'),true))return;busy=true;score();try{await lmPortalRequirePermission('appraisal','approve');if(portalAuth.currentUser?.uid!==uid)throw Error('ACCESS_DENIED');const row={status:'MANAGER_APPROVED',actorUid:uid,createdAt:firebase.database.ServerValue.TIMESTAMP,total,s0:values[0],s1:values[1],s2:values[2],s3:values[3],s4:values[4],notes:form.querySelector('textarea').value.slice(0,2000)};await db.ref('appraisal_manager_submissions/'+code+'/'+month).set(row);result.textContent=t('تم اعتماد المدير وإرسال التقييم للمراجعة','Manager approved; submitted for review');}catch(e){result.textContent=e.code||e.message;}finally{busy=false;score();}};
 }catch(e){if(host.isConnected)host.textContent=t('تعذر التحميل: ','Load failed: ')+(e.code||e.message);}
}
(function(){const original=lm8Appraisal;lm8Appraisal=function(){return portalIsAdmin()?original():lmPortalIsDirector(lmPortalNavigationAccess)&&lmPortalCompanyScope()?lmDirectorAppraisalWorkspace():lmManagerAppraisalPreview();};})();

async function lmManagerAttendancePage(){
 const root=document.getElementById('hr-attendance-view');if(!root)return;
 const t=hrText,esc=hrEscape,uid=portalAuth.currentUser?.uid;
 root.innerHTML=hrFeatureShell(t('الحضور والانصراف','Attendance'),'','<div class="hr-panel" data-manager-att>'+t('جاري التحميل','Loading')+'</div>');
 const host=root.querySelector('[data-manager-att]');
 try{
  const access=await lmPortalRequirePermission('attendance','view');
  const staff=Object.entries(await lmPortalScopeStaff(access)).filter(([c,e])=>/^\d+$/.test(c)&&e&&typeof e==='object');
 if(!host.isConnected||portalAuth.currentUser?.uid!==uid)return;
 host.innerHTML='<input class="hr-feature-input mb-3" data-search placeholder="'+t('بحث بالكود أو الاسم','Search code or name')+'"><div data-record hidden class="glass-card rounded-xl p-4 mb-4" tabindex="-1"></div><div data-list></div>';
 const list=host.querySelector('[data-list]'),record=host.querySelector('[data-record]'),search=host.querySelector('[data-search]');
 let request=0;const back=()=>{++request;record.hidden=true;list.hidden=false;search.hidden=false;search.focus();};
 const draw=()=>{list.replaceChildren();for(const [code,e] of staff.filter(([c,e])=>(c+' '+getEmployeeName(e)).toLowerCase().includes(search.value.toLowerCase()))){const row=document.createElement('div');row.className='flex justify-between items-center border-b border-slate-700/40 p-2';const name=document.createElement('span');name.textContent=code+' — '+getEmployeeName(e);const btn=document.createElement('button');btn.type='button';btn.className='portal-action-btn px-4 py-2 rounded-xl';btn.style.cssText='min-height:40px;padding:8px 16px;border-radius:12px;white-space:nowrap';btn.textContent=t('فتح السجل','Open record');btn.onclick=async(event)=>{event.preventDefault();event.stopPropagation();const seq=++request;record.hidden=false;list.hidden=true;search.hidden=true;record.textContent=t('جاري قراءة سجل الموظف ','Loading employee record ')+code;record.scrollIntoView({block:'nearest'});record.focus({preventScroll:true});try{await lmPortalRequirePermission('attendance','view');const data=(await db.ref('manager_attendance_results/'+code).once('value')).val();if(seq!==request||!host.isConnected||portalAuth.currentUser?.uid!==uid)return;record.innerHTML='<button type="button" data-close-record class="portal-ghost-btn px-4 py-2 rounded-xl" style="display:inline-flex;align-items:center;gap:8px;min-height:42px;padding:10px 18px;border-radius:12px;font-weight:600">'+'↩ '+t('رجوع لقائمة الموظفين','Back to employees')+'</button><h3 class="font-bold mt-4 mb-3">'+esc(name.textContent)+'</h3><div class="flex flex-wrap gap-3 mb-4" style="align-items:flex-end"><label>'+t('من تاريخ','From')+'<input type="date" data-from class="hr-feature-input w-full"></label><label>'+t('إلى تاريخ','To')+'<input type="date" data-to class="hr-feature-input w-full"></label><button type="button" data-reset class="portal-ghost-btn px-4 py-2 rounded-xl" style="display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:10px 18px;border-radius:12px;white-space:nowrap;font-weight:600">'+t('كل التواريخ','All dates')+'</button></div><p class="text-xs mb-3">'+t('آخر نتائج منشورة من محرك الحضور','Last published attendance engine results')+'</p><div data-results></div>';
 const from=record.querySelector('[data-from]'),to=record.querySelector('[data-to]'),results=record.querySelector('[data-results]');
 const today=essCairoDay(Date.now());from.value=today.slice(0,8)+'01';to.value=today;
 const statusLabel=v=>{const labels={SINGLE_PUNCH:'بصمة واحدة',REST:'راحة',LEAVE:'إجازة',HOLIDAY:'إجازة رسمية',CANCELLED:'إلغاء وردية',NO_PUNCH:'لا توجد بصمات',REVIEW:'ناقص للمراجعة',PENDING_REVIEW:'بانتظار المراجعة',WEEKLY_REST_OVERTIME:'عمل يوم راحة',HOLIDAY_OVERTIME:'عمل إجازة رسمية',REST_RECALL_OVERTIME:'استدعاء يوم راحة',NO_ACTIVE_SHIFT_PLAN:'لا توجد وردية محددة',SHIFT_D_POLICY_REQUIRED:'تحتاج مراجعة الوردية'};return currentLang==='ar'?(labels[v]||(/^CALCULATED_[ABCD]$/.test(v)?'مكتمل':v)):v;};
 const punchTime=(stamp,day)=>{const m=String(stamp||'').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);if(!m)return '—';return m[2]+':'+m[3]+(m[1]!==day?' ('+m[1]+')':'');};
 const render=()=>{if(from.value&&to.value&&from.value>to.value){results.textContent=t('تاريخ البداية يجب ألا يتجاوز النهاية','Start date must not exceed end date');return;}const rows=Object.entries(data||{}).filter(([d])=>(!from.value||d>=from.value)&&(!to.value||d<=to.value)).sort(([a],[b])=>a.localeCompare(b));results.innerHTML=rows.length?'<div class="overflow-x-auto"><table class="hr-feature-table w-full"><thead><tr>'+['التاريخ','الوردية','الحضور','الانصراف','الساعات','إضافي نهاري','إضافي ليلي','إضافي راحة','الحالة'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([d,x])=>'<tr>'+[d,x.shift,punchTime(x.entry,d),punchTime(x.exit,d),x.hours,x.dayOt,x.nightOt,x.restOt,statusLabel(x.status)].map(v=>'<td>'+esc(String(v??'—'))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':t('لا توجد نتائج منشورة للفترة المحددة','No published results for selected period');};
 from.onchange=to.onchange=render;record.querySelector('[data-reset]').onclick=()=>{from.value=to.value='';render();};record.querySelector('[data-close-record]').onclick=back;render();
 }catch(e){if(seq===request){record.textContent=t('تعذر قراءة السجل: ','Unable to read record: ')+(e.code||e.message);const close=document.createElement('button');close.type='button';close.className='portal-ghost-btn';close.textContent=t('رجوع','Back');close.onclick=back;record.append(close);}}};row.append(name,btn);list.append(row);}};
 search.oninput=draw;draw();
 }catch(e){if(host.isConnected)host.textContent=t('تعذر التحميل: ','Load failed: ')+(e.code||e.message);}
}
(function(){const original=renderHRFeature;renderHRFeature=function(page){if(page==='attendance'&&!portalIsAdmin())return lmManagerAttendancePage();return original(page);};})();

async function lmPublishManagerAttendance(){
 if(!portalIsAdmin())throw Error('ADMIN_REQUIRED');
 const evidence={};for(const row of lmAttSharedEvidence(lmAttWorkspace.rows||[])){(evidence[row.code]||={})[row.date]={punches:row.punches};}
   const projection={};
   for(const x of lmAttWorkHourRows(lmAttWorkspace.rows,lmAttHolidayRanges)){
    if(!/^\d+$/.test(x.code))continue;
    const punches=evidence[x.code]?.[x.date]?.punches||[];
    (projection[x.code]||={})[x.date]={shift:x.shift,status:x.status,hours:x.hours,ot:x.ot,dayOt:x.dayOt,nightOt:x.nightOt,restOt:x.restOt,entry:punches[0]?.stamp||'',exit:punches.length>1?punches[punches.length-1].stamp:'',publishedAt:Date.now()};
   }
   await db.ref('manager_attendance_results').set(projection);
 try{await lmMilkPublishSources(projection);}catch(e){console.warn('Milk incentive projection not published',e.code||e.message);}
 const count=Object.keys(projection).length;const el=document.getElementById('lm-att-count');if(el)el.dataset.managerPublished=String(count);return count;
}

(function(){const original=lmDisciplinaryPage;lmDisciplinaryPage=async function(){
 if(portalIsAdmin())return original();
 const root=document.getElementById('hr-disciplinary-view');if(!root)return;
 const uid=portalAuth.currentUser?.uid;root.textContent=hrText('جاري التحميل','Loading');
 try{const access=await lmPortalRequirePermission('disciplinary','view');
 const staff=Object.entries(await lmPortalScopeStaff(access)).filter(([c,e])=>/^\d+$/.test(c)&&e&&typeof e==='object').map(([c,e])=>({...e,code:c}));
 await lmPortalRequirePermission('disciplinary','view');if(!root.isConnected||portalAuth.currentUser?.uid!==uid)return;original(staff);
 }catch(e){root.textContent=hrText('تعذر التحميل: ','Load failed: ')+(e.code||e.message);}
};})();

/* Employee 360: account-scoped, read-only operational results. One employee per request. */
const LM_PROFILE_SECTIONS={financial:'payroll',attendance:'attendance',leaves:'leave',performance:'appraisal',disciplinary:'disciplinary',loans:'service-center'};
function lmProfileCanView(section){return portalIsAdmin()||(lmPortalHasPermission(lmPortalNavigationAccess,'employees','view')&&lmPortalHasPermission(lmPortalNavigationAccess,LM_PROFILE_SECTIONS[section],'view'));}
function lmProfileDate(v){if(typeof v==='number'&&Number.isFinite(v)&&v>0){try{return essCairoDay(v);}catch(e){return '';}}return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))?v:'';}
function lmProfileMonth(v){return typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v);}
function lmProfileMoney(v){const n=lm3Num(v);return n===null?'—':lm3Money(n);}
function lmProfileStatus(v){const t=hrText,m={Pending:t('قيد الانتظار','Pending'),Approved:t('معتمد','Approved'),Rejected:t('مرفوض','Rejected'),Executed:t('منفذ','Executed'),Cancelled:t('ملغى','Cancelled'),MANAGER_APPROVED:t('اعتماد مدير الإدارة','Manager approved'),APPROVED:t('معتمد نهائياً','Final approved')};return m[v]||v||'—';}
function lmProfileAttendanceStatus(v){const t=hrText;const m={SINGLE_PUNCH:t('بصمة واحدة','Single punch'),REST:t('راحة','Rest'),LEAVE:t('إجازة','Leave'),HOLIDAY:t('إجازة رسمية','Holiday'),CANCELLED:t('إلغاء وردية','Cancelled shift'),NO_PUNCH:t('لا توجد بصمات','No punches'),REVIEW:t('ناقص للمراجعة','Needs review'),PENDING_REVIEW:t('بانتظار المراجعة','Pending review'),WEEKLY_REST_OVERTIME:t('عمل يوم راحة','Rest-day work'),HOLIDAY_OVERTIME:t('عمل إجازة رسمية','Holiday work'),REST_RECALL_OVERTIME:t('استدعاء يوم راحة','Rest-day recall'),NO_ACTIVE_SHIFT_PLAN:t('لا توجد وردية محددة','No shift plan'),SHIFT_D_POLICY_REQUIRED:t('تحتاج مراجعة الوردية','Shift review')};return m[v]||(/^CALCULATED_[ABCD]$/.test(v||'')?t('مكتمل','Complete'):v||'—');}
function lmProfilePunchTime(stamp,day){const m=String(stamp||'').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/);return m?m[2]+':'+m[3]+(m[1]!==day?' ('+m[1]+')':''):'—';}
function lmProfileRecords(data,code){return Object.entries(data||{}).filter(([id,v])=>v&&typeof v==='object'&&!Array.isArray(v)&&(v.code==null||String(v.code)===String(code)));}
async function lmProfileRead(section,code,read,detailsAllowed=false){
 if(!/^\d+$/.test(code))throw Error('INVALID_EMPLOYEE_CODE');
 const paths={attendance:'manager_attendance_results',leaves:'leave_requests',disciplinary:'disciplinary_incidents',loans:'loan_requests'};
 if(paths[section])return {records:await read(paths[section]+'/'+code)};
 if(section==='performance'){const [manager,final]=await Promise.all([read('appraisal_manager_submissions/'+code),read('appraisal_monthly/'+code)]);return {manager,final};}
 if(section==='financial'){
  const published=await read('payroll_published/'+code),details={};let detailsUnavailable=false;
  if(detailsAllowed){
   // Only published cycles; use the frozen final revision, never a working draft or a whole-company read.
   const months=Object.keys(published||{}).filter(lmProfileMonth);
   for(let i=0;i<months.length;i+=5)await Promise.all(months.slice(i,i+5).map(async month=>{
    try{const final=await read('payroll_cycle_final/'+month);
    if(!final||!(/^[A-Za-z0-9_-]{8,64}$/.test(final.batch||'')))return;
    const row=await read('payroll_cycle_drafts/'+month+'/'+final.batch+'/rows/'+code)||await read('payroll_cycle_sources/'+month+'/rows/'+code);
    if(row&&row.input?.gross===published[month]?.gross&&row.calc?.net===published[month]?.net)details[month]=row;
    }catch(e){if(e.message==='STALE_PROFILE')throw e;detailsUnavailable=true;}
   }));
  }
  return {published,details,detailsUnavailable};
 }
 throw Error('UNKNOWN_PROFILE_SECTION');
}
function lmProfileModel(section,emp,data){
 const t=hrText,code=String(getEmployeeCode(emp)),r={cards:[],headers:[],rows:[],note:'',annual:[],breakdowns:{}};const add=(date,cells,end=date)=>r.rows.push({date:date||'',end:end||date||'',cells});
 if(section==='financial'){
  const gross=lm3Salary(emp)??lm3Num(lmBField(emp,['grossSalary'])),ins=lm3Num(lmBField(emp,['أجر الاشتراك التأميني','insuranceContributionWage','insuranceWage','insuredWage']));
  r.cards=[[t('الأجر الشامل المسجل','Recorded gross wage'),lmProfileMoney(gross)],[t('أجر الاشتراك المسجل','Recorded insured wage'),lmProfileMoney(ins)]];
  if(emp.financial&&typeof emp.financial==='object'&&!Array.isArray(emp.financial))for(const [key,value] of Object.entries(emp.financial)){if(value==null||typeof value==='object'||!lmExportSafeField(key))continue;r.cards.push([t('الملف: ','Profile: ')+key,lmIsSalaryKey(key)?lmSalaryDisplay(value):String(value)]);}
  r.headers=[t('الدورة','Cycle'),t('الشامل المنشور','Published gross'),t('الصافي المنشور','Published net'),t('الإضافي','Overtime'),t('الحافز','Bonus'),t('الاستقطاعات','Deductions'),t('قسط السلفة','Loan deduction'),t('الجزاءات','Penalties')];
  for(const [month,v] of lmProfileRecords(data.published,code).filter(([m])=>lmProfileMonth(m))){const d=data.details?.[month];add(month+'-01',[month,lmProfileMoney(v.gross),lmProfileMoney(v.net),lmProfileMoney(d?.input?.overtime),lmProfileMoney(d?.input?.bonus),lmProfileMoney(d?.calc?.deductions),lmProfileMoney(d?.input?.loan),lmProfileMoney(d?.input?.penalty)],month+'-'+String(new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate()).padStart(2,'0'));}
  for(const [month,d] of Object.entries(data.details||{})){
   if(!data.published?.[month]||!lmProfileMonth(month))continue;
   const inputs=[['gross','الأجر الشامل','Gross wage'],['insurance','أجر الاشتراك','Insured wage'],['phone','بدل الاتصال','Phone'],['transport','بدل الانتقال','Transport'],['glasses','النظارة','Glasses'],['bonus','الحافز','Bonus'],['meal','الوجبة','Meal'],['overtime','الإضافي','Overtime'],['other','استحقاقات أخرى','Other earnings'],['penalty','الجزاء','Penalty'],['loan','قسط السلفة','Loan'],['medical','الطبي','Medical'],['absence','الغياب','Absence'],['lateness','التأخير','Lateness']];
   const calc=[['earning','إجمالي الاستحقاقات','Total earnings'],['deductions','إجمالي الاستقطاعات','Total deductions'],['insuranceEmployee','تأمينات الموظف','Employee insurance'],['employerInsurance','تأمينات صاحب العمل','Employer insurance'],['tax','الضريبة','Tax'],['martyrs','الشهداء','Martyrs'],['net','الصافي','Net']];
   r.breakdowns[month]=[...inputs.map(([k,a,b])=>[t(a,b),lmProfileMoney(d.input?.[k])]),...calc.map(([k,a,b])=>[t(a,b),lmProfileMoney(d.calc?.[k])])];
  }
  r.note=t('السجل من المرتبات المنشورة فقط. التفاصيل غير المسجلة في الدورة المعتمدة تظهر —، ولا تُعرض مسودات الحساب.','Published payroll only. Missing finalized details are shown as —; no working drafts.');
  if(data.detailsUnavailable)r.note+=' '+t('تعذر قراءة بعض التفاصيل المعتمدة.','Some finalized details could not be read.');
 }else if(section==='attendance'){
  r.headers=[t('التاريخ','Date'),t('الوردية','Shift'),t('الحضور','Check-in'),t('الانصراف','Check-out'),t('الساعات','Hours'),t('إضافي نهاري','Day OT'),t('إضافي ليلي','Night OT'),t('إضافي راحة','Rest OT'),t('الحالة','Status')];
  for(const [date,v] of lmProfileRecords(data.records,code).filter(([date])=>lmProfileDate(date)))add(date,[date,v.shift,lmProfilePunchTime(v.entry,date),lmProfilePunchTime(v.exit,date),v.hours,v.dayOt,v.nightOt,v.restOt,lmProfileAttendanceStatus(v.status)]);
  r.note=t('نتائج محرك الحضور المنشورة كما هي؛ لا تُعاد حساب البصمات داخل الملف.','Published attendance engine results; punches are not recalculated in the profile.');
 }else if(section==='leaves'){
  const records=Object.fromEntries(lmProfileRecords(data.records,code)),b=lmDirectorBalance(emp,records);
  r.cards=[[t('الرصيد المسجل','Recorded balance'),b.opening],[t('المستهلك المعتمد','Approved used'),b.used],[t('المتبقي','Remaining'),b.remaining]];
  r.headers=[t('النوع','Type'),t('من','From'),t('إلى','To'),t('الأيام','Days'),t('الحالة','Status'),t('الملاحظات','Notes')];
  for(const v of Object.values(records)){const start=lmProfileDate(v.startDate),end=lmProfileDate(v.endDate);add(start,[lmBilingualLeaveType(v.type),start||'—',end||'—',start&&end&&end>=start?lmLeaveDays(v):'—',lmProfileStatus(v.status),v.notes],end);}
  r.note=t('الأرصدة حسب المحرك الحالي وكافة الطلبات المعتمدة؛ الإجازات بدون أجر لا تخصم من الرصيد. الفلتر يخص سجل الطلبات فقط.','Current balance engine and all approved requests; unpaid leave is excluded from usage. Filter applies to request history only.');
 }else if(section==='disciplinary'){
  const rows=lmProfileRecords(data.records,code).map(([,v])=>v);
  r.cards=[[t('إجمالي الوقائع','Total incidents'),rows.length],[t('بانتظار المراجعة','Pending'),rows.filter(v=>v.status==='Pending').length],[t('معتمدة أو منفذة','Approved or executed'),rows.filter(v=>['Approved','Executed'].includes(v.status)).length]];
  r.headers=[t('التاريخ','Date'),t('البند','Clause'),t('المخالفة','Offence'),t('التفاصيل','Details'),t('الحالة','Status'),t('التكرار المعتمد','Approved repetition'),t('الجزاء المعتمد','Approved sanction')];
  for(const v of rows){const clause=lmDisciplinaryCatalogue.find(x=>String(x.id)===String(v.clause)&&Number(x.group)===Number(v.group));add(lmProfileDate(v.date),[v.date,v.clause,currentLang==='ar'?clause?.ar:clause?.en,v.notes,lmProfileStatus(v.status),v.repetition,v.sanction]);}
 }else if(section==='loans'){
  r.headers=[t('تاريخ الطلب','Requested on'),t('المبلغ المطلوب','Requested amount'),t('المدة (شهر)','Months'),t('القسط المسجل','Recorded installment'),t('بداية السداد','Repayment start'),t('نهاية السداد','Repayment end'),t('المتبقي المسجل','Recorded outstanding'),t('الحالة','Status'),t('السبب','Reason')];
  const rows=lmProfileRecords(data.records,code).map(([,v])=>v);
  r.cards=[[t('عدد الطلبات','Requests'),rows.length],[t('طلبات معتمدة','Approved requests'),rows.filter(v=>v.status==='Approved').length],[t('طلبات معلقة','Pending requests'),rows.filter(v=>v.status==='Pending').length]];
  for(const v of rows){const date=lmProfileDate(v.timestamp)||lmProfileDate(v.createdAt)||lmProfileDate(v.date),start=lmProfileDate(v.startDate),end=lmProfileDate(v.endDate);add(date,[date||'—',lmProfileMoney(v.amount),v.months??v.installments,v.installment==null?'—':lmProfileMoney(v.installment),start||'—',end||'—',lmProfileMoney(v.remainingAmount),lmProfileStatus(v.status),v.reason??v.notes]);}
  r.note=t('المصدر طلبات ESS. اعتماد الطلب لا يعني صرفه أو سداد أقساطه. تواريخ السداد والمتبقي تظهر فقط عند وجودها مسجلة.','Source: ESS requests. Approval does not prove disbursement or repayment. Repayment dates and outstanding amount appear only when recorded.');
 }else if(section==='performance'){
  const manager=Object.fromEntries(lmProfileRecords(data.manager,code)),final=Object.fromEntries(lmProfileRecords(data.final,code)),years={};
  r.headers=[t('الشهر','Month'),t('تقييم مدير الإدارة','Manager score'),t('التقييم الشهري المعتمد','Approved monthly score'),t('حالة التقييم','Status'),t('ملاحظات المدير','Manager notes')];
  for(const month of [...new Set([...Object.keys(manager),...Object.keys(final)])].filter(lmProfileMonth)){
   const m=manager[month],f=final[month],managerScore=m?.status==='MANAGER_APPROVED'&&Number.isFinite(m.total)?m.total:null,finalScore=f?.status==='APPROVED'&&Number.isFinite(f.total)?f.total:null;
   if(managerScore===null&&finalScore===null)continue;
   const y=years[month.slice(0,4)]||={manager:0,final:[]};if(managerScore!==null)y.manager++;if(finalScore!==null)y.final.push(finalScore);
   add(month+'-01',[month,managerScore,finalScore,finalScore!==null?t('معتمد شهرياً','Monthly approved'):t('بانتظار الاعتماد النهائي','Awaiting final approval'),m?.notes],month+'-'+String(new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate()).padStart(2,'0'));
  }
  r.annual=Object.entries(years).sort(([a],[b])=>b.localeCompare(a)).map(([year,v])=>[year,v.manager,v.final.length,v.final.length?(v.final.reduce((a,b)=>a+b,0)/v.final.length).toFixed(2):'—']);
  r.note=t('الملخص السنوي يعرض متوسط الأشهر المعتمدة إن وجدت، وليس تقييماً سنوياً نهائياً. لم يتم حفظ اعتماد سنوي في المصدر الحالي.','Annual summary averages approved months only; it is not a final annual appraisal. No annual approval is stored by the current source.');
 }
 r.rows.sort((a,b)=>b.date.localeCompare(a.date));return r;
}
function lmProfileFilteredRows(rows,from,to){return rows.filter(r=>(!from&&!to)||r.date&&(!from||r.end>=from)&&(!to||r.date<=to));}
function lmProfilePaint(host,section,model){
 const t=hrText;host.replaceChildren();host.classList.add('fahd-record-content');if(host.id==='fahd-financial'){host.classList.remove('fahd-summary','fahd-empty');}
 if(model.cards.length){const cards=lm24El('div','fahd-summary mb-4');for(const [label,value] of model.cards){const tile=lm24El('div','fahd-tile');tile.append(lm24El('span','',label),lm24El('strong','',String(value??'—')));cards.append(tile);}host.append(cards);}
 if(model.note)host.append(lm24El('p','text-sm text-slate-400 mb-3',model.note));
 const filters=lm24El('div','flex flex-wrap gap-3 items-end mb-3'),from=lm24El('input','hr-feature-input'),to=lm24El('input','hr-feature-input'),table=lm24El('div','overflow-x-auto'),status=lm24El('p','text-sm');
 for(const [label,input] of [[t('من تاريخ','From date'),from],[t('إلى تاريخ','To date'),to]]){input.type='date';const l=lm24El('label','flex flex-col gap-1');l.append(lm24El('span','text-xs text-slate-400',label),input);filters.append(l);}
 if(section==='attendance'){const today=essCairoDay(Date.now());from.value=today.slice(0,8)+'01';to.value=today;}
 const reset=lm24El('button','portal-ghost-btn px-3 py-2',t('عرض الكل','Show all'));reset.type='button';filters.append(reset);host.append(filters,status,table);
 const draw=()=>{table.replaceChildren();if(from.value&&to.value&&from.value>to.value){status.textContent=t('تاريخ البداية يجب ألا يتجاوز النهاية','Start date cannot exceed end date');return;}status.textContent='';lmDirectorTable(table,model.headers,lmProfileFilteredRows(model.rows,from.value,to.value).map(x=>x.cells));};
 from.onchange=to.onchange=draw;reset.onclick=()=>{from.value=to.value='';draw();};draw();
 if(section==='financial'&&Object.keys(model.breakdowns).length){
  const label=lm24El('label','flex flex-wrap items-center gap-3 mt-5 mb-3'),select=lm24El('select','hr-feature-input'),detail=lm24El('div','fahd-summary');label.append(lm24El('span','font-bold text-sky-300',t('تفاصيل الدورة المعتمدة','Finalized cycle details')),select);
  for(const month of Object.keys(model.breakdowns).sort().reverse()){const option=lm24El('option','',month);option.value=month;select.append(option);}
  const render=()=>{detail.replaceChildren();for(const [label,value] of model.breakdowns[select.value]||[]){const tile=lm24El('div','fahd-tile');tile.append(lm24El('span','',label),lm24El('strong','',value));detail.append(tile);}};
  select.onchange=render;host.append(label,detail);render();
 }
 if(section==='performance'&&model.annual.length){host.append(lm24El('h3','font-bold text-sky-300 mt-5 mb-2',t('ملخص الأشهر حسب السنة','Monthly summary by year')));const annual=lm24El('div','overflow-x-auto');lmDirectorTable(annual,[t('السنة','Year'),t('تقييمات المدير','Manager scores'),t('الأشهر المعتمدة','Approved months'),t('متوسط المعتمد (استرشادي)','Approved average (informational)')],model.annual);host.append(annual);}
}
async function lmProfileLoad(section,emp,binding,host,isCurrent){
 const code=String(getEmployeeCode(emp)),module=LM_PROFILE_SECTIONS[section];if(!isCurrent()||!lmProfileCanView(section))return false;
 host.textContent=hrText('جاري تحميل السجل...','Loading record...');
 try{
  await lmPortalRequirePermission('employees','view');await lmPortalRequirePermission(module,'view');if(!isCurrent())return false;
  const read=async path=>{if(!isCurrent())throw Error('STALE_PROFILE');return (await db.ref(path).once('value')).val();};
  const detailsAllowed=section==='financial'&&(portalIsAdmin()||lmPortalHasPermission(lmPortalNavigationAccess,'payroll-cycle','view'));
  const data=await lmProfileRead(section,code,read,detailsAllowed);if(!isCurrent())return false;
  await lmPortalRequirePermission('employees','view');await lmPortalRequirePermission(module,'view');if(!isCurrent()||!lmProfileCanView(section))return false;
  lmProfilePaint(host,section,lmProfileModel(section,emp,data));return true;
 }catch(e){if(isCurrent())host.textContent=hrText('تعذر قراءة السجل: ','Unable to read record: ')+(e.code||e.message);return false;}
}
function lmProfileMountSections(emp,root,tabs,base){
 const binding=fahdEditing,uid=portalAuth.currentUser?.uid;
 for(const [key,module] of Object.entries(LM_PROFILE_SECTIONS)){
  let btn=Array.from(tabs.children).find(b=>fahdTabKey(b)===key),pane=document.getElementById('fahd-tab-'+key);
  if(!btn){btn=document.createElement('button');btn.type='button';btn.id='fahd-'+(key==='disciplinary'?'disciplinary':key)+'-button';btn.dataset.profileTab=key;btn.textContent=hrText(...FAHD_TAB_NAMES[key]);tabs.append(btn);}
  if(!pane){pane=document.createElement('section');pane.id='fahd-tab-'+key;pane.className='fahd-pane';base.parentElement.append(pane);}
  btn.dataset.profileTab=key;btn.hidden=!lmProfileCanView(key);btn.style.display=btn.hidden?'none':'';pane.hidden=true;
  const host=key==='financial'?document.getElementById('fahd-financial'):pane;
  if(!host)throw Error('PROFILE_SECTION_MISSING');
  if(key!=='financial'||btn.hidden)host.replaceChildren();
  // The original profile renderer has already populated the current financial summary from this employee.
  // On first opening the section, replace it with the publication-backed result.
  let seq=0;
  btn.onclick=async()=>{
   if(!lmProfileCanView(key)||!fahdCurrentBinding(binding))return;
   if(fahdHasUnsavedChanges()&&!window.fahdNavigationApproved){fahdGuardNavigation(()=>btn.click());return;}
   fahdTab(key,btn);
   const token=++seq,isCurrent=()=>token===seq&&host.isConnected!==false&&portalAuth.currentUser?.uid===uid&&fahdCurrentBinding(binding);
   await lmProfileLoad(key,emp,binding,host,isCurrent);
  };
 }
}
/* Employee 360: read the canonical disciplinary incident register, never duplicate records. */
(function(){
 const original=fahdRender;
 fahdRender=function(emp){
  const root=document.getElementById('fahd1-native');
  if(!root||!emp||activeEmployeeCode===null||String(getEmployeeCode(emp))!==String(activeEmployeeCode))return false;
  delete root.dataset.renderedCode;
  try{
   original(emp);
   const tabs=root.querySelector('.fahd-tabs'),base=root.querySelector('.fahd-pane');
   if(!tabs||!base)throw Error('PROFILE_TABS_MISSING');
   lmProfileMountSections(emp,root,tabs,base);
   root.dataset.renderedCode=String(getEmployeeCode(emp));
   return true;
  }catch(e){
   console.error('Employee profile render failed',e);
   delete root.dataset.renderedCode;fahdEditing=null;fahdIsEditing=false;
   for(const id of ['fahd-fields','fahd-summary','fahd-financial','fahd-tab-attendance','fahd-tab-leaves','fahd-tab-performance','fahd-tab-disciplinary','fahd-tab-loans','lm22-service-panel','fahd-name','fahd-identity','fahd-code'])document.getElementById(id)?.replaceChildren();
   backToEmployeesList();
   showToast(hrText('تعذر عرض الملف كاملاً؛ تم إغلاقه لمنع خلط البيانات. أعد فتح الموظف.','Profile was closed to prevent mixed data. Reopen the employee.'),true);
   return false;
  }
 };
})();

function lmDisciplinaryCycleForDate(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('INVALID_INCIDENT_DATE');
 const month=date.slice(0,7),startDay=lmSafeCycleSettings().startDay;
 const current=LactoPayrollCycle.cycle(month,startDay);
 if(date>=current.start&&date<current.endExclusive)return current;
 const [y,m]=month.split('-').map(Number);
 const next=new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
 const period=LactoPayrollCycle.cycle(next,startDay);
 if(date<period.start||date>=period.endExclusive)throw Error('INVALID_INCIDENT_CYCLE');
 return period;
}
function lmDisciplinaryCycleHistory(items,v,period){
 return Object.values(items||{}).filter(x=>x&&String(x.id)!==String(v.id)&&String(x.clause)===String(v.clause)&&Number(x.group)===Number(v.group)&&['Approved','Executed'].includes(x.status)&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&x.date>=period.start&&x.date<period.endExclusive&&x.date<=v.date);
}
async function lmOpenDisciplinaryReview(v,name,refresh){
 const t=hrText;let period;try{period=lmDisciplinaryCycleForDate(v.date);await lmPortalRequirePermission('disciplinary','approve');}catch(e){showToast(t('لا توجد صلاحية اعتماد','Approval permission required'),true);return;}
 const dialog=document.createElement('dialog');dialog.className='glass-card rounded-xl p-5';dialog.style.cssText='position:fixed;inset:0;margin:auto;width:min(560px,92vw);max-height:85vh;overflow:auto;background:var(--panel-bg,#101b30);color:inherit;border:1px solid #24547c';
 const make=(tag,txt)=>{const el=document.createElement(tag);el.textContent=txt;dialog.append(el);return el;};
 make('h2',t('مراجعة الواقعة','Incident review')).className='text-xl font-bold mb-3';make('p',v.code+' — '+(name||''));const clause=lmDisciplinaryCatalogue.find(x=>String(x.id)===String(v.clause)&&Number(x.group)===Number(v.group));make('p',v.date+' — '+v.clause+' — '+(clause?.ar||''));make('p',v.notes||'').className='mb-3';
 const history=make('p',t('جاري تحميل السوابق...','Loading history...'));make('p',t('التكرار محسوب داخل دورة المرتبات حسب الوقائع المعتمدة لنفس البند.','Repetition is calculated from approved incidents in the payroll cycle.'));
 const rep=document.createElement('select');rep.className='hr-feature-input block w-full';for(let i=1;i<=4;i++){const o=document.createElement('option');o.value=i;o.textContent=t('التكرار ','Repetition ')+i;rep.append(o);}dialog.append(rep);
 const sanction=make('p','');sanction.className='font-bold my-3';const update=()=>{let n=Number(rep.value)-1;let value='';if(clause?.merged)value=clause.max[0];else if(clause?.spans){let p=0;for(let j=0;j<clause.max.length;j++){p+=clause.spans[j]||1;if(n<p){value=clause.max[j];break;}}}else value=clause?.max?.[n];sanction.textContent=value||'—';return value;};rep.disabled=true;rep.onchange=update;update();
 make('label',t('سبب القرار وسند الإثبات (إقرار العامل أو شواهد ودلائل وقرائن أو تحقيق بحسب الحالة)','Decision reason and evidence (admission, supporting evidence or investigation as applicable)'));const reason=document.createElement('textarea');reason.className='hr-feature-input block w-full';reason.maxLength=1000;dialog.append(reason);const feedback=make('p','');feedback.setAttribute('aria-live','polite');
 const buttons=document.createElement('div');buttons.className='flex flex-wrap gap-2 mt-4';dialog.append(buttons);let busy=false,ready=false;const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='portal-action-btn px-4 py-2 rounded-xl';b.textContent=label;b.onclick=fn;buttons.append(b);return b;};
 const decide=async(status)=>{if(busy||!ready)return;const why=reason.value.trim(),value=update();if(!why||(status==='Approved'&&(!value||value==='—'||value==='-'))){feedback.textContent=t('استكمل سبب القرار والجزاء الصحيح','Complete decision reason and valid sanction');return;}busy=true;approve.disabled=reject.disabled=close.disabled=true;try{const access=await lmPortalRequirePermission('disciplinary','approve');const ref=db.ref('disciplinary_incidents/'+v.code+'/'+v.id);const live=(await ref.once('value')).val();if(live?.status!=='Pending')throw Error(t('تمت مراجعة الواقعة بالفعل','Incident already reviewed'));await lmPortalRequirePermission('disciplinary','approve');if(status==='Approved'){const latest=lmDisciplinaryCycleHistory((await db.ref('disciplinary_incidents/'+v.code).once('value')).val(),v,period);if(Math.min(4,latest.length+1)!==Number(rep.value))throw Error(t('تغيرت السوابق؛ أغلق المراجعة وأعد فتحها','History changed; reopen review'));}const patch={status,reviewUid:access.uid,reviewAt:firebase.database.ServerValue.TIMESTAMP,reviewReason:why};if(status==='Approved'){patch.sanction=value;patch.repetition=Number(rep.value);}await ref.update(patch);dialog.close();refresh();}catch(e){feedback.textContent=t('تعذر حفظ القرار: ','Decision failed: ')+(e.code||e.message);}finally{busy=false;approve.disabled=reject.disabled=close.disabled=false;}};
 const approve=button(t('اعتماد الجزاء','Approve sanction'),()=>decide('Approved')),reject=button(t('رفض الواقعة','Reject incident'),()=>decide('Rejected')),close=button(t('إغلاق','Close'),()=>dialog.close());approve.disabled=reject.disabled=true;dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();
 try{const rows=lmDisciplinaryCycleHistory((await db.ref('disciplinary_incidents/'+v.code).once('value')).val(),v,period);history.textContent=t('السوابق المعتمدة لنفس البند داخل دورة المرتبات: ','Approved prior incidents in payroll cycle: ')+rows.length+' ('+period.start+' — '+period.lastAttendanceDate+')';for(const x of rows){const p=document.createElement('p');p.textContent=x.date+' — '+(x.sanction||'—');history.append(p);}rep.value=String(Math.min(4,rows.length+1));update();ready=true;approve.disabled=reject.disabled=false;}catch(e){history.textContent=t('تعذر قراءة السوابق؛ الاعتماد متوقف','History unavailable; review blocked');}
}

function lmPayDisciplinaryInventory(source,period,settlements={}){
 const locked=settlements[period.id];
 if(locked?.status==='PILOT_APPROVED')return Object.entries(locked.rows||{}).flatMap(([code,row])=>Object.values(row.items||{}).map(x=>({...x,code,cycle:period.id,originalDays:x.days+x.carriedOut})));
 const prior=Object.values(settlements).filter(x=>x?.status==='PILOT_APPROVED'&&x.endExclusive<=period.start).sort((a,b)=>b.endExclusive.localeCompare(a.endExclusive))[0];
 if(prior){
 const map={'ربع يوم':0.25,'نصف يوم':0.5,'يوم':1,'يوم واحد':1,'يومان':2,'يومين':2,'ثلاثة أيام':3,'أربعة أيام':4,'خمسة أيام':5,'إنذار':0,'انذار':0};
 const result=[],codes=new Set([...Object.keys(source||{}),...Object.keys(prior.rows||{})]);
 for(const code of codes){
 const current=source[code]||{},queue=[];
 for(const x of Object.values(prior.rows?.[code]?.items||{})){
 if(x.carriedOut>0&&current[x.id]?.status!=='Cancelled')queue.push({...x,remaining:x.carriedOut,originalDays:x.days+x.carriedOut});
 }
 for(const [id,v] of Object.entries(current)){
 if(!['Approved','Executed'].includes(v?.status)||!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||v.date<prior.endExclusive||v.date>=period.endExclusive)continue;
 const sanction=String(v.sanction||'').trim(),days=Object.prototype.hasOwnProperty.call(map,sanction)?map[sanction]:null;
 if(days===null||days===0){result.push({code,id,date:v.date,sanction,days,originalDays:days,carriedIn:0,carriedOut:0,cycle:period.id});continue;}
 queue.push({id,date:v.date,sanction,remaining:days,originalDays:days});
 }
 queue.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 let capacity=5;
 for(const x of queue){const days=Math.min(capacity,x.remaining);capacity-=days;result.push({...x,code,days,carriedIn:x.date<period.start?x.remaining:0,carriedOut:x.remaining-days,cycle:period.id});}
 }
 return result;
 }
 const daysMap={'ربع يوم':0.25,'نصف يوم':0.5,'يوم':1,'يوم واحد':1,'يومان':2,'يومين':2,'ثلاثة أيام':3,'أربعة أيام':4,'خمسة أيام':5,'إنذار':0,'انذار':0};
 const out=[],startDay=lmSafeCycleSettings().startDay;
 for(const [code,items] of Object.entries(source||{})){
  const rows=Object.entries(items||{}).filter(([id,v])=>['Approved','Executed','Cancelled'].includes(v?.status)&&/^\d{4}-\d{2}-\d{2}$/.test(v.date)&&v.date<period.endExclusive).sort((a,b)=>a[1].date.localeCompare(b[1].date)||a[0].localeCompare(b[0]));
  let queue=[],cycle=null;
  function settle(p,report){
   let capacity=5;
   for(const item of queue){
    const before=item.remaining,days=Math.min(capacity,before);capacity-=days;item.remaining-=days;
    if(report)out.push({...item,days,carriedIn:item.date<p.start?before:0,carriedOut:item.remaining,cycle:p.id});
   }
   queue=queue.filter(x=>x.remaining>0);
  }
  function advance(p){const [y,m]=p.id.split('-').map(Number);return LactoPayrollCycle.cycle(new Date(Date.UTC(y,m,1)).toISOString().slice(0,7),startDay);}
  for(const [id,v] of rows){
   const p=lmDisciplinaryCycleForDate(v.date);
   if(!cycle)cycle=p;
   while(cycle.start<p.start){settle(cycle,false);cycle=advance(cycle);}
   const sanction=String(v.sanction||'').trim(),days=v.status==='Cancelled'?0:Object.prototype.hasOwnProperty.call(daysMap,sanction)?daysMap[sanction]:null;
   if(days===null||days===0){if(v.date>=period.start)out.push({code,id,date:v.date,sanction,days,originalDays:days,carriedIn:0,carriedOut:0,cycle:period.id});continue;}
   queue.push({code,id,date:v.date,sanction,originalDays:days,remaining:days});
  }
  if(cycle){while(cycle.start<period.start){settle(cycle,false);cycle=advance(cycle);}if(cycle.start===period.start)settle(cycle,true);}
 }
 return out;
}

function lmCancelDisciplinary(v,refresh){
 if(!portalIsAdmin())return;const t=hrText,d=document.createElement('dialog');d.className='glass-card rounded-xl p-5';d.style.cssText='position:fixed;inset:0;margin:auto;width:min(520px,92vw);background:var(--panel-bg,#101b30);color:inherit;border:1px solid #64748b';
 const add=(tag,txt)=>{const e=document.createElement(tag);e.textContent=txt;d.append(e);return e;};add('h2',t('إلغاء الجزاء المعتمد','Cancel approved sanction')).className='text-xl font-bold mb-3';add('p',v.code+' — '+v.date+' — '+v.sanction);add('p',t('سيبقى سجل الاعتماد محفوظاً. لا يعدل هذا الإجراء أي مرتب سبق صرفه.','Original approval remains recorded. This does not amend previously paid payroll.'));add('label',t('سبب الإلغاء','Cancellation reason'));const reason=add('textarea','');reason.className='hr-feature-input block w-full';reason.maxLength=1000;const msg=add('p','');msg.setAttribute('aria-live','polite');const yes=add('button',t('تأكيد الإلغاء','Confirm cancellation')),no=add('button',t('رجوع','Back'));yes.className='portal-action-btn px-4 py-2 rounded-xl';yes.style.cssText='background:#b91c1c;color:#fff;border:1px solid #dc2626;margin:8px 4px;min-height:40px';no.className='portal-ghost-btn px-4 py-2 rounded-xl';let busy=false;no.onclick=()=>d.close();d.addEventListener('cancel',e=>{if(busy)e.preventDefault();});d.addEventListener('close',()=>d.remove());yes.onclick=async()=>{if(busy)return;const why=reason.value.trim();if(!why){msg.textContent=t('سبب الإلغاء مطلوب','Reason required');return;}busy=true;yes.disabled=no.disabled=true;try{if(!portalIsAdmin())throw Error('ACCESS_DENIED');const uid=portalAuth.currentUser.uid,ref=db.ref('disciplinary_incidents/'+v.code+'/'+v.id);if((await ref.once('value')).val()?.status!=='Approved')throw Error('NOT_APPROVED');if(!portalIsAdmin()||portalAuth.currentUser?.uid!==uid)throw Error('ACCESS_DENIED');await ref.update({status:'Cancelled',cancelUid:uid,cancelAt:firebase.database.ServerValue.TIMESTAMP,cancelReason:why});d.close();refresh();}catch(e){msg.textContent=t('تعذر الإلغاء: ','Cancellation failed: ')+(e.code||e.message);}finally{busy=false;yes.disabled=no.disabled=false;}};document.body.append(d);d.showModal();
}

/* Shared destructive cancellation appearance; presentation only. */
(function lmInstallCancellationStyle(){
 const id='lm-cancellation-design';if(document.getElementById(id))return;
 const style=document.createElement('style');style.id=id;style.textContent='.lm-cancel-action{display:inline-flex!important;align-items:center;justify-content:center;min-height:38px;padding:8px 12px!important;border-radius:10px!important;background:#b91c1c!important;color:#fff!important;border:1px solid #dc2626!important;white-space:nowrap}.lm-cancel-action:hover:not(:disabled){background:#991b1b!important}.lm-cancel-action:focus-visible{outline:2px solid #fca5a5;outline-offset:2px}.lm-cancel-action:disabled{opacity:.5;cursor:not-allowed}';document.head.append(style);
 const labels=new Set(['إلغاء الجزاء','تأكيد الإلغاء','إلغاء الأثر','إلغاء كود التفعيل','إلغاء الكود','إلغاء الوردية','إلغاء وردية','إلغاء الطلب','إلغاء الإجازة','إلغاء القرار','إلغاء المأمورية','إلغاء الإذن','إلغاء الزيارة','Cancel sanction','Confirm cancellation','Cancel effect','Cancel invitation','Cancel code','Cancel shift','Cancel request','Cancel leave','Cancel decision','Cancel mission','Cancel permission','Cancel visit']);
 const scan=root=>{if(root.nodeType!==1)return;const buttons=root.matches('button')?[root]:root.querySelectorAll('button');for(const b of buttons){const label=b.textContent.trim().replace(/\s+/g,' ');b.classList.toggle('lm-cancel-action',labels.has(label));}};
 const start=()=>{scan(document.body);new MutationObserver(records=>{for(const r of records){if(r.type==='characterData'){const b=r.target.parentElement?.closest('button');if(b)scan(b);}else{const b=r.target.nodeType===1?r.target.closest('button'):null;if(b)scan(b);for(const n of r.addedNodes)scan(n);}}}).observe(document.body,{childList:true,subtree:true,characterData:true});};if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
})();

/* Independent director workspace: stage 1 only. No writable payroll or appraisal controls. */
function lmDirectorTable(host,headers,rows){
 host.replaceChildren();
 if(!rows.length){host.textContent=hrText('لا توجد سجلات للفترة','No records for this period');return;}
 const wrap=document.createElement('div');wrap.className='lm-dir-table';
 const table=document.createElement('table');table.className='hr-feature-table w-full';
 const header=table.createTHead().insertRow();for(const label of headers){const th=document.createElement('th');th.textContent=label;header.append(th);}
 const body=table.createTBody();for(const row of rows){const tr=body.insertRow();for(const value of row){const cell=tr.insertCell();if(value instanceof Node)cell.append(value);else cell.textContent=String(value??'—');}}
 wrap.append(table);host.append(wrap);
}
function lmDirectorPeriodPage(root,title,subtitle,onLoad){
 root.innerHTML=hrFeatureShell(title,subtitle,'<section class="hr-panel lm-dir-panel"><div class="lm-dir-filters"><label>'+hrText('شهر الدورة','Cycle month')+' <input class="hr-feature-input" type="month" data-period></label><label>'+hrText('بحث','Search')+'<input type="search" class="hr-feature-input" data-search placeholder="'+hrText('بحث بالكود أو الاسم','Search code or name')+'"></label></div><div data-kpis class="lm-dir-kpis"></div><p data-status role="status"></p><div data-table></div></section>');
 const period=root.querySelector('[data-period]'),search=root.querySelector('[data-search]'),status=root.querySelector('[data-status]'),table=root.querySelector('[data-table]');
 period.value=essCairoDay(Date.now()).slice(0,7);let seq=0,rows=[],headers=[];
 const draw=()=>lmDirectorTable(table,headers,rows.filter(row=>(String(row[0])+' '+String(row[1])).toLowerCase().includes(search.value.trim().toLowerCase())));
 const load=async()=>{const stamp=++seq;table.replaceChildren();rows=[];root.querySelector('[data-kpis]').replaceChildren();status.textContent=hrText('جاري التحميل','Loading');const month=period.value;
 try{if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('INVALID_MONTH');const result=await onLoad(month);if(stamp!==seq||!table.isConnected||!lmPortalCanOpenPage(hrActivePage,lmPortalNavigationAccess))return;({rows,headers}=result);lmDirectorKPIs(root.querySelector('[data-kpis]'),result.kpis||[]);status.textContent=result.note||'';draw();}catch(e){if(stamp===seq&&table.isConnected)status.textContent=hrText('تعذر التحميل: ','Load failed: ')+(e.code||e.message);}};
 period.onchange=load;search.oninput=draw;load();
}
function lmDirectorEmployeeName(code){const e=allEmployees.find(x=>String(getEmployeeCode(x))===String(code));return e?getEmployeeName(e):code;}
function lmDirectorPayrollView(){
 const root=document.getElementById('hr-payroll-view');if(!root)return;
 lmDirectorPeriodPage(root,hrText('المرتبات المنشورة','Published payroll'),hrText('عرض فقط — لا تعديل أو اعتماد أو صرف','Read only — no edit, approval or payment'),async month=>{
  await lmPortalRequirePermission('payroll','view');
  const [pay,summaries]=await Promise.all([db.ref('payroll_published').once('value'),db.ref('director_payroll_summaries').once('value')]);const data=pay.val()||{},summary=summaries.val()||{};
  await lmPortalRequirePermission('payroll','view');
  return {kpis:lmDirectorPayrollKPIs(data,summary,month),note:hrText('المؤشرات من المرتبات المنشورة أو ملخص ورشة الحساب الذي تنشره الموارد البشرية؛ الملخص ليس اعتماد صرف.','Indicators use published payroll or the HR-published workbench summary; a summary is not payment approval.'),headers:[hrText('الكود','Code'),hrText('الموظف','Employee'),hrText('الشامل','Gross'),hrText('الصافي','Net')],rows:Object.entries(data).filter(([code,cycles])=>/^\d+$/.test(code)&&cycles?.[month]).map(([code,cycles])=>[code,lmDirectorEmployeeName(code),cycles[month].gross,cycles[month].net])};
 });
}
function lmDirectorAppraisalWorkspace(){
 const root=document.getElementById('hr-appraisal-view');if(!root)return;
 lmDirectorPeriodPage(root,hrText('تقييم الأداء — المدير التجاري والفني','Appraisal — Commercial & Technical Director'),hrText('مسار تقييم مديري الإدارات مباشرة ومسار مراجعة تقييمات الموظفين منفصلان. الحفظ والاعتماد النهائي في المرحلة التالية.','Direct manager appraisal and employee review are separate workflows. Saving and final approval follow in the next stage.'),async month=>{
  const access=await lmPortalRequirePermission('appraisal','view');if(access.role!==LM_DIRECTOR_ROLE)throw Error('ACCESS_DENIED');
  const [submitted,approved]=await Promise.all([db.ref('appraisal_manager_submissions').once('value'),db.ref('appraisal_monthly').once('value')]);
  await lmPortalRequirePermission('appraisal','view');
  const final=approved.val()||{};
  return {headers:[hrText('الكود','Code'),hrText('الموظف','Employee'),hrText('تقييم مدير الإدارة','Manager score'),hrText('الاعتماد النهائي','Final approval'),hrText('ملاحظات المدير','Manager notes')],rows:Object.entries(submitted.val()||{}).filter(([code,cycles])=>/^\d+$/.test(code)&&cycles?.[month]?.status==='MANAGER_APPROVED').map(([code,cycles])=>[code,lmDirectorEmployeeName(code),cycles[month].total,final[code]?.[month]?.status==='APPROVED'?final[code][month].total:hrText('بانتظار المراجعة','Pending review'),cycles[month].notes])};
 });
 // Explicit entry point is reserved, not a fake save/approval.
 const banner=document.createElement('section');banner.className='glass-card rounded-xl p-4 mb-3';
 const heading=document.createElement('h2');heading.className='font-bold';heading.textContent=hrText('تقييم مديري الإدارات مباشرة','Direct department-manager appraisal');
 const hint=document.createElement('p');hint.textContent=hrText('شهري وسنوي — سيتم تفعيل شاشة التقييم والحفظ في المرحلة التالية.','Monthly and annual — scoring and saving are enabled in the next stage.');
 banner.append(heading,hint);root.querySelector('.lm-dir-panel')?.before(banner);
}

/* Director phase 2 — read-only financial KPIs, delegated request review, responsive layout. */
(function(){
 const style=document.createElement('style');style.textContent=`
 .lm-dir-panel{width:100%!important;max-width:100%!important;min-width:0;box-sizing:border-box;margin-inline:0!important;align-self:stretch}
 .lm-dir-filters{display:grid;grid-template-columns:minmax(170px,240px) minmax(220px,360px);justify-content:start;gap:16px;align-items:end;margin-bottom:18px}
 .lm-dir-filters>label[hidden]{display:none!important}
 .lm-dir-filters>label{display:flex;flex-direction:column;gap:6px;min-width:0;font-size:.85rem}
 .lm-dir-filters .hr-feature-input{width:100%!important;box-sizing:border-box;margin:0!important;min-width:0;min-height:44px}
 .lm-dir-table{width:100%;max-width:100%;overflow-x:auto;margin-block:12px}
 .lm-dir-table table{width:100%!important;margin:0!important;table-layout:auto;border-collapse:collapse}
 .lm-dir-table th,.lm-dir-table td{padding:12px 14px;text-align:start;vertical-align:middle;white-space:normal}
 .lm-dir-table th{white-space:nowrap}
 .lm-dir-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-block:12px}
 .lm-dir-kpis:empty{display:none}
 .lm-dir-kpi{padding:16px;border:1px solid #38bdf844;border-radius:14px;background:#0c365044;min-width:0}
 .lm-dir-kpi span,.lm-dir-kpi small{display:block;font-size:.8rem;opacity:.85}
 .lm-dir-kpi strong{display:block;font-size:1.5rem;color:#42b6ec;margin-block:6px;overflow-wrap:anywhere}
 .lm-dir-tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
 @media(max-width:650px){.lm-dir-filters{grid-template-columns:minmax(0,1fr)}.lm-dir-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.lm-dir-table td,.lm-dir-table th{padding:10px}}
 `;document.head.append(style);
})();
function lmDirectorKPIs(host,cards){
 if(!host)return;host.replaceChildren();
 for(const [label,value,detail] of cards){const card=document.createElement('div');card.className='lm-dir-kpi';for(const [tag,v] of [['span',label],['strong',value],['small',detail]]){const el=document.createElement(tag);el.textContent=v??'';card.append(el);}host.append(card);}
}
function lmDirectorPreviousMonth(month){const [y,m]=month.split('-').map(Number);return m===1?(y-1)+'-12':y+'-'+String(m-1).padStart(2,'0');}
function lmDirectorPercent(n,d){return Number.isFinite(n)&&Number.isFinite(d)&&d>0?(100*n/d).toFixed(2)+'%':'—';}
function lmDirectorPayrollKPIs(data,summaries,month){
 const prev=lmDirectorPreviousMonth(month),published=m=>Object.values(data).map(x=>x?.[m]).filter(Boolean);
 const now=published(month),before=published(prev),s=summaries[month],p=summaries[prev];
 const sum=rows=>rows.length&&rows.every(r=>Number.isFinite(r.gross))?rows.reduce((n,r)=>n+r.gross,0):null;
 // Compare like with like; never mix published payroll with a workbench snapshot.
 const publishedPair=now.length&&before.length,summaryPair=s&&p;
 const gross=publishedPair?sum(now):summaryPair?s.gross:now.length?sum(now):s?.gross;
 const prior=publishedPair?sum(before):summaryPair?p.gross:null;
 const source=publishedPair?hrText('مرتبات منشورة','Published payroll'):summaryPair?(s.cycleComplete===false||p.cycleComplete===false?hrText('ملخص دورة مفتوحة — مقارنة مؤقتة','Open-cycle summary — provisional comparison'):hrText('ملخصا ورشة الحساب','Workbench summaries')):hrText('تحتاج دورة سابقة من نفس المصدر','Previous cycle from same source required');
 return [[hrText('إجمالي الشامل','Total gross'),gross==null?'—':lm3Money(gross),source],
 [hrText('تغير المرتبات عن الدورة السابقة','Payroll change vs previous cycle'),gross!=null&&prior!=null?lmDirectorPercent(gross-prior,prior):'—',prev+' — '+source],
 [hrText('نسبة الإضافي','Overtime share'),s?lmDirectorPercent(s.overtime,s.gross):'—',s?(s.cycleComplete===false?hrText('الإضافي ÷ الشامل — دورة مفتوحة، مؤقت','Overtime ÷ gross — open cycle, provisional'):hrText('الإضافي ÷ الشامل — ملخص ورشة الحساب','Overtime ÷ gross — workbench summary')):hrText('لم تنشر الموارد البشرية ملخص الإضافي','HR overtime summary not published')]];
}
async function lmDirectorPublishPayrollSummary(button){
 if(!portalIsAdmin()||button.disabled)return;button.disabled=true;
 try{
  const month=lmPayrollState.month,period=LactoPayrollCycle.schedule(month,lmSafeCycleSettings());
  if(lmPayAttendanceLink.month!==month||!lmPayAttendanceLink.period)throw Error(hrText('يلزم تحميل وربط نتائج الحضور للدورة أولاً','Load and link the attendance cycle first'));
  const rows=lmPayCycleEmployees(period).map(lmPayEmployee);
  if(!rows.length||rows.some(r=>!Number.isFinite(r.gross)||!Number.isFinite(r.overtime)||r.gross<0||r.overtime<0))throw Error(hrText('بيانات الشامل أو الإضافي غير مكتملة','Incomplete gross or overtime data'));
  const gross=lmPayRound(rows.reduce((n,r)=>n+r.gross,0)),overtime=lmPayRound(rows.reduce((n,r)=>n+r.overtime,0));
  if(!await lmDialog(hrText('نشر ملخص ورشة الحساب للدورة (عرض فقط، دون اعتماد صرف): ','Publish read-only workbench summary (no payment approval): ')+month+' — '+lm3Money(gross)+' / '+lm3Money(overtime),true))return;
  await db.ref('director_payroll_summaries/'+month).set({gross,overtime,employeeCount:rows.length,cycleComplete:lmPayAttendanceLink.cycleComplete===true,actorUid:portalAuth.currentUser.uid,publishedAt:firebase.database.ServerValue.TIMESTAMP});
  await lmDialog(hrText('تم نشر ملخص الدورة للمدير التجاري والفني','Cycle summary published to director'));
 }catch(e){await lmDialog(hrText('تعذر النشر: ','Publication failed: ')+(e.code||e.message));}finally{button.disabled=false;}
}
(function(){const original=lmAnnualRaisePreview;lmAnnualRaisePreview=function(){original();if(!portalIsAdmin())return;const bar=document.getElementById('lm-pay-filter-bar');if(!bar)return;const b=document.createElement('button');b.type='button';b.className='portal-action-btn';b.textContent=hrText('نشر ملخص الدورة للمدير التجاري والفني','Publish cycle summary to director');b.onclick=()=>lmDirectorPublishPayrollSummary(b);bar.append(b);};})();
function lmDirectorAttendanceStats(data,date){
 const rows=Object.values(data).map(x=>x?.[date]).filter(Boolean);
 const excluded=new Set(['REST','LEAVE','HOLIDAY','CANCELLED','WEEKLY_REST_OVERTIME','HOLIDAY_OVERTIME','REST_RECALL_OVERTIME','NO_ACTIVE_SHIFT_PLAN']);
 const scheduled=rows.filter(x=>!excluded.has(x.status)&&x.shift&&x.shift!=='—');
 const present=x=>typeof x.entry==='string'&&x.entry.length>0;
 return {records:rows.length,present:rows.filter(present).length,scheduled:scheduled.length,scheduledPresent:scheduled.filter(present).length};
}
async function lmDirectorAttendance(){
 const root=document.getElementById('hr-attendance-view');if(!root)return;
 root.innerHTML=hrFeatureShell(hrText('الحضور والانصراف','Attendance'),hrText('نتائج محرك الحضور المنشورة — حسب اليوم التشغيلي','Published attendance engine results — by operational day'),'<section class="hr-panel lm-dir-panel"><div class="lm-dir-filters"><label>'+hrText('اليوم التشغيلي','Operational date')+'<input class="hr-feature-input" type="date" data-day></label><label>'+hrText('بحث','Search')+'<input class="hr-feature-input" type="search" data-search></label></div><div class="lm-dir-kpis" data-kpis></div><p data-status></p><div data-table></div><div data-detail></div></section>');
 const day=root.querySelector('[data-day]'),search=root.querySelector('[data-search]'),out=root.querySelector('[data-table]'),status=root.querySelector('[data-status]'),detail=root.querySelector('[data-detail]');
 day.value=essCairoDay(Date.now());let data={};status.textContent=hrText('جاري التحميل','Loading');
 try{await lmPortalRequirePermission('attendance','view');data=(await db.ref('manager_attendance_results').once('value')).val()||{};await lmPortalRequirePermission('attendance','view');if(!out.isConnected)return;status.textContent='';}catch(e){status.textContent=String(e.code||e.message);return;}
 const draw=()=>{detail.replaceChildren();const date=day.value,s=lmDirectorAttendanceStats(data,date);lmDirectorKPIs(root.querySelector('[data-kpis]'),[[hrText('نسبة الحضور','Attendance rate'),lmDirectorPercent(s.scheduledPresent,s.scheduled),hrText('الحاضرون من المجدولين بالسجلات المنشورة','Present among scheduled published records')],[hrText('الموظفون الحاضرون','Employees present'),s.records?String(s.present):'—',hrText('موظفون لديهم بصمة حضور','Employees with an entry punch')],[hrText('الموظفون المجدولون','Scheduled employees'),s.records?String(s.scheduled):'—',hrText('السجلات المنشورة: ','Published records: ')+s.records]]);
 const employees=[...new Set([...allEmployees.filter(e=>!lm23IsArchived(e)).map(e=>String(getEmployeeCode(e))),...Object.keys(data)])].filter(c=>/^\d+$/.test(c));
 const rows=employees.filter(c=>(c+' '+lmDirectorEmployeeName(c)).toLowerCase().includes(search.value.toLowerCase())).sort((a,b)=>Number(a)-Number(b)).map(c=>{const v=data[c]||{},a=v[date],button=document.createElement('button');button.className='portal-ghost-btn';button.textContent=hrText('فتح السجل','Open record');button.onclick=()=>lmDirectorAttendanceRecord(c,v);return[c,lmDirectorEmployeeName(c),a?.shift||'—',!a?hrText('لا توجد نتيجة منشورة','No published result'):a.entry?hrText('حاضر','Present'):hrText('لا توجد بصمة حضور','No entry punch'),button];});lmDirectorTable(out,[hrText('الكود','Code'),hrText('الموظف','Employee'),hrText('الوردية','Shift'),hrText('الحالة','Status'),hrText('السجل','Record')],rows);};
 day.onchange=search.oninput=draw;draw();
}
function lmDirectorAttendanceRecord(code,records){
 const dialog=document.createElement('dialog');dialog.className='hr-panel lm-dir-panel';dialog.style.cssText='position:fixed!important;inset:0!important;margin:auto!important;width:min(900px,94vw)!important;max-height:85vh;overflow:auto;color:inherit';dialog.dir=currentLang==='ar'?'rtl':'ltr';
 const heading=document.createElement('h2');heading.className='font-bold mb-3';heading.textContent=code+' — '+lmDirectorEmployeeName(code);
 const close=document.createElement('button');close.className='portal-ghost-btn';close.textContent=hrText('إغلاق السجل','Close record');close.onclick=()=>dialog.close();
 const controls=document.createElement('div');controls.className='lm-dir-filters';controls.innerHTML='<label>'+hrText('من تاريخ','From')+'<input type="date" class="hr-feature-input" data-from></label><label>'+hrText('إلى تاريخ','To')+'<input type="date" class="hr-feature-input" data-to></label>';
 const from=controls.querySelector('[data-from]'),to=controls.querySelector('[data-to]'),table=document.createElement('div');
 const draw=()=>lmDirectorTable(table,[hrText('التاريخ','Date'),hrText('الوردية','Shift'),hrText('الحضور','Entry'),hrText('الانصراف','Exit'),hrText('الساعات','Hours'),hrText('الإضافي','Overtime')],Object.entries(records).filter(([d])=>(!from.value||d>=from.value)&&(!to.value||d<=to.value)).sort(([a],[b])=>b.localeCompare(a)).map(([d,r])=>[d,r.shift,r.entry||'—',r.exit||'—',r.hours,r.ot]));
 from.onchange=to.onchange=draw;dialog.addEventListener('close',()=>dialog.remove());dialog.append(heading,controls,close,table);document.body.append(dialog);draw();dialog.showModal();
}
async function lmDirectorNeedsReview(path,code,r){
 if(['2','778'].includes(String(code)))return false;
 if(path==='loan_requests')return true;
 if(path!=='leave_requests')return false;
 return r?.type==='unpaid'||(await db.ref('director_manager_roster/'+code).once('value')).val()===true;
}
async function lmDirectorHRGate(path,code,id,r,status){
 if(!await lmDirectorNeedsReview(path,code,r))return;
 const decision=(await db.ref('director_request_reviews/'+path+'/'+code+'/'+id).once('value')).val();
 if(decision?.decision!==status)throw Error(hrText('هذا الطلب يحتاج قرار المدير التجاري والفني المطابق قبل تنفيذ الموارد البشرية','This request requires the matching director decision before HR execution'));
}
function lmDirectorBalance(e,requests){
 const opening=lm3Num(lmBField(e,['رصيد الاجازات','رصيد الإجازات','annual leave balance']));
 const used=Object.values(requests||{}).reduce((n,r)=>n+(r?.status==='Approved'&&r.type!=='unpaid'?lmLeaveDays(r):0),0);
 const outside=e?.hr_five_percent?.enabled&&e.hr_five_percent.workStatus==='outside';
 return {opening:outside?0:opening,used,remaining:outside?0:opening===null?null:Math.round((opening-used)*100)/100};
}
async function lmDirectorReviewPage(page,hr=false){
 const leave=page==='leave-balances',module=leave?'leave':'service-center',path=leave?'leave_requests':'loan_requests',root=document.getElementById('hr-'+page+'-view');if(!root)return;
 const panel=document.createElement('section');panel.className='hr-panel lm-dir-panel';if(hr){panel.classList.add('mb-4');root.prepend(panel);}else{root.innerHTML=hrFeatureShell(leave?hrText('الإجازات والتسويات','Leave & settlements'):hrText('السلف المالية','Financial advances'),hrText('قرار المدير التجاري والفني — التنفيذ للموارد البشرية','Director decision — HR execution'),'');root.append(panel);}
 panel.innerHTML='<div class="lm-dir-tabs" data-tabs></div><div class="lm-dir-filters"><label>'+hrText('بحث بالكود أو الاسم','Search code or name')+'<input class="hr-feature-input" type="search" data-search></label><label data-year-label hidden>'+hrText('سنة التسوية','Settlement year')+'<input type="number" min="2026" max="2100" class="hr-feature-input" data-year></label></div><p data-status role="status"></p><div data-table></div>';
 const out=panel.querySelector('[data-table]'),status=panel.querySelector('[data-status]'),search=panel.querySelector('[data-search]'),year=panel.querySelector('[data-year]');
 year.value=Number(essCairoDay(Date.now()).slice(0,4))+1;
 let records={},reviews={},roster={},mode='requests',access;
 const load=async()=>{status.textContent=hrText('جاري التحميل','Loading');out.replaceChildren();try{
  access=await lmPortalRequirePermission(module,'view');
  const [r,v,m]=await Promise.all([db.ref(path).once('value'),db.ref('director_request_reviews/'+path).once('value'),leave?db.ref('director_manager_roster').once('value'):Promise.resolve(null)]);
  records=r.val()||{};reviews=v.val()||{};roster=m?.val()||{};if(!panel.isConnected)return;status.textContent='';draw();
 }catch(e){status.textContent=hrText('تعذر التحميل: ','Load failed: ')+(e.code||e.message);}};
 const tabs=panel.querySelector('[data-tabs]');function tab(key,label){const b=document.createElement('button');b.type='button';b.className='portal-ghost-btn';b.textContent=label;b.onclick=()=>{mode=key;draw();};tabs.append(b);}
 tab('requests',hr?hrText('قرارات المدير — تنفيذ الموارد البشرية','Director decisions — HR execution'):hrText('طلبات الاعتماد','Approval requests'));
 if(leave&&!hr){tab('balances',hrText('أرصدة المديرين','Manager balances'));tab('settlements',hrText('التسويات المالية','Financial settlements'));}
 const refresh=document.createElement('button');refresh.className='portal-ghost-btn';refresh.textContent=hrText('تحديث','Refresh');refresh.onclick=load;tabs.append(refresh);
 function match(c){return (c+' '+lmDirectorEmployeeName(c)).toLowerCase().includes(search.value.trim().toLowerCase());}
 function draw(){
  for(const b of tabs.children)b.classList.toggle('portal-action-btn',b===tabs.children[['requests','balances','settlements'].indexOf(mode)]);
  panel.querySelector('[data-year-label]').hidden=mode!=='settlements';year.disabled=mode!=='settlements';
  const t=hrText,headers=[t('الكود','Code'),t('الموظف','Employee')];
  if(mode==='balances'){const rows=allEmployees.filter(e=>roster[getEmployeeCode(e)]===true&&match(getEmployeeCode(e))).map(e=>{const c=getEmployeeCode(e),b=lmDirectorBalance(e,records[c]);return[c,getEmployeeName(e),b.opening,b.used,b.remaining];});lmDirectorTable(out,[...headers,t('الرصيد','Balance'),t('المستهلك','Used'),t('المتبقي','Remaining')],rows);return;}
  if(mode==='settlements'){const y=Number(year.value);const rows=allEmployees.filter(e=>match(getEmployeeCode(e))&&!lmArchiveSpecial(e).special&&lm19SettlementYear(e,y)).map(e=>{const c=getEmployeeCode(e),b=lmDirectorBalance(e,records[c]),rule=LM13.cap(e,y),salary=lm3Salary(e),accrued=lm24AccruedInCycle(e,y,lmArchiveToday()),valid=rule.ok&&rule.exceptionVerified&&accrued.ok&&salary!==null&&salary>=0&&b.remaining!==null&&b.remaining>=0,days=valid?Math.min(b.remaining,rule.cap):null;return[c,getEmployeeName(e),b.remaining,days,valid?lm3Money(salary/30*days):'—',valid?t('تقدير غير معتمد للصرف','Provisional, not approved for payment'):t('يحتاج مراجعة','Needs review')];});lmDirectorTable(out,[...headers,t('الرصيد الحالي','Current balance'),t('أيام التسوية','Settlement days'),t('القيمة التقديرية','Estimated amount'),t('الحالة','Status')],rows);return;}
  const rows=[];for(const [c,items] of Object.entries(records)){if(c===String(access?.code)||c==='778'||!match(c))continue;for(const [id,r] of Object.entries(items||{})){if(leave&&r.type!=='unpaid'&&roster[c]!==true)continue;const review=reviews[c]?.[id];if(r.status!=='Pending'&&!review)continue;if(hr&&!review)continue;const actions=document.createElement('div');actions.className='flex flex-wrap gap-2';const can=hr?!!review:lmPortalDirectorAllows(lmPortalNavigationAccess,module,'approve');if(r.status==='Pending'&&can&&(hr||!review)){
    for(const decision of hr?[review.decision]:['Approved','Rejected']){const b=document.createElement('button');b.type='button';b.className=decision==='Approved'?'portal-action-btn':'portal-ghost-btn';b.textContent=hr?t('تنفيذ القرار','Execute decision'):decision==='Approved'?t('اعتماد','Approve'):t('رفض','Reject');
    b.onclick=async()=>{b.disabled=true;try{if(hr){if(leave)await lmLeaveReqDecide(c,id,decision);else await essDecide(path,c,id,decision);}else{if(!await lmDialog(decision==='Approved'?t('تأكيد الاعتماد وإحالته للموارد البشرية؟','Approve and refer to HR?'):t('تأكيد الرفض وإحالته للموارد البشرية؟','Reject and refer to HR?'),true))return;await lmPortalRequirePermission(module,'approve');await db.ref('director_request_reviews/'+path+'/'+c+'/'+id).set({decision,actorUid:portalAuth.currentUser.uid,reviewedAt:firebase.database.ServerValue.TIMESTAMP});}await load();}catch(e){await lmDialog(t('تعذر تسجيل القرار: ','Decision failed: ')+(e.code||e.message));}finally{b.disabled=false;}};actions.append(b);}
   }
   const description=leave?[lmBilingualLeaveType(r.type),r.startDate,r.endDate,r.notes].filter(Boolean).join(' — '):[r.amount,r.reason||r.notes,r.installments].filter(x=>x!=null&&x!=='').join(' — ');
   rows.push([c,lmDirectorEmployeeName(c),description,review?lmBilingualStatus(review.decision):t('بانتظار قرار المدير','Awaiting director'),r.status==='Pending'&&review?t('بانتظار تنفيذ الموارد البشرية','Awaiting HR execution'):lmBilingualStatus(r.status),actions]);}}
  lmDirectorTable(out,[...headers,t('تفاصيل الطلب','Request details'),t('قرار المدير','Director decision'),t('حالة التنفيذ','Execution status'),t('إجراء','Action')],rows);
 }
 search.oninput=year.onchange=draw;await load();
}
async function lmDirectorRosterPanel(){
 if(!portalIsAdmin())return;const root=document.getElementById('hr-accounts-view');if(!root)return;
 const panel=document.createElement('details');panel.className='glass-card rounded-2xl p-5 mt-4';panel.innerHTML='<summary class="cursor-pointer font-bold text-sky-200">'+hrText('مديرو الإدارات الخاضعون لاعتماد المدير التجاري والفني','Department managers reporting to the director')+'</summary><p class="text-sm mt-2">'+hrText('حدد المديرين الفعليين من السجل. لا تعتمد على المسمى الوظيفي وحده.','Select actual reporting managers from the employee register.')+'</p><div class="lm-dir-filters mt-3"><label>'+hrText('الموظف','Employee')+'<select data-code class="hr-feature-input"><option value="">'+hrText('اختر','Select')+'</option>'+lmPortalEmployeeOptions()+'</select></label><button type="button" class="portal-action-btn" data-add>'+hrText('إضافة مدير','Add manager')+'</button></div><p data-status></p><div data-list></div>';root.append(panel);
 const list=panel.querySelector('[data-list]'),status=panel.querySelector('[data-status]'),select=panel.querySelector('[data-code]');select.querySelector('option[value="2"]')?.remove();
 const load=async()=>{try{const roster=(await db.ref('director_manager_roster').once('value')).val()||{};if(!panel.isConnected)return;const rows=Object.keys(roster).map(code=>{const b=document.createElement('button');b.className='portal-ghost-btn';b.textContent=hrText('إزالة من القائمة','Remove from roster');b.onclick=async()=>{if(await lmDialog(hrText('إزالة المدير من نطاق اعتماد الإجازات؟','Remove manager from leave approval scope?'),true)){try{await db.ref('director_manager_roster/'+code).remove();await load();}catch(e){status.textContent=e.message;}}};return[code,lmDirectorEmployeeName(code),b];});lmDirectorTable(list,[hrText('الكود','Code'),hrText('المدير','Manager'),hrText('إجراء','Action')],rows);}catch(e){status.textContent=e.message;}};
 panel.querySelector('[data-add]').onclick=async()=>{const c=select.value;if(!/^\d+$/.test(c)||['2','778'].includes(c))return;try{await db.ref('director_manager_roster/'+c).set(true);await load();}catch(e){status.textContent=e.message;}};await load();
}
(function(){
 const previous=renderHRFeature;renderHRFeature=function(page){if(lmPortalIsDirector(lmPortalNavigationAccess)&&lmPortalCompanyScope()){if(page==='attendance')return lmDirectorAttendance();if(page==='leave-balances')return lmDirectorReviewPage(page);}const result=previous(page);if(page==='leave-balances'&&portalIsAdmin())lmDirectorReviewPage(page,true);return result;};
 const services=lm29ServiceCenter;lm29ServiceCenter=function(){if(lmPortalIsDirector(lmPortalNavigationAccess)&&lmPortalCompanyScope())return lmDirectorReviewPage('service-center');const result=services();if(portalIsAdmin())lmDirectorReviewPage('service-center',true);return result;};
 const accounts=lmAccountsPage;lmAccountsPage=function(){accounts();if(portalIsAdmin())lmDirectorRosterPanel();};
})();

/* Milk production incentive — separately authorized manual drafts and sequential approval.
   No automatic payroll posting or tax assumptions at this stage. */
const LM_MILK_ROOTS=Object.freeze(['milk_bonus_drafts','milk_bonus_submissions','milk_bonus_finance_reviews','milk_bonus_director_returns','milk_bonus_final']);
function lmWorkflowPermission(access,module,action){
 if(!lmPortalHasPermission(access,'payroll','view')||!lmPortalHasPermission(access,module,'view'))return false;
 if(['submit','finance_approve','final_approve'].includes(action)){
  if(lmPortalHasPermission(access,module,action))return true;
  if(action==='submit')return access.role==='staff'&&lmPortalHasPermission(access,module,'edit')&&!lmPortalHasPermission(access,module,'approve')&&!lmPortalHasPermission(access,module,'finance_approve')&&!lmPortalHasPermission(access,module,'final_approve');
  return lmPortalHasPermission(access,module,'approve')&&(action==='finance_approve'?access.role==='staff':access.role===LM_DIRECTOR_ROLE);
 }
 return lmPortalHasPermission(access,module,action);
}
function lmMilkAllowedAction(code,action){return lmPortalEligibleAction('milk-bonus',action);}
function lmMilkAccess(access,action='view'){return lmWorkflowPermission(access,'milk-bonus',action);}
async function lmMilkRequire(action='view'){
 if(portalIsAdmin()){if(action==='view')return {code:'778',uid:portalAuth.currentUser.uid,role:'admin'};throw Error('ACCESS_DENIED');}
 const result=await lmPortalRequirePermission('milk-bonus',action);
 const live=(await db.ref('portal_access/'+result.uid).once('value')).val();
 if(portalAuth.currentUser?.uid!==result.uid||!lmMilkAccess(live,action))throw Error('ACCESS_DENIED');return result;
}
function lmMilkDates(start,end){
 const a=Date.parse(start+'T00:00:00Z'),b=Date.parse(end+'T00:00:00Z');
 if(!Number.isFinite(a)||!Number.isFinite(b)||a>b||(b-a)/86400000>45)return [];
 const ds=[];for(let d=a;d<=b;d+=86400000)ds.push(new Date(d).toISOString().slice(0,10));return ds;
}
function lmMilkAttendance(evidence,dates){
 const state={present:0,notPresent:0,missing:0};for(const d of dates){const v=evidence?.[d];if(v==='PRESENT')state.present++;else if(v==='NO_ENTRY')state.notPresent++;else state.missing++;}return state;
}
function lmMilkAmount(value){if(value==null||typeof value==='string'&&!value.trim())return null;const n=Number(value);return Number.isFinite(n)&&n>=0&&n<=1000000000?Math.round(n*100)/100:null;}
function lmMilkMakeSource(employees,projection){
 const directory={},attendance={};
 for(const e of employees){const code=String(getEmployeeCode(e)||'').trim();if(!/^\d+$/.test(code))continue;
  directory[code]={name:String(getEmployeeName(e)||code),department:String(getEmployeeDept(e)||''),active:!lm23IsArchived(e)};
  for(const [day,v] of Object.entries(projection?.[code]||{})){if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!v||typeof v!=='object')continue;(attendance[code]||(attendance[code]={}))[day]=typeof v.entry==='string'&&v.entry.trim()?'PRESENT':'NO_ENTRY';}
 }
 return {directory,attendance};
}
async function lmMilkPublishSources(projection){
 if(!portalIsAdmin())throw Error('ADMIN_REQUIRED');
 if(!allEmployees.length)throw Error('EMPLOYEE_LIST_EMPTY');
 if(projection==null)projection=(await db.ref('manager_attendance_results').once('value')).val()||{};
 const source=lmMilkMakeSource(allEmployees,projection);
 if(!Object.keys(source.directory).length)throw Error('EMPLOYEE_LIST_EMPTY');
 await db.ref('milk_bonus_sources').set({...source,publishedAt:firebase.database.ServerValue.TIMESTAMP});
 return Object.keys(source.directory).length;
}
function lmMilkStage(id,submissions,finance,returns,final){
 if(final?.batch===id)return 'FINAL';
 if(final)return 'SUPERSEDED';
 if(returns?.[id]||finance?.[id]?.decision==='RETURNED')return 'RETURNED';
 if(finance?.[id]?.decision==='APPROVED')return 'DIRECTOR';
 if(submissions?.[id])return 'FINANCE';
 return 'DRAFT';
}
function lmMilkStageText(stage){return ({DRAFT:hrText('مسودة','Draft'),FINANCE:hrText('بانتظار اعتماد الحسابات','Awaiting Finance'),DIRECTOR:hrText('بانتظار المدير التجاري والفني','Awaiting Director'),RETURNED:hrText('مرتجعة للتعديل — ابدأ نسخة جديدة','Returned — create revision'),FINAL:hrText('معتمد نهائيًا','Final approved'),SUPERSEDED:hrText('نسخة غير معتمدة — الدورة مغلقة','Not approved — cycle locked')})[stage]||stage;}
function lmMilkCsv(batch,dates,source){
 const rows=[['Code','Employee','Department','Category','Amount','Operating days','Present days','No entry','Missing evidence']];
 for(const [code,r] of Object.entries(batch.entries||{})){const e=source.directory?.[code]||{},a=lmMilkAttendance(r.evidence,dates);rows.push([code,e.name||code,e.department||'',r.category,r.amount,dates.length,a.present,a.notPresent,a.missing]);}
 // Spreadsheet formula injection guard including leading whitespace.
 const cell=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 return '\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n');
}
function lmMilkDownload(batch,dates,source,month,stage){
 const blob=new Blob([lmMilkCsv(batch,dates,source)],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='milk_bonus_'+month+'_'+stage+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function lmMilkMount(){
 const root=document.getElementById('hr-payroll-view');
 if(!root||root.querySelector('[data-lm-milk]')||(!portalIsAdmin()&&!lmMilkAccess(lmPortalNavigationAccess)))return;
 const panel=document.createElement('details');panel.dataset.lmMilk='1';panel.className='hr-panel lm-dir-panel mb-4';
 panel.innerHTML='<summary class="cursor-pointer text-xl font-bold text-sky-300">'+hrText('حافز اللبن','Milk production incentive')+'</summary><div class="mt-4" data-host></div>';
 const host=panel.querySelector('[data-host]');const heading=root.querySelector('h1');if(heading)heading.after(panel);else root.prepend(panel);
 let initialized=false;panel.addEventListener('toggle',()=>{if(panel.open&&!initialized){initialized=true;lmMilkWorkspace(host);}});
}
async function lmMilkWorkspace(host){
 const t=hrText,el=(q)=>host.querySelector(q),esc=escapeHtml;
 host.innerHTML='<div class="lm-dir-filters" style="grid-template-columns:repeat(auto-fit,minmax(190px,1fr))"><label>'+t('شهر دورة المرتبات','Payroll cycle')+'<input type="month" class="hr-feature-input" data-month></label><label>'+t('الدفعة / المراجعة','Batch / revision')+'<select class="hr-feature-input" data-batch></select></label><button type="button" class="portal-ghost-btn" data-refresh>'+t('تحديث','Refresh')+'</button><button type="button" class="portal-ghost-btn" data-source hidden>'+t('مزامنة دليل الموظفين والحضور المنشور','Sync directory & published attendance')+'</button></div><p data-status role="status" class="my-3"></p><div data-card class="glass-card rounded-xl p-4"></div>';
 const month=el('[data-month]'),picker=el('[data-batch]'),status=el('[data-status]'),card=el('[data-card]');
 month.value=lmPayrollState.month||essCairoDay(Date.now()).slice(0,7);let source={},drafts={},subs={},fin={},returns={},final=null,access=null,id='',state=null,stage='DRAFT',request=0;
 const report=(s,err=false)=>{status.textContent=s;status.className='my-3 '+(err?'text-red-300':'text-sky-300');};
 el('[data-source]').hidden=!portalIsAdmin();el('[data-source]').onclick=async()=>{try{if(!await lmDialog(t('نشر دليل محدود للأجور وحالة الحضور من نتائج المحرك المنشورة؟','Publish minimal payroll directory and attendance evidence?'),true))return;await lmMilkPublishSources();await load();}catch(e){report(t('تعذر نشر البيانات: ','Publication failed: ')+(e.code||e.message),true);}};
 function fresh(){const p=LactoPayrollCycle.schedule(month.value,lmSafeCycleSettings());return {start:p.start,end:p.lastAttendanceDate,quantity:'',unit:'',dates:{},categoryAmounts:{A:'',B:'',C:''},entries:{}};}
 function selectBatch(value){id=value;if(value){state=JSON.parse(JSON.stringify(drafts[value]||{}));stage=lmMilkStage(value,subs,fin,returns,final);}else{state=fresh();stage=final?'SUPERSEDED':'DRAFT';}draw();}
 async function load(preferred=''){
  const seq=++request;report(t('جارٍ القراءة...','Loading...'));card.replaceChildren();try{
   access=await lmMilkRequire('view');const m=month.value;if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m))throw Error('INVALID_CYCLE');
   const [sources,...snaps]=await Promise.all([db.ref('milk_bonus_sources').once('value'),...LM_MILK_ROOTS.map(p=>db.ref(p+'/'+m).once('value'))]);
   if(seq!==request||!host.isConnected)return;source=sources.val()||{};[drafts,subs,fin,returns,final]=snaps.map((s,i)=>s.val()||(i===4?null:{}));
   const canCreate=lmMilkAccess(lmPortalNavigationAccess,'create')&&!final;
   picker.replaceChildren();if(canCreate){const o=document.createElement('option');o.value='';o.textContent=t('دفعة جديدة','New batch');picker.append(o);}
   for(const key of Object.keys(drafts).sort().reverse()){const o=document.createElement('option');o.value=key;o.textContent=lmMilkStageText(lmMilkStage(key,subs,fin,returns,final))+' — '+new Date(drafts[key].updatedAt||0).toLocaleString(currentLang==='ar'?'ar-EG':'en-GB');picker.append(o);}
   if(!picker.options.length){card.textContent=t('لا توجد دفعات لهذه الدورة','No batches for this cycle');report(!source.publishedAt?t('يلزم أن ينشر الأدمن دليل الموظفين ونتائج الحضور أولًا.','Admin must publish the directory and attendance projection first.'):t('لا توجد دفعات منشورة لهذه الدورة','No batches published for this cycle'));return;}
   const choice=preferred&&drafts[preferred]?preferred:final?.batch&&drafts[final.batch]?final.batch:Object.keys(drafts).sort().reverse()[0]||'';picker.value=choice;selectBatch(picker.value);
   const stamp=source.publishedAt?new Date(source.publishedAt).toLocaleString(currentLang==='ar'?'ar-EG':'en-GB'):t('غير منشور','Not published');report(t('آخر مزامنة لبيانات الحضور: ','Last attendance projection: ')+stamp);
  }catch(e){if(seq===request)report(t('تعذر القراءة: ','Load failed: ')+(e.code||e.message),true);}
 }
 function draw(){
  if(!state)return;
  const editable=stage==='DRAFT'&&lmMilkAccess(lmPortalNavigationAccess,id?'edit':'create')&&!final;
  const dates=lmMilkDates(state.start,state.end);const selected=Object.keys(state.dates||{}).filter(d=>state.dates[d]===true).sort();
  card.replaceChildren();
  const title=document.createElement('h2');title.className='font-bold text-lg';title.textContent=lmMilkStageText(stage);card.append(title);
  const note=document.createElement('p');note.className='text-xs mt-2 mb-4';note.textContent=t('القيم يحددها رئيس قسم الأجور يدويًا. الحضور للمرجعية فقط، ولا يتم ضربه تلقائيًا في قيمة الحافز أو ترحيل مبلغ إلى صافي المرتب.','Payroll head sets amounts manually. Attendance is evidence only; no automatic formula or posting into net salary.');card.append(note);
  if(id&&(fin[id]?.decision==='RETURNED'||returns[id])){const p=document.createElement('p');p.className='text-amber-300';p.textContent=t('سبب الإعادة: ','Return reason: ')+(returns[id]?.note||fin[id]?.note||'—');card.append(p);}
  const form=document.createElement('div');form.className='lm-dir-filters';form.style.gridTemplateColumns='repeat(auto-fit,minmax(150px,1fr))';
  function input(label,value,type,onChange){const l=document.createElement('label'),e=document.createElement('input');l.textContent=label;e.className='hr-feature-input';e.type=type;e.value=value??'';e.disabled=!editable;if(type==='number'){e.min='0';e.step='0.01';}e.onchange=()=>onChange(e.value);l.append(e);form.append(l);return e;}
  input(t('بداية الفترة','Period start'),state.start,'date',v=>{state.start=v;state.dates={};draw();});
  input(t('نهاية الفترة','Period end'),state.end,'date',v=>{state.end=v;state.dates={};draw();});
  input(t('كمية الإنتاج','Production quantity'),state.quantity,'number',v=>state.quantity=v);
  input(t('وحدة الإنتاج (كجم، طن...)','Production unit (kg, tons...)'),state.unit,'text',v=>state.unit=v);
  for(const c of ['A','B','C'])input(t('القيمة اليدوية للفئة ','Manual category amount ')+({A:'أ / A',B:'ب / B',C:'ج / C'})[c],state.categoryAmounts?.[c]??'','number',v=>{state.categoryAmounts[c]=v;});
  card.append(form);
  const daybox=document.createElement('div');daybox.className='glass-card rounded-xl p-3 mb-3';
  const daytitle=document.createElement('p');daytitle.className='font-bold mb-2';daytitle.textContent=t('حدد أيام تشغيل خط اللبن الفعلية — ','Select actual operating dates — ')+selected.length;daybox.append(daytitle);
  const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(132px,1fr));gap:5px';for(const d of dates){const l=document.createElement('label');l.style.cssText='display:flex;align-items:center;gap:6px;padding:7px;border:1px solid #64748b55;border-radius:7px';const x=document.createElement('input');x.type='checkbox';x.checked=state.dates[d]===true;x.disabled=!editable;x.onchange=()=>{if(x.checked)state.dates[d]=true;else delete state.dates[d];draw();};l.append(x,document.createTextNode(d));grid.append(l);}daybox.append(grid);card.append(daybox);
  if(editable){const pick=document.createElement('div');pick.className='glass-card p-3 mb-3 rounded-xl';pick.innerHTML='<div class="lm-dir-filters"><label>'+t('بحث عن موظف بالكود أو الاسم','Find employees')+'<input class="hr-feature-input" data-search type="search"></label><label>'+t('الإدارة','Department')+'<select class="hr-feature-input" data-dept><option value="">'+t('كل الإدارات','All departments')+'</option></select></label></div><div data-options style="max-height:200px;overflow:auto"></div><button type="button" class="portal-action-btn mt-3" data-add>'+t('إضافة الموظفين المحددين','Add selected employees')+'</button>';
   const search=pick.querySelector('[data-search]'),dept=pick.querySelector('[data-dept]'),options=pick.querySelector('[data-options]'),chosen=new Set();
   for(const d of [...new Set(Object.values(source.directory||{}).map(e=>e.department).filter(Boolean))].sort()){const o=document.createElement('option');o.value=d;o.textContent=d;dept.append(o);}
   const fill=()=>{options.replaceChildren();const q=search.value.trim().toLowerCase();for(const [code,e] of Object.entries(source.directory||{})){if(state.entries[code]||dept.value&&e.department!==dept.value||q&&!(code+' '+e.name).toLowerCase().includes(q))continue;const l=document.createElement('label');l.style.cssText='display:flex;gap:8px;padding:6px;align-items:center';const x=document.createElement('input');x.type='checkbox';x.checked=chosen.has(code);x.onchange=()=>x.checked?chosen.add(code):chosen.delete(code);l.append(x,document.createTextNode(code+' — '+e.name+' — '+(e.department||'')+(e.active===false?' ('+t('غير نشط حاليًا','Currently inactive')+')':'')));options.append(l);}};
   search.oninput=dept.onchange=fill;pick.querySelector('[data-add]').onclick=()=>{for(const code of chosen)if(!state.entries[code])state.entries[code]={category:'A',amount:state.categoryAmounts.A??'',evidence:{}};draw();};fill();card.append(pick);
  }
  const rows=[];let total=0,missing=0;
  for(const [code,r] of Object.entries(state.entries||{})){
   const e=source.directory?.[code]||{};const ev=editable?Object.fromEntries(selected.map(d=>[d,source.attendance?.[code]?.[d]||'MISSING'])):r.evidence||{};const count=lmMilkAttendance(ev,selected);missing+=count.missing;total+=lmMilkAmount(r.amount)??0;
   let category=r.category,amount=r.amount,remove='—';
   if(editable){category=document.createElement('select');category.className='hr-feature-input';for(const c of ['A','B','C']){const o=document.createElement('option');o.value=c;o.textContent=({A:'أ / A',B:'ب / B',C:'ج / C'})[c];category.append(o);}category.value=r.category;category.onchange=()=>{r.category=category.value;r.amount=state.categoryAmounts[r.category]??'';draw();};
    amount=document.createElement('input');amount.type='number';amount.step='0.01';amount.min='0';amount.className='hr-feature-input';amount.value=r.amount??'';amount.onchange=()=>{r.amount=amount.value;draw();};
    remove=document.createElement('button');remove.className='portal-ghost-btn';remove.textContent=t('إزالة','Remove');remove.onclick=()=>{delete state.entries[code];draw();};
   }
   rows.push([code,e.name||code,e.department||'',category,count.present,count.notPresent,count.missing,amount,remove]);
  }
  const kpis=document.createElement('div');kpis.className='lm-dir-kpis';lmDirectorKPIs(kpis,[[t('أيام تشغيل اللبن','Operating days'),selected.length],[t('الموظفون المختارون','Selected employees'),rows.length],[t('إجمالي الحافز اليدوي','Manual incentive total'),lmPayMoney(total)],[t('سجلات حضور غير منشورة','Missing attendance evidence'),missing]]);card.append(kpis);
  const table=document.createElement('div');lmDirectorTable(table,[t('الكود','Code'),t('الموظف','Employee'),t('الإدارة','Department'),t('الفئة','Category'),t('حضـور فعلي','Present'),t('بدون بصمة دخول','No entry'),t('غير منشور','Missing'),t('المبلغ اليدوي','Manual amount'),t('إجراء','Action')],rows);card.append(table);
  const actions=document.createElement('div');actions.className='flex flex-wrap gap-2 mt-4';card.append(actions);
  function button(label,fn,cls='portal-action-btn'){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){report(t('تعذر تنفيذ الإجراء: ','Action failed: ')+(e.code||e.message),true);}finally{if(b.isConnected)b.disabled=false;}};actions.append(b);}
  const record=()=>{if(!state.start||!state.end||dates.length===0||!selected.length||!Object.keys(state.entries||{}).length||!state.unit?.trim()||lmMilkAmount(state.quantity)===null)throw Error(t('أكمل الإنتاج والوحدة وأيام التشغيل والموظفين','Complete quantity, unit, operating dates and employee selection'));
   if(selected.some(d=>!dates.includes(d)))throw Error('INVALID_DATES');
   const ca={};for(const c of ['A','B','C']){const n=lmMilkAmount(state.categoryAmounts[c]);if(n===null)throw Error(t('أدخل قيمة كل فئة (يمكن إدخال صفر)','Enter a value for each category (zero allowed)'));ca[c]=n;}
   const entries={};for(const [c,r] of Object.entries(state.entries)){const n=lmMilkAmount(r.amount);if(n===null)throw Error(t('أكمل قيمة الحافز لكل موظف','Complete each employee amount'));entries[c]={category:r.category,amount:n,evidence:Object.fromEntries(selected.map(d=>[d,source.attendance?.[c]?.[d]||'MISSING']))};}
   return {start:state.start,end:state.end,quantity:lmMilkAmount(state.quantity),unit:state.unit.trim(),dates:state.dates,categoryAmounts:ca,entries,actorUid:portalAuth.currentUser.uid,updatedAt:firebase.database.ServerValue.TIMESTAMP};
  };
  async function save(submit=false){await lmMilkRequire(id?'edit':'create');if(submit)await lmMilkRequire('submit');const draft=record(),cycle=month.value;
   if(submit&&Object.values(draft.entries).some(e=>lmMilkAttendance(e.evidence,selected).missing>0))throw Error(t('لا يمكن الإرسال قبل نشر نتائج الحضور لكل الأيام المختارة','Publish attendance for every selected operating date before submission'));
   if(!await lmDialog(submit?t('حفظ وإرسال الدفعة إلى مديرة الحسابات؟ لن يمكن تعديل هذه النسخة بعد الإرسال.','Save and submit to Finance? This revision will be locked.'):t('حفظ مسودة حافز اللبن؟','Save milk incentive draft?'),true))return;
   const key=id||db.ref('milk_bonus_drafts/'+cycle).push().key;await db.ref('milk_bonus_drafts/'+cycle+'/'+key).set(draft);
   if(submit)await db.ref('milk_bonus_submissions/'+cycle+'/'+key).set({actorUid:portalAuth.currentUser.uid,at:firebase.database.ServerValue.TIMESTAMP});await load(key);
  }
  if(editable){button(t('حفظ المسودة','Save draft'),()=>save(false));if(lmMilkAccess(lmPortalNavigationAccess,'submit'))button(t('إرسال لمديرة الحسابات','Submit to Finance'),()=>save(true));if(id&&lmMilkAccess(lmPortalNavigationAccess,'delete'))button(t('حذف المسودة','Delete draft'),async()=>{if(!await lmDialog(t('حذف هذه المسودة غير المرسلة؟','Delete this unsubmitted draft?'),true))return;await lmMilkRequire('delete');await db.ref('milk_bonus_drafts/'+month.value+'/'+id).remove();await load();},'portal-ghost-btn');}
  if(stage==='RETURNED'&&lmMilkAccess(lmPortalNavigationAccess,'create'))button(t('نسخة جديدة من المرتجع','Create revision from returned'),()=>{id='';stage='DRAFT';picker.value='';draw();});
  async function decision(approve){
   if(approve&&missing>0)throw Error(t('لا يمكن اعتماد دفعة بها نتائج حضور ناقصة؛ أعدها للتعديل','Cannot approve a batch with missing attendance evidence; return for correction'));
   const who=stage==='FINANCE'?'finance_approve':'final_approve';await lmMilkRequire(who);const cycle=month.value,key=id;let note='';if(!approve){const answer=await fahdDialog(t('إعادة للتعديل','Return for correction'),t('اكتب سبب إعادة الدفعة','Enter the return reason'),'confirm',[t('سبب الإعادة','Reason')]);note=String(answer?.[0]||'').trim();if(!note)return;}
   if(note.length>500)throw Error(t('السبب طويل جدًا','Reason too long'));
   if(!await lmDialog(approve?t('تأكيد الاعتماد؟','Confirm approval?'):t('تأكيد الإعادة للتعديل؟','Return for correction?'),true))return;
   const stamp={actorUid:portalAuth.currentUser.uid,at:firebase.database.ServerValue.TIMESTAMP};
   if(who==='finance_approve')await db.ref('milk_bonus_finance_reviews/'+cycle+'/'+key).set({...stamp,decision:approve?'APPROVED':'RETURNED',note});
   else if(who==='final_approve'){if(approve)await db.ref('milk_bonus_final/'+cycle).set({...stamp,batch:key});else await db.ref('milk_bonus_director_returns/'+cycle+'/'+key).set({...stamp,note});}
   await load(key);
  }
  if((stage==='FINANCE'&&lmMilkAccess(lmPortalNavigationAccess,'finance_approve')||stage==='DIRECTOR'&&lmMilkAccess(lmPortalNavigationAccess,'final_approve'))){button(t('اعتماد الدفعة','Approve batch'),()=>decision(true));button(t('إعادة للتعديل','Return for correction'),()=>decision(false),'portal-ghost-btn');}
  if(id)button(t('تصدير كشف الدفعة CSV','Export batch CSV'),()=>lmMilkDownload(state,selected,source,month.value,stage),'portal-ghost-btn');
 }
 month.onchange=()=>load();picker.onchange=()=>selectBatch(picker.value);el('[data-refresh]').onclick=()=>load(id);await load();
}
(function(){
 const payroll=lmAnnualRaisePreview;lmAnnualRaisePreview=function(){payroll();lmMilkMount();};
 const director=lmDirectorPayrollView;lmDirectorPayrollView=function(){director();lmMilkMount();};
})();

/* Agreed access-policy reference. It is deliberately not a mass-permission grant:
   each workflow is enabled only when its server-side checks are implemented. */
const LM_APPROVED_HR_POLICY=Object.freeze([
 ['لوحة التحكم','Dashboard','2 • 20 • 778','—','—'],
 ['الموظفون','Employees','2 • 20 • 778 • 128 • 120 • 522','778 • 128 • 120 • 522','إضافة: 778 • 128'],
 ['المرتبات','Payroll','122 • 110 • 2 • 778','122 • 110 • 2','122 إعداد ← 110 اعتماد ← 2 إغلاق'],
 ['الإشعارات والطلبات','Notifications','778 • 128 • 120 • 522','778 • 128 • 120 • 522','إضافة/حذف/اعتماد: 778 • 128'],
 ['الحضور والانصراف','Attendance','2 • 20 • 778 • 128 • 120 • 522','778 • 128 • 120 • 522','778 • 128 • 120 • 522'],
 ['القرارات الإدارية','Administrative decisions','778 • 128؛ الطباعة فقط: 2 • 20','778 • 128','—'],
 ['الجزاءات والتحقيقات','Discipline & investigations','20 • 778 • 128 • 120 • 522','20 • 778','20 • 778'],
 ['التقارير والإحصائيات','Reports','2 • 20 • 778 • 128','—','—'],
 ['أرصدة الإجازات','Leave balances','2 • 20 • 778 • 128 • 120 • 522؛ مديرو الإدارات: إدارتهم','778 • 128 • 120 • 522','مدير الإدارة ← HR؛ إجازات المديرين/بدون مرتب: 2 ← HR'],
 ['تقييم الأداء','Performance appraisal','2؛ 20 مراجعة؛ مديرو الإدارات: إدارتهم','2؛ 20 ومديرو الإدارات: موظفوهم فقط','2 الاعتماد والنسبة والتحويل المالي'],
 ['الأذون الشخصية','Personal permissions','778 • 128 • 120 • 522؛ مدير الإدارة: اعتماد في نطاقه','—','مدير الإدارة ← 778 • 128 • 120 • 522'],
 ['المأموريات','Missions','20 • 778 • 128 • 120 • 522؛ مديرو الإدارات: إدارتهم','20 • 778 • مدير الإدارة في نطاقه','مدير الإدارة ← 778 • 128 • 120 • 522'],
 ['Bradford Factor','Bradford Factor','2 • 20؛ مديرو الإدارات: إدارتهم','—','—'],
 ['مركز خدمة الموظفين','Employee service centre','20 • 778 • 128 • 120 • 522؛ 2 للسلف','حسب الخدمة','سلف: 2 ← 20؛ دعم فني: 126 • 356؛ ESS: 778'],
 ['إدارة الحسابات والصلاحيات','Accounts & permissions','778 • 356 (المرجعية الجديدة؛ القائم مستمر)','778 • 356 بعد اختبار التفويض','—'],
 ['العيادة','Clinic','20 • 778 • 128 • 120 • 522؛ الطبيب','الطبيب للقرار الطبي','20 • 778 • 128؛ طباعة تحويل: 778 • 128'],
 ['الشكاوى والمقترحات','Suggestions & complaints','20 • 778','غير مسموح بالحذف أو تعديل الأصل','20 • 778 تحويل للإدارة'],
 ['الشات','HR chat','778 الكل؛ 128 • 120 • 522 محادثاتهم والطلبات','لا حذف أو تعديل','778 • 128 • 120 • 522 رد'],
 ['التوظيف والاستقطاب','Recruitment','20 • 778 • 128؛ مدير الإدارة المعني بعد الاعتماد','20 • 778','20 • 778 • 128؛ مدير الإدارة بعد الموافقة'],
 ['مكتبة النماذج','Forms library','20 • 778 • 128 • 120 • 522','778 • 128','معاينة وطباعة'],
]);
function lmPolicyReferenceMount(){
 if(!portalIsAdmin())return;const root=document.getElementById('hr-accounts-view');if(!root||root.querySelector('[data-lm-approved-policy]'))return;
 const panel=document.createElement('details');panel.dataset.lmApprovedPolicy='1';panel.className='hr-panel mt-4 lm-dir-panel';
 const h=document.createElement('summary');h.className='font-bold cursor-pointer text-sky-300';h.textContent=hrText('مرجع الصلاحيات المعتمدة — 20 تاب','Approved access-policy reference — 20 tabs');
 const p=document.createElement('p');p.className='text-sm my-3';p.textContent=hrText('مرجع للخطة الجديدة وليس تفعيلًا جماعيًا للحسابات؛ الصلاحيات الحالية تبقى كما هي حتى تفعيل كل مسار واختباره. حافز اللبن متاح الآن من مصفوفة الحسابات للكود 122 و110 و2.','Reference only; existing accounts stay unchanged until each workflow is enforced and tested. Milk bonus has individual account permissions for 122, 110 and 2.');
 const body=document.createElement('div');panel.append(h,p,body);root.append(panel);
 lmDirectorTable(body,[hrText('التاب','Tab'),hrText('الاطلاع','View'),hrText('التعديل','Edit'),hrText('الاعتماد / النطاق','Approval / scope')],LM_APPROVED_HR_POLICY.map(r=>[hrText(r[0],r[1]),r[2],r[3],r[4]]));
}
(function(){const accounts=lmAccountsPage;lmAccountsPage=function(){accounts();lmPolicyReferenceMount();};})();

/* Forms library — sanitized, plain-text templates. No sample employee information or
   signed original documents are embedded or uploaded. Formal service approvals remain separate. */
const LM_FORMS_BUILTIN=Object.freeze({
 medical_referral:{title:'خطاب تحويل مرضى',body:'شركة لاكتو مصر لإنتاج الألبان وأغذية الأطفال\n\nالسيد الأستاذ الدكتور / مدير إدارة اللجان الطبية بالعاشر من رمضان\nتحية طيبة وبعد،\nيرجى من سيادتكم توقيع الكشف الطبي على:\n\nالاسم / {{name}}\nالرقم القومي / {{nationalId}}\nرقم التأمين الصحي / {{healthInsurance}}\nتاريخ التعيين / {{hireDate}}\nالعمل الحالي / {{job}}\nتاريخ الإبلاغ / {{reportedDate}}\nتاريخ الانقطاع / {{absenceDate}}\nسابق حضور جلسات عن تلك المدة / {{priorSessions}}\nسابق تطبيق القرار 259 لسنة 95 / {{priorDecision}}\nسابق العرض على لجنة العجز المرضي / {{priorMedicalBoard}}\nحالة التعيين / {{employmentStatus}}\n\nمرفق بيان بالإجازات المرضية خلال العام الحالي والعامين الماضيين وصورة بطاقة الرقم القومي على الوجهين.\nهذه البيانات صدرت على مسؤولية جهة العمل.\n\nوتفضلوا بقبول فائق الاحترام والتقدير.\n\nرئيس قسم شئون العاملين                 مدير إدارة الموارد البشرية\nالتوقيع: ....................                 التوقيع: ....................'},
 medical_statement:{title:'بيان إجازات اللجان الطبية',body:'شركة لاكتو مصر لإنتاج الألبان وأغذية الأطفال\n\nالرقم / {{code}}\nالاسم / {{name}}\nالوظيفة / {{job}}\nتاريخ الالتحاق / {{hireDate}}\nالسنة / {{year}}\n\nالفترة من — إلى / عدد الأيام / التقرير الطبي / نوع الإجازة / التوصية\n{{medicalPeriods}}\n\nرئيس قسم شئون العاملين                 مدير إدارة الموارد البشرية\nالتوقيع: ....................                 التوقيع: ....................'},
 income_certificate:{title:'شهادة دخل',body:'تشهد شركة لاكتو مصر لإنتاج الألبان وأغذية الأطفال (ش.م.م.) والكائن مقرها بالمنطقة الصناعية 6أ قطعة رقم 131 بمدينة العاشر من رمضان بأن السيد/السيدة {{name}} يعمل/تعمل لديها بوظيفة {{job}} بالإدارة {{department}}.\n\nبيان الدخل المعتمد / {{incomeDetails}}\n\nوقد أعطيت هذه الشهادة بناءً على طلبه/طلبها لتقديمها إلى {{destination}} دون أدنى مسؤولية على الشركة قبل حقوق الغير.\nأي كشط أو تعديل في هذه الشهادة يعد لاغيًا.\n\nتحريرًا في: {{date}}\n\nمدير إدارة الموارد البشرية والشئون الإدارية\nالتوقيع: ....................'},
 document_receipt:{title:'إقرار استلام أصل مستند من الملف',body:'أقر أنا الموقع أدناه / {{name}}، كود {{code}}، بأنني قد تسلمت أصل المستند / {{document}} لاستخدامه في / {{purpose}}، على أن أقوم بإعادته لقسم شئون العاملين في موعد أقصاه 15 يومًا من تاريخ استلامه.\n\nالاسم / {{name}}\nالرقم القومي / {{nationalId}}\nالتاريخ / {{date}}\n\nالتوقيع / ..............................\nالبصمة / ..............................'}
});
const LM_FORM_FIELDS={name:'اسم الموظف',code:'الكود',job:'الوظيفة',department:'الإدارة',hireDate:'تاريخ التعيين',nationalId:'الرقم القومي',healthInsurance:'رقم التأمين الصحي',reportedDate:'تاريخ الإبلاغ',absenceDate:'تاريخ الانقطاع',priorSessions:'سابق حضور جلسات',priorDecision:'سابق تطبيق القرار',priorMedicalBoard:'سابق العرض على لجنة العجز',employmentStatus:'حالة التعيين',year:'السنة',medicalPeriods:'تفاصيل الفترات والتقارير الطبية',incomeDetails:'بيان الدخل المعتمد',destination:'الجهة الموجه إليها',date:'تاريخ التحرير',document:'المستند',purpose:'الغرض'};
function lmFormsAllowedAction(code,action){return ['view','create','edit','delete'].includes(action);}
function lmFormsAccess(access,action){return lmPortalHasPermission(access,'forms-library',action);}
async function lmFormsRequire(action){if(portalIsAdmin())return;const a=await lmPortalRequirePermission('forms-library',action),v=(await db.ref('portal_access/'+a.uid).once('value')).val();if(!lmFormsAccess(v,action))throw Error('ACCESS_DENIED');}
function lmFormsTokens(body){return [...new Set([...String(body||'').matchAll(/\{\{([a-zA-Z][a-zA-Z0-9_]{0,40})\}\}/g)].map(m=>m[1]))];}
function lmFormsRender(body,values){return String(body||'').replace(/\{\{([a-zA-Z][a-zA-Z0-9_]{0,40})\}\}/g,(_,k)=>String(values[k]||'....................'));}
function lmFormsPrint(title,body){
 const win=window.open('','_blank');if(!win){lmDialog(hrText('المتصفح منع نافذة الطباعة، اسمح بفتحها وحاول ثانية','Browser blocked printing window; allow popups and try again'));return;}
 const esc=escapeHtml;win.document.open();win.document.write('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>'+esc(title)+'</title><style>@page{size:A4;margin:25mm}body{font-family:Arial,sans-serif;font-size:14pt;line-height:1.9;color:#111}h1{text-align:center;font-size:18pt;margin:0 0 22pt}.body{white-space:pre-wrap;overflow-wrap:anywhere}.note{text-align:center;margin:24pt 0 0;font-size:10pt;color:#555}@media print{button{display:none}}</style></head><body><h1>'+esc(title)+'</h1><div class="body">'+esc(body)+'</div><div class="note">نموذج للمعاينة والطباعة — يلزم اعتماد الجهة المختصة</div><button onclick="window.print()">طباعة</button></body></html>');win.document.close();
}
async function lmFormsLibrary(){
 const root=document.getElementById('hr-forms-library-view');if(!root)return;
 root.innerHTML=hrFeatureShell(hrText('مكتبة النماذج','Forms library'),hrText('معاينة النماذج وطباعتها وملء البيانات المسموح بها. الاعتمادات الرسمية تبقى في مساراتها.','Preview, print and fill authorized fields. Formal approvals remain in their original workflows.'),'<div class="hr-panel lm-dir-panel" data-forms-host></div>');
 const host=root.querySelector('[data-forms-host]'),t=hrText;
 try{await lmFormsRequire('view');const snap=await db.ref('forms_library_templates').once('value');if(!host.isConnected)return;
 const custom=snap.val()||{},catalog={...LM_FORMS_BUILTIN,...custom},can=a=>portalIsAdmin()||lmFormsAccess(lmPortalNavigationAccess,a);
 host.innerHTML='<div class="lm-dir-filters"><label>'+t('النموذج','Template')+'<select class="hr-feature-input" data-template></select></label><label>'+t('ربط بموظف من الملفات المصرح بها','Link an authorized employee record')+'<select class="hr-feature-input" data-employee><option value="">'+t('فارغ — نموذج عام','Blank — generic template')+'</option></select></label></div><div class="flex flex-wrap gap-2 mb-4" data-actions></div><div class="lm-dir-filters" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))" data-fields></div><div data-preview style="max-width:800px;margin:18px auto;background:white;color:#17212f;padding:clamp(16px,4vw,38px);border-radius:8px;line-height:1.9;text-align:right;white-space:pre-wrap;overflow-wrap:anywhere" dir="rtl"></div>';
 const temp=host.querySelector('[data-template]'),employee=host.querySelector('[data-employee]'),fields=host.querySelector('[data-fields]'),preview=host.querySelector('[data-preview]'),actions=host.querySelector('[data-actions]');
 for(const [id,v] of Object.entries(catalog)){const o=document.createElement('option');o.value=id;o.textContent=v.title;temp.append(o);}
 // Uses only already-authorized employee data. Do not fetch extra employee records from this module.
 for(const e of allEmployees||[]){const c=String(getEmployeeCode(e)||'');if(!/^\d+$/.test(c))continue;const o=document.createElement('option');o.value=c;o.textContent=c+' — '+getEmployeeName(e);employee.append(o);}
 let values={};
 const current=()=>catalog[temp.value];
 function resetFields(){values={date:essCairoDay(Date.now()),year:essCairoDay(Date.now()).slice(0,4)};const emp=allEmployees.find(e=>String(getEmployeeCode(e))===employee.value);if(emp){Object.assign(values,{name:getEmployeeName(emp),code:employee.value,job:getEmployeeJob(emp),department:getEmployeeDept(emp),hireDate:lm3Hire(emp)||'',nationalId:String(getField(emp,'الرقم القومى','الرقم القومي','national_id','nationalId')||'')});}
  fields.replaceChildren();for(const k of lmFormsTokens(current()?.body)){const l=document.createElement('label');l.textContent=LM_FORM_FIELDS[k]||k;const e=document.createElement(['medicalPeriods','incomeDetails','purpose'].includes(k)?'textarea':'input');e.className='hr-feature-input';e.value=values[k]||'';e.oninput=()=>{values[k]=e.value;draw();};l.append(e);fields.append(l);}draw();}
 function draw(){preview.replaceChildren();const h=document.createElement('h2');h.style.cssText='font-size:20px;font-weight:bold;text-align:center;margin-bottom:16px';h.textContent=current()?.title||'';const text=document.createElement('div');text.textContent=lmFormsRender(current()?.body,values);const foot=document.createElement('p');foot.style.cssText='font-size:12px;text-align:center;color:#555;margin-top:20px';foot.textContent='نموذج للمعاينة والطباعة — يلزم اعتماد الجهة المختصة';preview.append(h,text,foot);}
 function button(label,fn){const b=document.createElement('button');b.type='button';b.className='portal-ghost-btn';b.textContent=label;b.onclick=async()=>{try{await fn();}catch(e){await lmDialog(t('تعذر التنفيذ: ','Action failed: ')+(e.code||e.message));}};actions.append(b);return b;}
 button(t('طباعة النموذج','Print template'),async()=>{await lmFormsRequire('view');lmFormsPrint(current().title,lmFormsRender(current().body,values));});
 async function editor(editId=''){const v=editId?custom[editId]:null;if(editId&&!v)return;await lmFormsRequire(v?'edit':'create');
  const dialog=document.createElement('dialog');dialog.className='hr-panel lm-dir-panel';dialog.style.cssText='position:fixed!important;inset:0!important;margin:auto!important;width:min(780px,94vw)!important;max-height:90vh;overflow:auto;color:inherit';dialog.innerHTML='<h2 class="font-bold text-lg mb-3">'+t('تحرير نموذج نصي','Edit text template')+'</h2><label>'+t('اسم النموذج','Template title')+'<input class="hr-feature-input" maxlength="120" data-title></label><label>'+t('النص — يمكن استخدام حقول الربط مثل {{name}} و{{code}}','Body — use fields such as {{name}} and {{code}}')+'<textarea class="hr-feature-input" rows="12" maxlength="12000" data-body></textarea></label><div class="flex gap-2 mt-3"><button class="portal-action-btn" data-save>'+t('حفظ','Save')+'</button><button class="portal-ghost-btn" data-close>'+t('إلغاء','Cancel')+'</button></div>';
  dialog.querySelector('[data-title]').value=v?.title||'';dialog.querySelector('[data-body]').value=v?.body||'';dialog.querySelector('[data-close]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());
  dialog.querySelector('[data-save]').onclick=async()=>{try{await lmFormsRequire(v?'edit':'create');const title=dialog.querySelector('[data-title]').value.trim(),body=dialog.querySelector('[data-body]').value.trim();if(!title||!body)throw Error(t('أدخل العنوان والنص','Enter title and body'));const key=editId||db.ref('forms_library_templates').push().key;await db.ref('forms_library_templates/'+key).set({title,body,actorUid:portalAuth.currentUser.uid,updatedAt:firebase.database.ServerValue.TIMESTAMP});dialog.close();lmFormsLibrary();}catch(e){await lmDialog(t('تعذر الحفظ: ','Save failed: ')+(e.code||e.message));}};
  document.body.append(dialog);dialog.showModal();}
 if(can('create'))button(t('إضافة نموذج نصي','Add text template'),()=>editor());
 if(can('edit'))button(t('تعديل نموذج مضاف','Edit custom template'),()=>custom[temp.value]?editor(temp.value):lmDialog(t('هذه نسخة نمطية مبدئية؛ لإعداد نسخة قابلة للتعديل استخدم إضافة نموذج.','This is a starter template; add a custom template to edit your own version.')));
 if(can('delete'))button(t('حذف نموذج مضاف','Delete custom template'),async()=>{if(!custom[temp.value])return lmDialog(t('لا يمكن حذف نموذج مبدئي من الكود','Starter template cannot be deleted here'));if(!await lmDialog(t('حذف النموذج المضاف؟','Delete custom template?'),true))return;await lmFormsRequire('delete');await db.ref('forms_library_templates/'+temp.value).remove();lmFormsLibrary();});
 temp.onchange=employee.onchange=resetFields;resetFields();
 }catch(e){if(host.isConnected)host.textContent=t('تعذر فتح المكتبة: ','Cannot open library: ')+(e.code||e.message);}
}

/* Payroll cycle: versioned source, sparse draft changes, independent Finance and Director
   reviews; locks are enforced by database rules. Existing payroll arithmetic is reused. */
function lmPayrollCycleConfirm(message){return lmDialog(message,true);}
const LM_PC_ROOTS=['payroll_cycle_sources','payroll_cycle_drafts','payroll_cycle_submissions','payroll_cycle_finance_reviews','payroll_cycle_director_returns','payroll_cycle_final'];
const LM_PC_INPUT=['gross','insurance','phone','transport','glasses','bonus','meal','overtime','other','penalty','loan','medical','absence','lateness'];
const LM_PC_MANUAL={phone:['بدل الهاتف','Phone'],transport:['بدل الانتقال','Transport'],glasses:['النظارات','Glasses'],bonus:['الحوافز','Bonus'],meal:['الوجبة','Meal'],other:['استحقاقات أخرى','Other earnings'],loan:['السلف','Loans'],medical:['الخصم الطبي','Medical']};
const LM_PC_CALC=['earning','deductions','net','insuranceEmployee','employerInsurance','tax','martyrs'];
function lmPayrollCycleAllowedAction(code,action){return lmPortalEligibleAction('payroll-cycle',action);}
function lmPayrollCycleAccess(access,action='view'){return lmWorkflowPermission(access,'payroll-cycle',action);}
async function lmPayrollCycleRequire(action='view'){
 if(portalIsAdmin()){if(action==='view')return {uid:portalAuth.currentUser.uid,code:'778',role:'admin'};throw Error('ACCESS_DENIED');}
 const a=await lmPortalRequirePermission('payroll-cycle',action),live=(await db.ref('portal_access/'+a.uid).once('value')).val();
 if(portalAuth.currentUser?.uid!==a.uid||!lmPayrollCycleAccess(live,action))throw Error('ACCESS_DENIED');return a;
}
function lmPayrollCycleRow(input,config){
 const clean=Object.fromEntries(LM_PC_INPUT.map(k=>[k,lmPayRound(Number(input[k]??0))]));
 for(const k of LM_PC_INPUT)if(!Number.isFinite(clean[k])||clean[k]<0||clean[k]>1e9)throw Error('INVALID_AMOUNT: '+k);
 clean.included=input.included!==false&&input.included!==0;clean.insured=input.insured!==false;clean.secondary=input.secondary===true;
 const calc=lmPayCalc(clean,config),values=Object.fromEntries(LM_PC_CALC.map(k=>[k,calc[k]]));
 if(Object.values(values).some(v=>!Number.isFinite(v)||v<0||v>1e9))throw Error('INVALID_PAYROLL_RESULT');
 return {input:clean,calc:values};
}
function lmPayrollCycleRows(source,draft){
 const rows={};for(const [code,base] of Object.entries(source.rows||{})){
  const row=draft?.rows?.[code]||base,check=lmPayrollCycleRow(row.input,source.config);
  if(LM_PC_CALC.some(k=>check.calc[k]!==row.calc[k]))throw Error('CALCULATION_MISMATCH: '+code);
  if(LM_PC_INPUT.concat(['included','insured','secondary']).some(k=>!Object.hasOwn(LM_PC_MANUAL,k)&&base.input[k]!==row.input[k]))throw Error('LOCKED_INPUT_MISMATCH: '+code);
  rows[code]={...row,name:base.name};
 }
 if(Object.keys(draft?.rows||{}).some(c=>!rows[c]))throw Error('UNKNOWN_EMPLOYEE');
 return rows;
}
async function lmPayrollCyclePublishSource(month){
 if(!portalIsAdmin())throw Error('ADMIN_REQUIRED');
 if(month!==lmPayrollState.month)throw Error(hrText('اختر نفس الدورة أولاً في ورشة الحساب','Select the same cycle in the calculation workbench first'));
 await lmPayLinkAttendance();
 const l=lmPayAttendanceLink,readiness=lmPayReadiness();
 if(month!==lmPayrollState.month||l.month!==month||!l.cycleComplete||!l.period||l.period.id!==month||!lmPayCycleIsClosed(l.period)||l.issues.length||readiness.issues.length||!readiness.count)throw Error(hrText('الدورة غير مكتملة أو توجد أخطاء بمصدر الحضور أو بيانات الأجر؛ راجع ورشة الحساب','Cycle incomplete or source data has issues; review the calculation workbench'));
 if(!await lmPayrollCycleConfirm(hrText('هل راجعت جميع حالات الحضور والورديات والجزاءات والتسويات غير المحسومة؟ سيتم تثبيت بيانات الحساب الحالية كمصدر إعداد (دون صرف).','Have you reviewed attendance, shifts, sanctions and unresolved settlements? Freeze the current calculation source without payment?')))return false;
 if(month!==lmPayrollState.month||l.month!==month||!l.cycleComplete||l.period?.id!==month||l.issues.length)throw Error('SOURCE_CHANGED');
 const config=Object.fromEntries(['taxPhone','taxTransport','taxGlasses','insuranceMin','insuranceMax'].map(k=>[k,lmPayrollState[k]])),rows={};
 for(const e of lmPayCycleEmployees(l.period)){const code=String(getEmployeeCode(e));if(!/^\d+$/.test(code)||rows[code])throw Error('INVALID_EMPLOYEE_CODE');rows[code]={...lmPayrollCycleRow(lmPayEmployee(e),config),name:String(getEmployeeName(e)||code)};}
 const p=l.period;await db.ref('payroll_cycle_sources/'+month).set({start:p.start,endExclusive:p.endExclusive,config,rows,publishedAt:firebase.database.ServerValue.TIMESTAMP,actorUid:portalAuth.currentUser.uid});return true;
}
function lmPayrollCycleMount(){
 const root=document.getElementById('hr-payroll-view');if(!root||root.querySelector('[data-lm-payroll-cycle]')||(!portalIsAdmin()&&!lmPayrollCycleAccess(lmPortalNavigationAccess)))return;
 const panel=document.createElement('details');panel.dataset.lmPayrollCycle='1';panel.className='hr-panel lm-dir-panel mb-4';
 panel.innerHTML='<summary class="font-bold text-xl cursor-pointer text-sky-300">'+hrText('إعداد واعتماد دورة المرتبات','Prepare and approve payroll cycle')+'</summary><div data-host class="mt-4"></div>';
 const h=root.querySelector('h1');if(h)h.after(panel);else root.prepend(panel);let ready=false;panel.addEventListener('toggle',()=>{if(panel.open&&!ready){ready=true;lmPayrollCycleWorkspace(panel.querySelector('[data-host]'));}});if(!portalIsAdmin())panel.open=true;
}
async function lmPayrollCycleWorkspace(host){
 const t=hrText,esc=escapeHtml;
 host.innerHTML='<div class="lm-dir-filters" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))"><label>'+t('دورة المرتبات','Payroll cycle')+'<input type="month" class="hr-feature-input" data-month></label><label>'+t('نسخة المراجعة','Revision')+'<select class="hr-feature-input" data-revision></select></label><button class="portal-ghost-btn" data-refresh>'+t('تحديث','Refresh')+'</button></div><p data-message role="status" class="my-3"></p><div data-body></div>';
 const month=host.querySelector('[data-month]'),rev=host.querySelector('[data-revision]'),msg=host.querySelector('[data-message]'),body=host.querySelector('[data-body]');
 month.value=lmPayrollState.month||essCairoDay(Date.now()).slice(0,7);
 let source=null,drafts={},subs={},fin={},returns={},final=null,selected='',access=null,version=0,dirty=false,changes={};
 const tell=(s,err=false)=>{msg.textContent=s;msg.className='my-3 '+(err?'text-red-300':'text-sky-300');};
 const can=a=>lmPayrollCycleAccess(lmPortalNavigationAccess,a);
 const path=(i,id='')=>LM_PC_ROOTS[i]+'/'+month.value+(id?'/'+id:'');
 const actor=()=>({actorUid:portalAuth.currentUser.uid,at:firebase.database.ServerValue.TIMESTAMP});
 const stage=id=>lmMilkStage(id,subs,fin,returns,final);
 function button(where,label,fn,cls='portal-action-btn'){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=async()=>{const locks=[...host.querySelectorAll('button,input,select')].filter(x=>!x.disabled);locks.forEach(x=>x.disabled=true);b.disabled=true;try{await fn();}catch(e){tell(t('تعذر التنفيذ: ','Action failed: ')+(e.code||e.message),true);}finally{locks.forEach(x=>x.disabled=false);b.disabled=false;}};where.append(b);}
 async function refresh(prefer=''){
  const n=++version;dirty=false;tell(t('جارٍ تحميل الدورة...','Loading cycle...'));body.replaceChildren();rev.replaceChildren();
  try{access=await lmPayrollCycleRequire();const snaps=await Promise.all(LM_PC_ROOTS.map((_,i)=>db.ref(path(i)).once('value')));if(n!==version||!host.isConnected)return;
   [source,drafts,subs,fin,returns,final]=snaps.map(s=>s.val());drafts=drafts||{};subs=subs||{};fin=fin||{};returns=returns||{};
   const ids=Object.keys(drafts).sort().reverse();for(const id of ids){const o=document.createElement('option');o.value=id;o.textContent=id+' — '+lmMilkStageText(stage(id));rev.append(o);}
   selected=(prefer&&drafts[prefer]?prefer:final?.batch||ids[0])||'';rev.value=selected;changes={...(drafts[selected]?.rows||{})};tell('');draw();
  }catch(e){if(n===version)tell(t('تعذر تحميل الدورة: ','Cannot load cycle: ')+(e.code||e.message),true);}
 }
 function draw(){
  body.replaceChildren();const actions=document.createElement('div');actions.className='flex flex-wrap gap-2 my-3';body.append(actions);
  if(portalIsAdmin()&&!Object.keys(drafts).length&&!final)button(actions,t('تثبيت مصدر ورشة الحساب للدورة','Freeze calculation source'),async()=>{if(await lmPayrollCyclePublishSource(month.value))await refresh();});
  if(!source){const p=document.createElement('p');p.textContent=t('لا يوجد مصدر حساب معتمد للإعداد لهذه الدورة؛ يلزم تثبيته من ورشة الحساب أولاً.','No preparation source for this cycle; freeze the calculation workbench first.');body.append(p);return;}
  const editable=!!selected&&stage(selected)==='DRAFT'&&can('edit'),entry=drafts[selected],state=selected?stage(selected):'';
  const note=document.createElement('p');note.className='text-sm my-2';note.textContent=source.start+' — '+source.endExclusive+' ('+t('نهاية حصرية','exclusive end')+') • '+(selected?lmMilkStageText(state):t('مصدر الإعداد — دون مسودة','Preparation source — no draft'))+' • '+t('الأجر والحضور والجزاءات مثبتة من المصدر؛ التعديلات اليدوية فقط.','Gross, attendance and sanctions are frozen; manual adjustments only.');body.append(note);
  if(fin[selected]?.note||returns[selected]?.note){const p=document.createElement('p');p.textContent=t('ملاحظات المراجعة: ','Review notes: ')+(returns[selected]?.note||fin[selected]?.note);body.append(p);}
  if(can('create')&&!final)button(actions,t('إنشاء مسودة جديدة','Create draft'),async()=>{await lmPayrollCycleRequire('create');if(dirty)throw Error(t('احفظ التعديلات الحالية أولاً','Save current changes first'));const id=db.ref(path(1)).push().key;
   await db.ref(path(1,id)).set({actorUid:portalAuth.currentUser.uid,updatedAt:firebase.database.ServerValue.TIMESTAMP,sourceVersion:source.publishedAt,previousVersion:0,...(entry&&state==='RETURNED'&&Object.keys(changes).length?{rows:changes}:{})});await refresh(id);});
  if(editable)button(actions,t('حفظ المسودة','Save draft'),async()=>{await lmPayrollCycleRequire('edit');lmPayrollCycleRows(source,{rows:changes});await db.ref(path(1,selected)).set({actorUid:portalAuth.currentUser.uid,updatedAt:firebase.database.ServerValue.TIMESTAMP,sourceVersion:source.publishedAt,previousVersion:entry.updatedAt,...(Object.keys(changes).length?{rows:changes}:{})});await refresh(selected);});
  if(selected&&state==='DRAFT'&&can('delete'))button(actions,t('حذف المسودة','Delete draft'),async()=>{await lmPayrollCycleRequire('delete');if(await lmPayrollCycleConfirm(t('حذف هذه المسودة غير المرسلة؟','Delete this unsubmitted draft?'))){await db.ref(path(1,selected)).remove();await refresh();}},'portal-ghost-btn text-red-300');
  if(selected&&state==='DRAFT'&&can('submit')&&can('edit'))button(actions,t('إرسال للحسابات','Submit to Finance'),async()=>{await lmPayrollCycleRequire('submit');if(dirty)throw Error(t('احفظ المسودة أولاً','Save draft first'));lmPayrollCycleRows(source,entry);if(await lmPayrollCycleConfirm(t('إرسال النسخة وتجميدها للمراجعة؟','Submit and lock this revision?'))){await db.ref(path(2,selected)).set({...actor(),draftVersion:entry.updatedAt});await refresh(selected);}});
  async function decision(kind){
   const stageAction=state==='FINANCE'?'finance_approve':'final_approve';await lmPayrollCycleRequire(stageAction);lmPayrollCycleRows(source,entry);let note='';
   if(kind==='RETURNED'){const answer=await fahdDialog(t('إرجاع للتعديل','Return for correction'),t('اكتب سبب الإرجاع','Enter the return reason'),'confirm',[t('السبب','Reason')]);note=String(answer?.[0]||'').trim();if(!note)return;if(note.length>500)throw Error('NOTE_TOO_LONG');}
   else if(!await lmPayrollCycleConfirm(t('تأكيد اعتماد هذه النسخة بعد مراجعتها؟','Confirm approval of this reviewed revision?')))return;
   if(stageAction==='finance_approve')await db.ref(path(3,selected)).set({...actor(),decision:kind,note});
   else if(kind==='RETURNED')await db.ref(path(4,selected)).set({...actor(),note});
   else await db.ref(path(5)).set({...actor(),batch:selected});
   await refresh(selected);
  }
  if(selected&&(can('finance_approve')&&state==='FINANCE'||can('final_approve')&&state==='DIRECTOR')){button(actions,state==='FINANCE'?t('اعتماد الحسابات','Finance approval'):t('الاعتماد النهائي وقفل الدورة','Final approval and cycle lock'),()=>decision('APPROVED'));button(actions,t('إرجاع للتعديل','Return for correction'),()=>decision('RETURNED'),'portal-ghost-btn');}
  if(state==='FINAL'&&can('final_approve'))button(actions,t('نشر صافي وشامل الدورة','Publish approved gross and net'),async()=>{
   const a=await lmPayrollCycleRequire('final_approve'),rows=lmPayrollCycleRows(source,entry);
   if(!await lmPayrollCycleConfirm(t('نشر مبالغ النسخة المعتمدة فقط دون إجراء تحويل بنكي؟','Publish approved amounts only, without bank transfer?')))return;
   const published=(await db.ref('payroll_published').once('value')).val()||{},updates={};
   for(const [code,row] of Object.entries(rows)){const old=published[code]?.[month.value];if(old){if(old.gross!==row.input.gross||old.net!==row.calc.net)throw Error('EXISTING_PAYROLL_CONFLICT: '+code);continue;}updates['payroll_published/'+code+'/'+month.value]={gross:row.input.gross,net:row.calc.net,actorUid:a.uid,updatedAt:firebase.database.ServerValue.TIMESTAMP};}
   if(Object.keys(updates).length)await db.ref().update(updates);tell(t('تم نشر مبالغ الدورة المعتمدة.','Approved cycle amounts published.'));
  });
  let rows;try{rows=lmPayrollCycleRows(source,{rows:changes});}catch(e){actions.replaceChildren();tell(e.message,true);return;}
  const cards=document.createElement('div');cards.className='lm-dir-kpis';const sum=k=>Object.values(rows).reduce((n,r)=>n+(k==='gross'?r.input.gross:r.calc[k]),0);
  lmDirectorKPIs(cards,[[t('الموظفون','Employees'),Object.keys(rows).length],[t('إجمالي الشامل','Gross total'),lmPayMoney(sum('gross'))],[t('إجمالي الصافي','Net total'),lmPayMoney(sum('net'))]]);body.append(cards);
  const search=document.createElement('input');search.className='hr-feature-input my-3';search.placeholder=t('بحث بالكود أو الاسم','Find code or name');body.append(search);
  const table=document.createElement('div');body.append(table);
  function renderTable(){
   const q=search.value.trim().toLowerCase(),list=Object.entries(rows).filter(([c,r])=>(c+' '+r.name).toLowerCase().includes(q));
   lmDirectorTable(table,[t('الكود','Code'),t('الموظف','Employee'),t('الشامل','Gross'),t('الإضافي','Overtime'),t('الاستحقاقات','Earnings'),t('الاستقطاعات','Deductions'),t('الصافي','Net'),t('التفاصيل','Details')],list.map(([c,r])=>{
    const b=document.createElement('button');b.className='portal-ghost-btn';b.textContent=editable?t('مراجعة / تعديل','Review / edit'):t('مراجعة','Review');b.onclick=()=>editRow(c,r);
    return [c,r.name,lmPayMoney(r.input.gross),lmPayMoney(r.input.overtime),lmPayMoney(r.calc.earning),lmPayMoney(r.calc.deductions),lmPayMoney(r.calc.net),b];
   }));
  }
  function editRow(c,r){
   const dlg=document.createElement('dialog');dlg.className='hr-panel lm-dir-panel';dlg.style.cssText='position:fixed!important;inset:0!important;margin:auto!important;width:min(720px,95vw)!important;max-height:90vh;overflow:auto;color:inherit';const h=document.createElement('h2');h.className='font-bold text-xl mb-3';h.textContent=c+' — '+r.name;dlg.append(h);
   const fields=document.createElement('div');fields.className='lm-dir-filters';dlg.append(fields);const vals={...r.input};
   for(const k of LM_PC_INPUT){const label=document.createElement('label');label.textContent=LM_PC_MANUAL[k]?t(...LM_PC_MANUAL[k]):({gross:t('الأجر الشامل','Gross'),insurance:t('أجر الاشتراك','Insured wage'),overtime:t('الإضافي','Overtime'),penalty:t('الجزاءات','Sanctions'),absence:t('الغياب','Absence'),lateness:t('التأخير','Lateness')})[k];const input=document.createElement('input');input.className='hr-feature-input';input.type='number';input.min='0';input.step='0.01';input.value=vals[k];input.readOnly=!editable||!Object.hasOwn(LM_PC_MANUAL,k);input.oninput=()=>{vals[k]=input.value===''?NaN:Number(input.value);};label.append(input);fields.append(label);}
   const summary=document.createElement('p');summary.textContent=(r.input.included?t('البدلات ضمن الشامل • ','Allowances included in gross • '):t('البدلات تضاف للشامل • ','Allowances paid separately • '))+t('الضريبة: ','Tax: ')+lmPayMoney(r.calc.tax)+' • '+t('التأمين: ','Insurance: ')+lmPayMoney(r.calc.insuranceEmployee)+' • '+t('صندوق الشهداء: ','Martyrs fund: ')+lmPayMoney(r.calc.martyrs);dlg.append(summary);
   if(editable){button(dlg,t('تطبيق على المسودة','Apply to draft'),async()=>{await lmPayrollCycleRequire('edit');const nr=lmPayrollCycleRow(vals,source.config);changes[c]=nr;dirty=true;dlg.close();draw();tell(t('تعديلات غير محفوظة — اضغط حفظ المسودة','Unsaved changes — save the draft'));});if(changes[c])button(dlg,t('إلغاء تعديلات الموظف','Reset employee adjustments'),async()=>{await lmPayrollCycleRequire('edit');delete changes[c];dirty=true;dlg.close();draw();tell(t('تعديلات غير محفوظة','Unsaved changes'));},'portal-ghost-btn');}
   button(dlg,t('إغلاق','Close'),()=>dlg.close(),'portal-ghost-btn');dlg.addEventListener('close',()=>dlg.remove());document.body.append(dlg);dlg.showModal();
  }
  search.oninput=renderTable;renderTable();
 }
 async function switchCycle(){if(dirty&&!await lmPayrollCycleConfirm(t('تجاهل التعديلات غير المحفوظة؟','Discard unsaved changes?'))){month.value=month.dataset.loaded;return;}month.dataset.loaded=month.value;await refresh();}
 month.dataset.loaded=month.value;month.onchange=switchCycle;host.querySelector('[data-refresh]').onclick=switchCycle;
 rev.onchange=async()=>{if(dirty&&!await lmPayrollCycleConfirm(t('تجاهل التعديلات غير المحفوظة؟','Discard unsaved changes?'))){rev.value=selected;return;}dirty=false;selected=rev.value;changes={...(drafts[selected]?.rows||{})};tell('');draw();};
 await refresh();
}
(function(){const payroll=lmAnnualRaisePreview;lmAnnualRaisePreview=function(){if(!portalIsAdmin()&&lmPayrollCycleAccess(lmPortalNavigationAccess)){const root=document.getElementById('hr-payroll-view');if(root){root.innerHTML='<h1 class="text-2xl font-bold mb-3">'+hrText('دورة المرتبات','Payroll cycle')+'</h1>';lmMilkMount();}}else payroll();lmPayrollCycleMount();};const director=lmDirectorPayrollView;lmDirectorPayrollView=function(){director();lmPayrollCycleMount();};})();
