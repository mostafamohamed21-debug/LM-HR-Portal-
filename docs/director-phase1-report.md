# المرحلة الأولى — الحساب المستقل للمدير التجاري والفني
التاريخ: 16 ديسمبر 2026

## التغيير
- الدور الثابت `commercial_technical_director` للكود 2 فقط، منفصل عن `staff` و`security` والأدمن.
- إصدار دعوة بكود التفعيل وفق آلية البورتال الحالية؛ قراءة الدور من الدعوة بعد إثبات التفعيل، والتحقق من تطابقه داخل Firebase. لم يتغير اسم حساب Firebase Authentication أو مسار ESS.
- الصلاحيات الثابتة: الرئيسية، الموظفون (عرض)، نتائج الحضور المنشورة (عرض)، المرتبات المنشورة (عرض)، تقييم الأداء (عرض التقييمات المرسلة والمعتمدة).
- التحويل الصريح لحساب البورتال الحالي للكود 2 من إدارة الحسابات إن كان staff، دون تغيير UID أو كلمة المرور أو حساب ESS. الدعوة القديمة المعلقة يمكن إلغاؤها وإعادة إصدارها؛ لا تحويل تلقائي للحسابات.
- صلاحيات الإدارات الأخرى وعملياتها لم تتغير؛ ليس للمدير التجاري والفني أي صلاحية إنشاء/تعديل/حذف/اعتماد في هذه المرحلة.
- مسار تقييم المديرين المباشر منفصل عن مسار مراجعة تقييمات الموظفين. الحفظ وتقييم المديرين والاعتماد النهائي والتقييم السنوي مراحل لاحقة، وليست مفعلة هنا.
- قواعد حضور المديرين المنشور `manager_attendance_results` استعيدت حرفياً من نسخة قواعد إلغاء الجزاءات السابقة، مع إضافة قراءة المدير التجاري والفني فقط.
- الملفان المرسلان firbase.txt و firbase(1).txt متطابقان بايتاً ببايت (43 مساراً رئيسياً). كلاهما يفتقد `disciplinary_incidents` و `manager_attendance_results`. استعيدت القاعدتان من firebase_disciplinary_cancel_rules(1).json التي تتطابق في جميع المسارات المشتركة مع الملفين، مع الحفاظ على المسارات الأحدث الخاصة بتسوية الجزاءات والتقييم والصلاحيات. قاعدة الجزاءات مستعادة حرفياً، دون أي توسيع لصلاحيات المدير التجاري والفني. جميع المسارات الأخرى في النسخة السابقة للدور المستقل لم تتغير.

## نتائج الاختبارات المنفذة
Firebase Database Emulator v4.11.2 وFirebase Auth Emulator، مشروع وهمي `demo-lm-director`، بيانات مصطنعة؛ لم يتم الاتصال ببيانات المصنع الفعلية.
- 69 اختبار سماح/منع ناجح على محرك قواعد Firebase الفعلي.
- 7 مجموعات اختبار لحساب Firebase Authentication والتفعيل والدخول وحارس الصلاحيات من دوال app.js الفعلية. اختبار Node يستخدم persistence من نوع NONE بدلاً من SESSION؛ عرض المتصفح وإعادة التحميل على الموقع المنشور لم يُختبرا.
- فحص JavaScript Syntax وفحص JSON نجحا.
- 76 حالة/مجموعة ناجحة إجمالاً؛ اختبار واجهة الإنتاج بعد نشر القواعد لا يزال مطلوباً.

## إعادة الاختبار
نفّذ من جذر المستودع باستخدام Node.js 20+ وJava 21:
```sh
npm install --no-save --no-package-lock firebase-tools@15.40.0 @firebase/rules-unit-testing firebase
npx firebase --config firebase.director-test.json emulators:exec --project demo-lm-director --only database,auth "node tests/director-rules.test.cjs && node tests/director-auth.test.cjs"
```
إذا كان النظام يستخدم Proxy، تأكد من استثناء 127.0.0.1 وlocalhost منه.

## النشر الفعلي
1. احفظ نسخة احتياطية من قواعد Realtime Database الموجودة في Firebase Console.
2. قارنها بملف القواعد المرسل. إذا كانت مختلفة أو تحتوي على مسارات إضافية، شغّل:
   `python tools/patch_director_rules.py actual-export.json candidate.json`
   ثم راجع الفرق وشغّل اختبارات Emulator على القواعد الناتجة قبل نشرها.
3. انشر القواعد المعدلة في Firebase Console أولاً؛ لا تغيّر قواعد Authentication أو حسابات ESS.
4. أعد نشر البورتال، ثم من حساب الأدمن اختر الكود 2. إذا كان له حساب Portal قائم، استخدم زر التحويل الصريح؛ إذا لم يكن له حساب، أصدر كود تفعيل جديد. إذا كان له كود قديم معلق بدور staff، ألغِه وأعد الإصدار.
5. فعّل الحساب بكود الموظف 2 والكود الصادر وكلمة مرور وتأكيد، ثم سجّل الدخول. اختبر الصفحات الخمس وعدم ظهور الحسابات أو صلاحيات التعديل أو الاعتماد، وإعادة تحميل الصفحة، وإيقاف الحساب وإعادة تنشيطه. اختبر حسابات الأدمن 778 وHR 20 والمرتبات 122 والأمن ومدير إدارة وحساب ESS للكود 2.
6. لا تعتبر هذه المرحلة معتمدة للإنتاج قبل اختبار المستخدم على البورتال المنشور.

## سجل التنفيذ
PASS deny: director role for other code
PASS deny: director invite with payroll approval
PASS allow: issue director invitation
PASS deny: unauthenticated invitation role read
PASS deny: read role before claim
PASS deny: incorrect proof
PASS allow: director activation claim
PASS allow: read issued role after claim
PASS allow: read issued permissions
PASS deny: reuse claim
PASS deny: downgrade issued role
PASS deny: inject administrative permission
PASS allow: create independent account
PASS allow: login reads own access record
PASS deny: read other accounts
PASS deny: self permission update
PASS allow: all employee records
PASS allow: company attendance projection
PASS allow: published salaries
PASS allow: manager submissions
PASS allow: approved appraisal records
PASS deny: payroll draft
PASS deny: employee edit
PASS deny: attendance edit
PASS deny: payroll edit
PASS deny: appraisal write before phase 2
PASS deny: security directory
PASS deny: issue another account
PASS allow: admin stop director
PASS deny: stopped director read
PASS allow: admin reactivate director
PASS allow: reactivated director read
PASS allow: staff manager department query
PASS deny: staff manager cross department
PASS allow: staff manager scoped attendance
PASS deny: staff manager cross department attendance
PASS deny: staff manager director review
PASS allow: manager creates incident in own department
PASS allow: manager reads own department incident
PASS deny: manager reads incident outside own department
PASS deny: manager creates incident outside own department
PASS deny: manager cannot approve incident with spoofed UID
PASS allow: manager approves own department incident
PASS deny: manager cannot cancel approved incident
PASS deny: director cannot read disciplinary records in phase one
PASS deny: director cannot write disciplinary incident
PASS deny: ESS cannot read disciplinary records
PASS allow: admin cancels approved incident
PASS deny: admin cannot delete incident audit history
PASS allow: admin publishes manager attendance
PASS deny: ordinary manager cannot edit published attendance
PASS deny: ESS cannot read manager attendance projection
PASS allow: staff manager submission unchanged
PASS allow: payroll staff existing view
PASS allow: HR manager existing all employee view
PASS deny: HR manager without payroll permission
PASS allow: security existing directory view
PASS allow: ESS code 2 still reads own record
PASS deny: ESS code 2 cannot read director submissions
PASS allow: ESS code 128 own record
PASS deny: ESS code 128 other employee
PASS allow: regular staff issue
PASS allow: regular staff claim
PASS allow: regular staff create
PASS allow: admin existing account list
PASS deny: admin cannot assign director role to different code
PASS deny: admin cannot grant director extra permissions
PASS allow: admin explicitly converts existing code 2 staff UID
PASS deny: converted account cannot edit payroll
TOTAL PASSED: 69
PASS actual app createFirstPassword with Firebase Auth and RTDB emulators
PASS actual app lmPortalStaffLogin accepted independent role
PASS actual page authorization allow/deny
PASS actual central authorization blocks edits and payroll approval
PASS incorrect password denied
PASS stopped account denied at login
PASS independent portal activation did not change ESS code 2
TOTAL AUTH/APP PASSED: 7
