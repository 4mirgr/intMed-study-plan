(function(global){
 'use strict';
 var dictionary=Object.create(null),originalText=new WeakMap(),elementTextHistory=new WeakMap(),originalAttributes=new WeakMap(),optionValues=new WeakMap(),directions=new WeakMap(),current='fa',pending=false,observing=false,observer;
 var persian=/[\u0600-\u06ff]/,letters=/[\u0620-\u064a\u066e-\u06d3\u06fa-\u06fc]/;
 var skipSelector='[data-i18n-content],[data-user-content],textarea,input,[contenteditable],#userLabel,.admin-user-name,.annotation-text,.annotation-context,.topic-note,.hl-note-text,.msg-body,.message-body,.ticket-message-text,.review-artifact-preview';
 function normalize(value){return String(value).normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u064b-\u065f]/g,'').replace(/\u200c/g,' ').replace(/\s+/g,' ').trim();}
 function digits(value){return String(value).replace(/[۰-۹٠-٩]/g,function(ch){var n='۰۱۲۳۴۵۶۷۸۹'.indexOf(ch);return String(n<0?'٠١٢٣٤٥٦٧٨٩'.indexOf(ch):n);}).replace(/٪/g,'%').replace(/٫/g,'.');}
 function register(entries){if(!entries||typeof entries!=='object')return;Object.keys(entries).forEach(function(key){if(typeof entries[key]==='string'&&key.length<3000&&entries[key].length<5000)dictionary[normalize(key)]=entries[key];});}
 function lines(data){data.split('\n').forEach(function(line){var tab=line.indexOf('\t');if(tab>0){var item={};item[line.slice(0,tab)]=line.slice(tab+1);register(item);}});}
 lines(`این بخش هنوز محتوایی ندارد.\tThere is no material in this section yet.
باز کردن کارگاه این مبحث\tOpen topic workshop
کارگاه‌های من\tMy workshops
در حال آماده‌کردن کارگاه…\tLoading your workshop…
بارگیری کارگاه کامل نشد. دوباره تلاش کنید.\tThe workshop could not load. Please try again.
آموزش تکمیلی من\tMy supplementary lesson
ادم (Edema)\tEdema
سندرم نفروتیک؛ ادم و درمان حمایتی\tNephrotic syndrome: edema and supportive care
آسیت (Ascites)\tAscites
ورود\tSign in
ورود به IntMed\tSign in to IntMed
نام کاربری\tUsername
رمز عبور\tPassword
نام کاربری یا رمز عبور اشتباه است.\tThe username or password is incorrect.
عضویت\tSign up
ثبت‌نام\tSign up
عضویت در IntMed\tCreate an IntMed account
فراموشی اطلاعات ورود؟\tForgot your sign-in details?
بازیابی دسترسی\tRecover access
ایمیل ثبت‌شدهٔ حسابتان را وارد کنید تا لینک امن تنظیم رمز جدید برایتان ارسال شود.\tEnter your account email to receive a secure password-reset link.
ایمیل یا نام کاربری\tEmail or username
ارسال لینک بازیابی رمز\tSend password-reset link
به مشکل خوردید؟ پیام به مدیریت\tNeed help? Contact the administrator
به مشکل خوردید؟ به مدیریت تیکت بگذارید\tNeed help? Submit a support ticket
بازگشت به ورود\tBack to sign in
بازگشت به صفحه ورود\tBack to the sign-in page
نام و نام خانوادگی\tFull name
ایمیل پاسخ\tReply email
شرح مشکل\tDescribe the problem
ثبت تیکت\tSubmit ticket
تنظیم رمز جدید\tSet a new password
رمز جدید را دوبار وارد کنید.\tEnter your new password twice.
رمز جدید\tNew password
تکرار رمز جدید\tConfirm new password
ذخیرهٔ رمز جدید\tSave new password
تکرار رمز عبور\tConfirm password
رمز عبور را دوباره وارد کنید\tEnter the password again
حداقل ۸ نویسه\tAt least 8 characters
الزامی\tRequired
۳ تا ۶۴ حرف انگلیسی، عدد، نقطه، خط تیره یا زیرخط\t3–64 Latin letters, digits, periods, hyphens or underscores
آخرین مدرک تحصیلی\tHighest qualification
مدرک تحصیلی\tQualification
مدرک تحصیلی را انتخاب کنید\tSelect your qualification
دانشجوی پزشکی\tMedical student
اینترن\tMedical intern
پزشکی عمومی\tGeneral practice
پزشک عمومی\tGeneral practitioner
رزیدنت\tResident
رزیدنت سال ۱\tFirst-year resident (R1)
رزیدنت سال ۲\tSecond-year resident (R2)
رزیدنت سال ۳\tThird-year resident (R3)
رزیدنت سال ۴\tFourth-year resident (R4)
متخصص\tSpecialist
متخصص / اتندینگ\tSpecialist / attending
اتندینگ\tAttending
فلوشیپ\tFellowship
فوق تخصص\tSubspecialist
سایر\tOther
پرستار\tNurse
پرستاری\tNursing
نقش آموزشی خوداظهاری\tSelf-reported learning role
نقش آموزشی را انتخاب کنید.\tSelect your learning role.
نقش یا مدرک را انتخاب کنید\tSelect your role or qualification
نقش یا مدرک را از گزینه‌های فهرست انتخاب کنید.\tSelect a role or qualification from the list.
رشته\tSpecialty
استان\tProvince
جست‌وجو و انتخاب رشته\tSearch and select a specialty
جست‌وجو و انتخاب استان\tSearch and select a province
نام رشته یا حوزه تحصیلی\tSpecialty or field of study
نام رشته یا حوزه تحصیلی را بنویسید\tEnter your specialty or field of study
نام رشته برای گزینه سایر الزامی است.\tEnter your field when selecting Other.
نام رشته معتبر نیست.\tThe specialty name is invalid.
استان را از فهرست انتخاب کنید.\tSelect a province from the list.
کد نظام پزشکی / شماره دانشجویی\tMedical registration / student number
کد نظام/دانشجویی\tRegistration / student number
کیبورد عددی باز می‌شود؛ اعداد فارسی و عربی خودکار به انگلیسی تبدیل می‌شوند.\tThe numeric keyboard opens; Persian and Arabic digits are converted automatically.
شماره موبایل\tMobile number
مثلاً 09123456789\tFor example: 09123456789
اعداد فارسی و عربی خودکار یکسان‌سازی می‌شوند.\tPersian and Arabic digits are normalized automatically.
ایمیل تأیید و بازیابی حساب\tAccount verification and recovery email
ایمیل تأییدشدهٔ ورود و بازیابی\tVerified sign-in and recovery email
ایمیل\tEmail
نام و نام خانوادگی، نام کاربری، رمز عبور، مدرک تحصیلی و ایمیل الزامی‌اند.\tFull name, username, password, qualification and email are required.
این ایمیل قبلاً ثبت شده است.\tThis email is already registered.
این ایمیل قبلاً ثبت شده است. اگر رمز را به خاطر ندارید، از بازیابی رمز عبور استفاده کنید.\tThis email is already registered. Use password recovery if you do not remember the password.
بازیابی رمز عبور\tReset password
ثبت‌نام شما دریافت شد.\tYour registration was received.
پس از تأیید ایمیل، با نام کاربری و رمز حساب خود وارد شوید.\tAfter verifying your email, sign in with your account username and password.
ارسال به مدیر (واتساپ)\tSend to administrator (WhatsApp)
کپی اطلاعات\tCopy details
متوجه شدم\tUnderstood
اطلاع‌رسانی دربارهٔ حساب کاربری و ایمیل‌ها\tAccount and email information
مدیریت امن حساب کاربری، ارسال ایمیل‌های فعال‌سازی و بازیابی رمز عبور IntMed از طریق زیرساخت Supabase انجام می‌شود. لینک‌های فعال‌سازی که برای حساب شما و از طرف این سایت ارسال می‌شوند، معتبر و امن هستند.\tIntMed uses Supabase for secure accounts, activation emails and password recovery. Activation links sent for your account by this site are valid account links.
برای حفظ امنیت، این لینک‌ها را فقط برای حساب خودتان استفاده کنید و آن‌ها را برای دیگران نفرستید.\tUse these links only for your own account and do not forward them.
تنظیمات همگام‌سازی\tSync settings
پیشرفت، پروفایل، پیام‌ها و هایلایت‌هات ذخیره می‌شن تا بین دستگاه‌ها همگام بمونن. توکن اتصال رو از مدیریت سایت بگیر.\tYour progress, profile, messages and highlights sync across devices. Obtain the connection token from the administrator.
توکن را وارد کن\tEnter the token
ذخیره و اتصال\tSave and connect
انصراف\tCancel
قطع اتصال این دستگاه\tDisconnect this device
دسترسی سریع\tQuick access
کاربر فعلی\tCurrent user
پنل کاربری\tAccount panel
پیام‌ها\tMessages
در حال اتصال...\tConnecting…
وضعیت اتصال و همگام‌سازی\tConnection and sync status
تغییر حالت تاریک/روشن\tSwitch light / dark mode
اتصال برای ذخیره‌سازی\tConnect to save
خروج\tSign out
جمع‌کردن نوار بالا\tCollapse header
جمع‌کردن/بازکردن نوار بالا\tCollapse / expand header
بازکردن نوار بالا\tExpand header
داشبورد\tDashboard
بخش آموزشی\tLearning
تصاویر و الگوریتم‌ها\tImages and algorithms
مدیریت\tAdministration
کلاس درس\tClassroom
کلاس درس شخصی\tPersonal classroom
کلاس درس شما آماده شروع است\tYour classroom is ready to begin
هنوز وصل نیستی.\tYou are not connected yet.
ذخیره‌سازی حساب خودکار است. در صورت قطع اتصال، اینترنت خود را بررسی و دوباره تلاش کنید.\tAccount data saves automatically. If disconnected, check your connection and retry.
اتصال الان\tConnect now
فضای شخصی مطالعه\tYour study workspace
مسیر یادگیری من\tMy learning path
قدم‌های کوچک، مرور هدفمند و پیشرفت قابل مشاهده\tSmall steps, focused review and visible progress
خبرهای محصول\tProduct updates
تازه‌های IntMed\tWhat is new in IntMed
قابلیت‌هایی که تجربهٔ مطالعه و مدیریت حساب شما را بهتر می‌کنند.\tFeatures that improve studying and account management.
نمونه‌های واقعی لام خون محیطی (PBS)\tPeripheral blood smear examples (PBS)
جست‌وجوی کامل آموزش و دفتر شخصی مرتب‌تر\tFull learning search and an organized notebook
کتابخانهٔ تصاویر و الگوریتم‌ها\tImage and algorithm library
نصب روی دستگاه و دسترسی آفلاین امن\tInstall the app and use secure offline access
برنامه‌ریزی با تاریخ شمسی و تقویم شخصی\tPersian-date planning and personal calendars
مرکز پیام و پنل حساب مستقل\tMessage center and account panel
نشست امن‌تر در دستگاه‌های عمومی\tSafer sessions on shared devices
آمار شخصی مطالعه\tPersonal study statistics
فعالیت هفتهٔ جاری؛ شنبه تا جمعه\tThis week's activity: Saturday to Friday
زمان فعال محتوا؛ زمانِ تب پنهان یا بی‌فعالیتی طولانی محاسبه نمی‌شود.\tActive study time excludes hidden tabs and extended inactivity.
ادامهٔ مسیر\tContinue studying
مرور پیشنهادی\tSuggested review
برچسب‌های من\tMy tags
فیلتر برچسب\tFilter tags
همه\tAll
مهم\tImportant
نیاز به مرور\tNeeds review
مطالعه‌شده\tStudied
کارنامهٔ تمرین تستی\tPractice results
خلاصهٔ چهارگزینه‌ای‌ها در بالا و جزئیات نوبت‌های هر مبحث در پایین نمایش داده می‌شود. نتیجهٔ KF/PMP خودارزیابی است؛ این نتایج نمرهٔ آزمون رسمی نیستند.\tThe MCQ summary appears above and topic attempts below. KF/PMP is self-assessed; these are practice results, not official exam scores.
علاقه‌مندی‌های من\tMy favorites
مسیر کوتاه به مباحث محبوب شما\tQuick access to your favorite topics
برنامهٔ شخصی مطالعه\tPersonal study plan
هدف روزانه\tDaily goal
هدف روزانه به دقیقه\tDaily goal in minutes
دقیقه\tminutes
ثبت هدف\tSave goal
پیشرفت هدف روزانه\tDaily-goal progress
مبحث\tTopic
جست‌وجوی مبحث…\tSearch topics…
تاریخ شمسی\tPersian calendar date
انتخاب از تقویم\tChoose a date
بازکردن تقویم شمسی\tOpen the Persian calendar
ساعت شروع\tStart time
ساعت شروع (تهران)\tStart time (Tehran)
مدت (دقیقه)\tDuration (minutes)
ثبت برنامه و ارسال یادآوری\tSave plan and send reminder
یادداشت‌ها و هایلایت‌ها\tNotes and highlights
جست‌وجو در نوشته‌ها و هایلایت‌های شخصی\tSearch personal notes and highlights
جست‌وجو در نوشته‌ها، هایلایت‌ها و مباحث\tSearch notes, highlights and topics
یادداشت‌های من\tMy notes
هایلایت‌های من\tMy highlights
خروجی دفتر من\tExport my notebook
خروجی PDF\tExport PDF
PDF یادداشت‌ها\tNotes PDF
PDF هایلایت‌ها\tHighlights PDF
یادداشت‌ها و هایلایت‌ها فقط از حساب خودتان و در دو فایل PDF مجزا آماده می‌شوند.\tNotes and highlights are exported only from your account, as two separate PDF files.
پروفایل و تنظیمات حساب\tProfile and account settings
تکمیل یا ویرایش مشخصات\tComplete or edit your profile
این مشخصات فقط برای خودتان و مدیر سایت قابل مشاهده است.\tOnly you and the site administrator can view these details.
ذخیره اطلاعات\tSave details
ذخیره اطلاعات حساب\tSave account details
نام کاربری و امنیت حساب\tUsername and account security
دریافت لینک تغییر رمز\tGet a password-change link
تغییر ایمیل به تأیید از مسیر امن ایمیل نیاز دارد؛ تا آن زمان ایمیل قبلی معتبر می‌ماند.\tAn email change requires secure email confirmation; your existing email remains valid until then.
خبرنامه\tNewsletter
خبرنامهٔ ایمیلی به‌روزرسانی سایت\tSite-update email newsletter
فعال\tActive
ارتباط با مدیریت\tContact administration
پیام‌ها و تیکت‌ها\tMessages and tickets
ارسال پیام یا تیکت به مدیر\tSend a message or ticket to the administrator
پیام‌های شما و پاسخ مدیریت فقط در همین بخش نمایش داده می‌شوند.\tYour messages and administrator replies appear only in this section.
پیام یا سوالت رو اینجا بنویس...\tWrite your message or question here…
ارسال پیام\tSend message
بررسی پیام‌های جدید\tCheck new messages
مرکز مدیریت\tAdministration center
کاربران\tUsers
همه کاربران\tAll users
وضعیت حساب\tAccount status
وضعیت\tStatus
بازه\tRange
معیار\tMetric
هفت روز\tSeven days
سی روز\tThirty days
از شروع ثبت آمار\tSince tracking began
زمان فعال\tActive time
بازشدن محتوا\tContent opens
کاربران یکتا\tUnique users
علامت مطالعه‌شده\tMarked studied
بیشترین بازشدن محتوا\tMost opened content
توزیع وضعیت مباحث کاربران\tDistribution of topic study status
فعالیت کاربران در هفت روز اخیر\tUser activity over the last seven days
محبوب‌ترین مباحث\tMost popular topics
خروجی CSV آمار مباحث\tExport topic statistics as CSV
به‌روزرسانی آمار\tRefresh statistics
آمار از نصب این نسخه ثبت می‌شود؛ بازشدن صفحه، اثبات خواندن کامل آن نیست.\tTracking starts with this version. Opening content does not prove it was fully read.
هر کاربر برای هر مبحث یک لایک دارد؛ این آمار تعداد بازدید نیست.\tEach user can like a topic once. These are not view counts.
خروجی PDF دفتر مطالعهٔ کاربران\tExport user notebooks as PDF
فقط اطلاعات کاربر انتخاب‌شده در خروجی قرار می‌گیرد. در پنجرهٔ چاپ، Save as PDF را انتخاب کنید.\tOnly the selected user's data is exported. Choose Save as PDF in the print dialog.
فقط یادداشت‌ها\tNotes only
فقط هایلایت‌ها\tHighlights only
خروجی دفتر شخصی\tExport personal notebook
ثبت درخواست\tSubmit request
+ افزودن درخواست ثبت‌نام\t+ Add registration request
عنوان\tTitle
ارسال اعلان آزمایشی\tSend test notification
راه‌اندازی اعلان‌ها · اتصال سرویس‌دهنده لازم است\tNotification setup · provider connection required
بررسی هر دو اتصال\tCheck both connections
نتیجهٔ دکمهٔ بررسی اتصال، وضعیت زندهٔ کلیدها و اتصال هر سرویس را نشان می‌دهد.\tConnection checks show the current configuration and connection state of each service.
تلگرام: بررسی نشده\tTelegram: not checked
ایمیل: بررسی نشده\tEmail: not checked
بررسی اتصال\tCheck connection
راهنمای قدم‌به‌قدم تلگرام\tTelegram setup guide
پیداکردن گفت‌وگوی من با بات\tFind my bot chat
فعال‌سازی دریافت فایل و Forward\tEnable file and forwarded-message intake
راهنمای قدم‌به‌قدم ایمیل\tEmail setup guide
بررسی اتصال ایمیل\tCheck email connection
تابع‌ها و زیرساخت سرور نصب شده‌اند. برای فعال‌شدن ارسال، کلیدهای محرمانهٔ سرویس‌دهنده را فقط در Supabase ذخیره کنید؛ رمز یا کلید را در چت یا کد سایت وارد نکنید.\tServer functions and infrastructure are installed. Store provider secrets only in Supabase to enable delivery; never put passwords or keys in chat or site code.
راهنمای فعال‌سازی نام مدیر، بازیابی و تیکت\tAdministrator-name, recovery and ticket guide
پیام‌های بازیابی دسترسی\tAccess-recovery messages
صندوق بازبینی محتوای تلگرام\tTelegram content review inbox
برای دریافت پیش‌نویس‌ها، صندوق را به‌روزرسانی کنید.\tRefresh the inbox to retrieve drafts.
به‌روزرسانی صندوق\tRefresh inbox
نوع منبع\tSource type
نوع محتوای ورودی\tInput content type
همهٔ انواع منبع\tAll source types
همهٔ منابع\tAll sources
تشخیص خودکار\tAutomatic detection
بانک سؤال و پاسخنامه\tQuestion bank and answer key
متن آموزشی / درسنامه\tEducational text / lesson
بازه\tRange
خروجی‌های آماده\tPrepared outputs
پیش‌نویس محتوا\tContent draft
منتظر پردازش\tAwaiting processing
منتظر تأیید\tAwaiting approval
تأییدشده برای ادغام\tApproved for integration
در صف انتشار\tQueued for publication
منتشرشده\tPublished
ردشده\tRejected
خطای انتشار\tPublication error
نیازمند رسیدگی\tNeeds attention
آمادهٔ بازبینی\tReady for review
محل انتشار\tPublication destination
دستهٔ آموزشی\tCategory
درس / مبحث\tLesson / topic
نام درس یا مبحث را بنویسید…\tEnter a lesson or topic name…
نوع مقصد\tDestination type
منبع\tSource
درس / متن\tLesson / text
تصویر\tImage
الگوریتم\tAlgorithm
جدول\tTable
نمودار\tChart
نوار و tracing\tTracing
رادیولوژی\tRadiology
پاتولوژی\tPathology
تصویر بالینی\tClinical image
PBS · لام خون محیطی\tPBS · peripheral blood smear
منبع هاریسون · استفاده خصوصی\tHarrison source · private use
منبع تألیفی\tOriginal authored source
منبع آزاد اینترنتی\tOpenly licensed web source
منبع نامشخص\tUnknown source
خلاصهٔ نکات طلایی\tHigh-yield summary
یک پاراگراف دقیق و مرتبط با مهم‌ترین نکات این محتوا\tOne precise paragraph summarizing the key points
بازبینی کنترل‌شده\tControlled review
بازسازی از شواهد پیش‌نویس\tRebuild from draft evidence
حذف از صف بازبینی\tRemove from review queue
تأیید و انتشار روی سایت\tApprove and publish to the site
تأیید برای ادغام\tApprove for integration
محتوای آماده و محل انتشار را بررسی و تأیید کرده‌ام.\tI have reviewed and approved the prepared content and its destination.
مرحلهٔ دوم · چه چیزی ساخته شود؟\tStep 2 · What should be created?
درسنامهٔ کامل\tFull lesson
فلش‌کارت\tFlashcards
سؤال چهارگزینه‌ای\tMultiple-choice questions
ساخت خروجی‌های انتخاب‌شده\tCreate selected outputs
فقط خروجی‌هایی که واقعاً لازم دارید انتخاب کنید؛ این کار مصرف اعتبار و زمان را کم می‌کند.\tSelect only the outputs you need to reduce time and credit use.
نمایش موارد بیشتر\tShow more
چاپ / ذخیره PDF\tPrint / save PDF
آماده‌سازی PDF\tPreparing PDF
جست‌وجو\tSearch
جست‌وجوی سریع\tQuick search
جست‌وجو در بخش آموزشی\tSearch learning content
راهنمای استفاده از بخش آموزشی\tLearning section guide
ابتدا دسته و سپس مبحث را انتخاب کنید؛ یا از جست‌وجوی بالا کمک بگیرید.\tChoose a category, then a topic, or use search above.
نام مبحث، نشانهٔ بالینی، درمان یا عبارت داخل درس را در جست‌وجوی زیر بنویسید.\tSearch by topic, clinical feature, treatment or a phrase in the lesson.
جست‌وجو در نام مباحث و محتوای آموزشی؛ مثلاً انسفالیت یا آبسه مغزی\tSearch topic names and learning content, for example encephalitis or brain abscess
جست‌وجو، مطالعه، تست، هایلایت و یادداشت شخصی\tSearch, study, practice, highlight and take notes
بخش\tSection
همهٔ بخش‌ها\tAll sections
همهٔ مباحث نمایش داده می‌شوند.\tAll topics are shown.
بستن\tClose
پاک‌کردن\tClear
نوع\tType
محتوا\tContent
تصویر آموزشی\tEducational image
مثلاً الگوریتم درمان، ECG یا آمبولی ریه\tFor example: treatment algorithm, ECG or pulmonary embolism
فقط نشان‌شده‌ها\tBookmarked only
مرور تصویری و تصمیم‌گیری بالینی\tVisual review and clinical decisions
تازه دیده‌شده\tRecently viewed
ذخیره برای بعد\tSave for later
پیمایش فهرست انتخاب‌شده\tNavigate selected items
بعدی →\tNext →
← قبلی\t← Previous
حساب شما\tYour account
مدیر\tAdministrator
کاربر\tUser
معلق\tSuspended
نامشخص\tNot specified
ضعیف\tWeak
متوسط\tIntermediate
خوب\tGood
قطعی\tCertain
محتمل\tLikely
حدسی\tGuessed
مطالعه\tStudy
آزمون\tQuiz
چهارگزینه‌ای\tMultiple choice
چهارگزینه‌ای · تصحیح خودکار\tMultiple choice · automatically scored
آزمون چهارگزینه‌ای\tMultiple-choice quiz
آزمون ۴ گزینه‌ای\tFour-option quiz
آزمون چهارگزینه‌ای · پاسخ‌ها ذخیره می‌شوند\tMultiple-choice quiz · answers are saved
KF و PMP\tKF and PMP
KF/PMP · خودارزیابی\tKF/PMP · self-assessment
KF / PMP · پاسخ تشریحی و خودارزیابی\tKF / PMP · written answers and self-assessment
درست\tCorrect
نادرست\tIncorrect
ناقص\tPartial
ارزیابی‌نشده\tNot graded
در انتظار ارزیابی\tAwaiting grading
در انتظار خودارزیابی\tAwaiting self-assessment
پاسخ تشریحی\tAnswer explanation
پاسخ درست\tCorrect answer
پاسخ خودتان را بنویسید…\tWrite your answer…
نمایش پاسخ\tShow answer
پاسخ / پشت کارت\tAnswer / back of card
پرسش / روی کارت\tQuestion / front of card
پاسخ را وارد کنید.\tEnter an answer.
اول پاسخ رو بنویس.\tWrite your answer first.
گام بعدی را انتخاب کنید\tChoose the next step
بهترین پاسخ را انتخاب کنید\tChoose the best answer
ابتدا یک گزینه انتخاب کنید.\tSelect an option first.
پاسخ ثبت شده است\tAnswer recorded
پاسخ شما درست است.\tYour answer is correct.
این سناریو را دوباره مرور کنید.\tReview this case again.
هنوز پاسخ تستی ثبت نشده است.\tNo quiz answers have been recorded yet.
هنوز پاسخی در این نوبت ثبت نشده است.\tNo answers have been recorded in this attempt.
نوبت جدید با حفظ سابقه\tNew attempt, retaining history
پاسخ‌های ثبت‌شدهٔ این نوبت\tAnswers recorded in this attempt
یادداشت‌ها\tNotes
هایلایت‌ها\tHighlights
یادداشت‌های شخصی من\tMy personal notes
دفتر مطالعهٔ من\tMy study notebook
یادداشت مبحث\tTopic note
یادداشت کلی مبحث\tGeneral topic note
یادداشت کنار هایلایت\tNote beside highlight
یادداشت کوتاه دربارهٔ این مبحث...\tA short note about this topic…
یادداشت: اینجا کجا گیر کردی یا چی رو اشتباه فهمیدی؟\tNote: where did you get stuck or misunderstand something?
یادداشت و هایلایت\tNotes and highlights
هایلایت و یادداشت\tHighlights and notes
هایلایت ذخیره‌شده\tSaved highlight
هایلایت‌های شخصی شما اینجا نمایش داده می‌شوند.\tYour personal highlights appear here.
یادداشت‌های مبحث و نوشته‌های کنار هایلایت‌ها اینجا نمایش داده می‌شوند.\tTopic notes and notes beside highlights appear here.
رفتن به محل اصلی\tGo to the original location
رفتن به مبحث\tOpen topic
موردی با این جست‌وجو پیدا نشد.\tNo results match this search.
موردی با این فیلتر پیدا نشد.\tNo results match this filter.
موردی ثبت نشده است.\tNothing has been recorded yet.
برای مرور بعدی\tFor a later review
نیازمند مرور\tNeeds review
نیازمند تمرین\tNeeds practice
بارگذاری آزمون انجام نشد؛ دوباره تلاش کنید.\tThe quiz could not be loaded. Please retry.
بارگذاری کتابخانه انجام نشد؛ اتصال را بررسی و دوباره تلاش کنید.\tThe library could not be loaded. Check the connection and retry.
کتابخانه هنگام نخستین بازشدن بارگذاری می‌شود.\tThe library loads when first opened.
نشست پایان یافته؛ دوباره وارد شوید\tYour session expired. Sign in again.
نشست پایان یافته؛ دوباره وارد شوید.\tYour session expired. Sign in again.
برای ذخیره‌سازی وصل نیست\tNot connected for saving
آنلاین ✓\tOnline ✓
در حال ذخیره...\tSaving…
در حال ذخیره‌سازی...\tSaving…
خطا؛ دوباره تلاش کنید\tError; please retry
تلاش دوباره\tTry again
اتصال معتبر نیست\tThe connection is not valid
ارتباط برقرار نشد؛ دوباره تلاش کنید.\tCould not connect. Please retry.
ورود حساب تأیید نشد؛ اتصال و وضعیت حساب را بررسی کنید.\tAccount sign-in could not be verified. Check the connection and account status.
ورود حساب تأیید نشد؛ حساب فعال نیست یا دسترسی آن معلق شده است.\tSign-in was not approved; the account is inactive or access is suspended.
هیچ‌کدام از مسیرهای امن ورود پاسخ ندادند. این مشکل از مسیر شبکه یا سرویس حساب است و به معنی اشتباه بودن رمز نیست؛ کمی بعد دوباره تلاش کنید.\tNone of the secure sign-in routes responded. This is a network or account-service problem, not evidence of an incorrect password. Please retry shortly.
اطلاعات حساب ذخیره شد؛ شناسه و اطلاعات مطالعه تغییر نکرده‌اند ✓\tAccount details saved; your identity and study data are unchanged ✓
مشخصات ذخیره شد؛ اطلاعات مطالعه محفوظ است ✓\tProfile saved; study data is preserved ✓
نام کاربری نامعتبر است.\tThe username is invalid.
نام و نام خانوادگی الزامی است.\tFull name is required.
نام و نام خانوادگی را وارد کنید.\tEnter your full name.
نام کاربری، رمز عبور و نام الزامی‌اند.\tUsername, password and name are required.
این نام کاربری قبلاً انتخاب شده؛ نام دیگری وارد کنید.\tThis username is already taken. Choose another.
این نام کاربری یا ایمیل قبلاً استفاده شده است.\tThis username or email is already in use.
بازیابی ایمیلی هنوز پیکربندی نشده است.\tEmail recovery has not been configured yet.
ارسال درخواست ناموفق بود؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.\tThe request could not be sent. Check your connection and retry.
ذخیره نشد؛ دوباره تلاش کنید.\tNot saved. Please retry.
همگام‌سازی هنوز تمام نشده است؛ پس از برقراری اتصال دوباره تلاش کنید.\tSync has not finished. Retry after the connection is restored.
هدف باید بین ۵ تا ۷۲۰ دقیقه باشد.\tThe daily goal must be between 5 and 720 minutes.
مباحث را همراه تاریخ و زمان به برنامهٔ شخصی خود اضافه کنید.\tAdd topics with a date and time to your personal plan.
برای افزودن به تقویم، این برنامه را با ساعت شروع دوباره ثبت کنید.\tSave this plan again with a start time to add it to a calendar.
برنامه ثبت شد؛ در حال ارسال یادآوری ایمیلی…\tPlan saved; sending the email reminder…
برنامه ثبت و یادآوری به ایمیل تأییدشده ارسال شد.\tPlan saved and a reminder sent to your verified email.
برنامه ثبت شد؛ سرویس ایمیل تقویم هنوز روی سرور نصب نشده است.\tPlan saved; the calendar email service is not installed on the server yet.
مبحث، تاریخ شمسی، ساعت شروع و مدت معتبر وارد کنید.\tEnter a valid topic, Persian date, start time and duration.
خروجی آماده شد.\tThe export is ready.
مرورگر پنجرهٔ خروجی را مسدود کرده است؛ اجازهٔ بازشدن پنجره را بدهید.\tThe browser blocked the export window. Allow pop-up windows to continue.
کپی شد ✓\tCopied ✓
کپی خودکار در دسترس نیست؛ متن بالا را انتخاب و کپی کنید.\tAutomatic copying is unavailable. Select and copy the text above.
ارسال شد ✓\tSent ✓
ارسال انجام نشد.\tNot sent.
ارسال ناموفق بود.\tSending failed.
ثبت شد.\tSaved.
درخواست ثبت شد.\tRequest recorded.
پیام جدیدی وجود ندارد.\tThere are no new messages.
پیام خوانده‌نشده‌ای نیست\tNo unread messages
پیام ثبت شد؛ مدیریت می‌تواند از طریق ایمیل با شما تماس بگیرد.\tMessage recorded. The administrator can contact you by email.
پاسخ مدیریت IntMed\tIntMed administrator reply
ارسال پاسخ با برنامهٔ ایمیل\tReply using your email app
پاسخ ذخیره شد. برای ارسال ایمیل، لینک ارسال پاسخ را بزنید.\tReply saved. Use the reply link to send an email.
نمایش\tShow
مخفی کردن\tHide
ویرایش\tEdit
ویرایش متن\tEdit text
حذف\tDelete
تأیید / فعال‌سازی\tApprove / activate
نیازمند بررسی\tNeeds review
نیازمند اصلاح پیش از انتشار\tNeeds correction before publication
بازگشایی برای اصلاح یا بازخوانی\tReopen for correction or rereading
بازخوانی مستقل PDF\tIndependent PDF reread
استخراج تصاویر بدون بازسازی متن\tExtract images without rebuilding text
بازخوانی و تحلیل دوبارهٔ فایل اصلی\tReread and analyze the original file
منتظر پردازش\tAwaiting processing
بدون منبع ثبت‌شده\tNo source recorded
پیش‌نویس بدون عنوان\tUntitled draft
منبع تکمیلی\tSupplementary source
تألیفی\tAuthored
منبع تصویر\tImage source
مجوز تصویر\tImage license
اصلاحات ذخیره شد.\tChanges saved.
اصلاحات هنوز ذخیره نشده‌اند.\tChanges have not been saved yet.
ابتدا اصلاحات محتوا را ذخیره کنید.\tSave the content changes first.
ابتدا اصلاحات متن یا پاسخ‌ها را ذخیره کنید.\tSave text and answer changes first.
ابتدا موارد بازبینی علمی را اصلاح و نتیجهٔ بررسی را ثبت کنید.\tResolve the scientific review findings and record the outcome first.
نتیجهٔ بررسی ثبت شد.\tReview outcome recorded.
نتیجهٔ بررسی ثبت شده است.\tReview outcome has been recorded.
نتیجهٔ اصلاح یا بررسی را روشن توضیح دهید.\tClearly describe the correction or review outcome.
استخراج تصاویر در صف ثبت شد.\tImage extraction was queued.
استخراج تصاویر کامل شد؛ متن و تأیید قبلی محفوظ‌اند.\tImage extraction finished; existing text and approval are preserved.
استخراج تصاویر متوقف شد؛ متن و تأیید قبلی محفوظ‌اند.\tImage extraction stopped; existing text and approval are preserved.
پردازش کامل شد؛ خروجی‌ها برای بازبینی آماده‌اند.\tProcessing finished; the outputs are ready for review.
پیش‌نمایش دریافت نشد؛ برای تلاش دوباره مورد را باز کنید.\tThe preview could not be retrieved. Reopen the item to retry.
متن سؤال استخراج نشده است.\tThe question text has not been extracted.
گفت‌وگوی شما متصل شد. اکنون اعلان آزمایشی را امتحان کنید.\tYour chat is connected. Try a test notification now.
اعلان آزمایشی به تلگرام ارسال شد.\tA test notification was sent to Telegram.
یک ایمیل آزمایشی فقط به ایمیل مدیر فرستاده شد.\tA test email was sent only to the administrator.
ایمیل: آماده\tEmail: ready
ایمیل: تابع نصب نیست\tEmail: function not installed
ایمیل: تنظیمات ناقص\tEmail: incomplete configuration
ایمیل: نیاز به بررسی\tEmail: needs checking
تلگرام: آماده\tTelegram: ready
تلگرام: تنظیمات ناقص\tTelegram: incomplete configuration
تلگرام: نیاز به بررسی\tTelegram: needs checking
آمار به‌روزرسانی شد.\tStatistics updated.
هنوز داده‌ای برای این بازه و معیار ثبت نشده است.\tNo data is recorded for this range and metric yet.
هنوز مبحثی لایک نشده است.\tNo topics have been liked yet.
هنوز کاربری ثبت نشده.\tNo users have been registered yet.
نام\tName
کل کاربران\tTotal users
نشست\tSession
ورود مجدد\tSign in again
کاربری با این مشخصات پیدا نشد.\tNo user matches those details.
عمق آموزش\tTeaching depth
سطح آموزش\tLearning level
سطح آموزشی\tLearning level
مقدماتی\tFoundational
پایه\tBasic
پیشرفته\tAdvanced
مباحث مطالعه‌شده\tTopics marked studied
پنج سؤال بالینی با تحلیل\tFive clinical cases with explanations
اشتباهات رایج\tCommon mistakes
آزمون ترکیبی\tMixed quiz
مرور اشتباهات\tReview mistakes
انتخاب دوره\tChoose a course
انتخاب سال\tChoose year
انتخاب تاریخ شمسی\tChoose a Persian calendar date
ماه قبل\tPrevious month
ماه بعد\tNext month
امروز\tToday
شنبه\tSaturday
یکشنبه\tSunday
دوشنبه\tMonday
سه‌شنبه\tTuesday
چهارشنبه\tWednesday
پنجشنبه\tThursday
جمعه\tFriday
جنرال\tGeneral medicine
قلب و عروق\tCardiology
ریه\tPulmonology
کلیه\tNephrology
گوارش و کبد\tGastroenterology and hepatology
غدد و متابولیسم\tEndocrinology and metabolism
هماتولوژی و آنکولوژی\tHematology and oncology
روماتولوژی و ایمونولوژی\tRheumatology and immunology
عفونی\tInfectious diseases
اعصاب\tNeurology
مراقبت ویژه و اورژانس داخلی\tCritical care and internal medicine emergencies
مسمومیت\tToxicology
اختلالات مایعات، الکترولیت و اسید-باز\tFluid, electrolyte and acid–base disorders
اختلالات مایع مغزی-نخاعی (CSF)\tCerebrospinal fluid disorders (CSF)
سونوگرافی نقطه‌محور (POCUS)\tPoint-of-care ultrasound (POCUS)
نارسایی قلبی (Heart Failure)\tHeart failure
کاردیومیوپاتی و میوکاردیت\tCardiomyopathy and myocarditis
سندروم کرونری حاد / ایسکمی\tAcute coronary syndrome / ischemia
برادی‌آریتمی و اختلالات گره سینوسی/دهلیزی‌بطنی\tBradyarrhythmias and sinus / AV node disorders
تاکی‌آریتمی‌ها و آریتمی‌های بطنی\tTachyarrhythmias and ventricular arrhythmias
VT مونومورفیک پایدار و بیماری ساختاری قلب\tSustained monomorphic VT and structural heart disease
VT پلی‌مورفیک، VF، و سندرم‌های کانالوپاتی ژنتیک\tPolymorphic VT, VF and inherited channelopathies
تاکی‌کاردی‌های فوق‌بطنی (SVT)\tSupraventricular tachycardias (SVT)
فیبریلاسیون دهلیزی (AFib)\tAtrial fibrillation (AFib)
خواندن و تفسیر ECG\tECG interpretation
بیماری‌های دریچه‌ای\tValvular heart disease
پریکاردیت و تامپوناد\tPericarditis and tamponade
فشار خون بالا\tHypertension
پرفشاری خون ریوی\tPulmonary hypertension
بیماری‌های آئورت و عروق محیطی\tAortic and peripheral vascular disease
آسم\tAsthma
بیماری‌های بینابینی ریه (ILD)\tInterstitial lung disease (ILD)
آمبولی ریه / ترومبوآمبولی وریدی\tPulmonary embolism / venous thromboembolism
نارسایی تنفسی و ARDS\tRespiratory failure and ARDS
اختلالات خواب و آپنه\tSleep disorders and apnea
اپروچ به بیماری‌های کلیه و مجاری ادراری\tApproach to kidney and urinary tract disease
ازوتمی و اختلالات ادراری\tAzotemia and urinary abnormalities
آسیب حاد کلیه (AKI)\tAcute kidney injury (AKI)
بیماری مزمن کلیه (CKD)\tChronic kidney disease (CKD)
دیالیز در درمان بیماری‌های کلیوی\tDialysis in kidney disease
نفرولوژی مداخله‌ای\tInterventional nephrology
پیوند کلیه\tKidney transplantation
گلومرولونفریت‌ها\tGlomerulonephritis
بیماری کلیه پلی‌کیستیک و سایر بیماری‌های مادرزادی رشد و تکامل\tPolycystic kidney disease and other congenital developmental disorders
بیماری‌های توبولواینترستیشیال کلیه\tTubulointerstitial kidney disease
اختلالات ترومبوتیک عروق کلیه\tThrombotic disorders of the renal vasculature
سنگ‌های کلیوی\tKidney stones
انسداد مجرای ادراری\tUrinary tract obstruction
سندرم درد مثانه / سیستیت بینابینی\tBladder pain syndrome / interstitial cystitis
اختلالات الکترولیت و اسید-باز\tElectrolyte and acid–base disorders
کاندیدوری\tCandiduria
عفونت کاتتر دیالیز (PD و HD)\tDialysis catheter infections (PD and HD)
رابدومیولیز و میوپاتی\tRhabdomyolysis and myopathy
دیسفاژی\tDysphagia
کاهش وزن غیر ارادی\tUnintentional weight loss
خونریزی گوارشی\tGastrointestinal bleeding
زردی\tJaundice
اپروچ به بیمار مبتلا به بیماری گوارشی\tApproach to gastrointestinal disease
بیماری‌های مری\tEsophageal disease
سندرم روده تحریک‌پذیر\tIrritable bowel syndrome
بیماری دیورتیکولی و اختلالات شایع آنورکتال\tDiverticular disease and common anorectal disorders
نارسایی عروق مزانتر\tMesenteric ischemia
انسداد حاد روده\tAcute bowel obstruction
آپاندیسیت حاد\tAcute appendicitis
اپروچ به بیمار مبتلا به بیماری کبدی\tApproach to liver disease
ارزیابی آزمایشگاهی عملکرد کبد (LFTs)\tLaboratory assessment of liver function (LFTs)
هایپربیلی‌روبینمی\tHyperbilirubinemia
هپاتیت‌های ویروسی\tViral hepatitis
هپاتیت توکسیک و دارویی\tToxic and drug-induced hepatitis
هپاتیت مزمن\tChronic hepatitis
بیماری کبد الکلی\tAlcohol-associated liver disease
بیماری کبد چرب مرتبط با اختلال متابولیک و استئاتوهپاتیت\tMetabolic dysfunction-associated steatotic liver disease and steatohepatitis
سیروز و عوارض آن\tCirrhosis and its complications
بیماری‌های التهابی روده (IBD)\tInflammatory bowel disease (IBD)
پانکراتیت حاد\tAcute pancreatitis
پانکراتیت مزمن\tChronic pancreatitis
فیزیولوژی غده تیروئید\tThyroid physiology
هیپوتیروئیدی\tHypothyroidism
هایپرتیروئیدی\tHyperthyroidism
بیماری ندولار تیروئید و کانسر تیروئید\tThyroid nodules and thyroid cancer
تشخیص، طبقه‌بندی و پاتوفیزیولوژی دیابت\tDiabetes: diagnosis, classification and pathophysiology
مدیریت و درمان دیابت\tDiabetes management and treatment
عوارض دیابت\tComplications of diabetes
کوشینگ\tCushing syndrome
افزایش مینرالوکورتیکوئیدها\tMineralocorticoid excess
اینسیدنتالوما\tAdrenal incidentaloma
نارسایی آدرنال\tAdrenal insufficiency
استئوپروز\tOsteoporosis
متابولیسم استخوان و مواد معدنی\tBone and mineral metabolism
بیماری‌های پاراتیروئید و اختلالات کلسیم\tParathyroid disease and calcium disorders
هیپوگلایسمی\tHypoglycemia
نارسایی هیپوفیز و سندرم تومورهای هیپوفیز قدامی\tHypopituitarism and anterior pituitary tumors
نوروهیپوفیز\tPosterior pituitary disorders
ارزیابی و درمان چاقی\tObesity assessment and treatment
اختلالات متابولیسم لیپوپروتئین\tLipoprotein metabolism disorders
اختلالات بلوغ در جنس مونث\tDisorders of female puberty
اختلالات نمو جنسی\tDisorders of sex development
هیرسوتیسم\tHirsutism
یائسگی و ناباروری\tMenopause and infertility
اختلالات بیضه و دستگاه تولید مثل مذکر\tTesticular and male reproductive disorders
فئوکروموسیتوما\tPheochromocytoma
سندروم‌های پلی‌اندوکرین اتوایمیون (APS)\tAutoimmune polyglandular syndromes (APS)
نئوپلازی‌های متعدد اندوکرین (MEN)\tMultiple endocrine neoplasia (MEN)
ویلسون\tWilson disease
هموکروماتوز\tHemochromatosis
آنمی فقر آهن و سایر آنمی‌های هیپوپرولیفراتیو\tIron-deficiency and other hypoproliferative anemias
آنمی‌های همولیتیک\tHemolytic anemias
لوسمی‌های حاد (AML/ALL)\tAcute leukemias (AML/ALL)
لوسمی لنفوئیدی مزمن (CLL)\tChronic lymphocytic leukemia (CLL)
لوسمی میلوئیدی مزمن (CML)\tChronic myeloid leukemia (CML)
نئوپلاسم‌های میلوپرولیفراتیو: PV، ET و PMF\tMyeloproliferative neoplasms: PV, ET and PMF
لنفوم‌ها (Lymphoma)\tLymphomas
اختلالات انعقادی و ترومبوز\tCoagulation disorders and thrombosis
آنمی آپلاستیک و سندرم‌های میلودیسپلاستیک (MDS)\tAplastic anemia and myelodysplastic syndromes (MDS)
مولتیپل میلوم\tMultiple myeloma
کانسر پستان\tBreast cancer
کنسرهای دستگاه گوارش تحتانی\tLower gastrointestinal cancers
کنسرهای دستگاه گوارش فوقانی\tUpper gastrointestinal cancers
کنترل علائم در بیماران مبتلا به سرطان (فصل ۷۴)\tSymptom management in cancer (chapter 74)
پیشگیری و تشخیص زودرس سرطان (فصل ۷۵)\tCancer prevention and early detection (chapter 75)
عفونت در بیماران مبتلا به کنسر\tInfections in patients with cancer
نئوپلاسم‌های ریه (سرطان ریه)\tLung neoplasms (lung cancer)
لام خون محیطی (PBS): اطلس مورفولوژی\tPeripheral blood smear (PBS): morphology atlas
آرتریت روماتوئید (RA)\tRheumatoid arthritis (RA)
لوپوس (SLE)\tSystemic lupus erythematosus (SLE)
نقرس و بیماری‌های کریستالی\tGout and crystal arthropathies
واسکولیت‌ها\tVasculitis
بیماری‌های مرتبط با IgG4\tIgG4-related disease
اسپوندیلوآرتروپاتی‌ها\tSpondyloarthropathies
سارکوئیدوز\tSarcoidosis
آرتریت همراه بیماری‌های سیستمیک و سایر آرتریت‌ها\tArthritis with systemic disease and other arthritides
سندرم آنتی‌فسفولیپید (APS)\tAntiphospholipid syndrome (APS)
سپسیس و شوک سپتیک\tSepsis and septic shock
سل (TB)\tTuberculosis (TB)
عفونت‌های بیمارستانی\tHospital-acquired infections
آنتی‌بیوتیک‌درمانی تجربی\tEmpiric antibiotic treatment
مننژیت و انسفالیت\tMeningitis and encephalitis
آبسه مغزی و امپیم داخل جمجمه\tBrain abscess and intracranial empyema
عفونت‌های فرصت‌طلب و مزمن دستگاه عصبی\tOpportunistic and chronic nervous system infections
سکته مغزی (Stroke)\tStroke
تشنج و صرع\tSeizures and epilepsy
سردرد\tHeadache
دمانس\tDementia
نوروپاتی‌های محیطی\tPeripheral neuropathies
انواع شوک\tTypes of shock
تفسیر ABG و اسید-باز پیشرفته\tABG interpretation and advanced acid–base assessment
اصول اولیهٔ ونتیلاتور\tVentilator basics
اصول کلی مسمومیت و اوردوز دارویی\tPrinciples of poisoning and drug overdose
مسمومیت با اپیوئیدها\tOpioid poisoning
وابستگی به مواد افیونی در کودکان و نوجوانان\tOpioid dependence in children and adolescents
مسمومیت با فلزات سنگین\tHeavy metal poisoning
نیش مار و جانوران سمی دریایی\tSnakebite and venomous marine animals
اکتوپارازیت‌ها و نیش/گزش بندپایان\tEctoparasites and arthropod bites / stings
مسمومیت با الکل‌های شایع (اتانول، متانول، اتیلن‌گلیکول، ایزوپروپانول)\tCommon toxic alcohols: ethanol, methanol, ethylene glycol and isopropanol
مسمومیت حاد با فسفید آلومینیوم (قرص برنج)\tAcute aluminum phosphide poisoning
مسمومیت با مواد توهم‌زا\tHallucinogen poisoning
راهنمای آنتی‌دوت‌ها در مسمومیت‌ها\tAntidote guide
مسمومیت با بتابلوکرها\tBeta-blocker poisoning`);
 lines(`اتصال هنوز بررسی نشده است.\tThe connection has not been checked yet.
ارزیابی وضعیت، قبل از هر برنامه‌ای\tAssess your starting point before planning
ارسال آزمایشی فقط به مدیر\tSend a test only to the administrator
ارسال به حداکثر ۲۰ مشترک بعدی\tSend to the next 20 eligible subscribers
اعلان ثبت‌نام در تلگرام\tTelegram registration notifications
الان اینجام\tI am here now
این توکن فقط در همین مرورگر (localStorage) ذخیره می‌شه، نه جای دیگه. قفل ورود این سایت امنیت واقعی نیست؛ اگه کسی به این دستگاه دسترسی فیزیکی پیدا کنه می‌تونه این توکن رو از devtools بخونه — برای همین توکن رو فقط به همین یک ریپو (نه کل حسابت) محدود کن.\tThis token is stored only in this browser's localStorage. Someone with access to the device can inspect it, so restrict it to this repository rather than your entire account.
با انتخاب متن می‌توانید هایلایت یا یادداشت بسازید؛ فهرست این دو زیر همان مبحث و در دفتر شخصی شما جداست.\tSelect text to create a highlight or note. They are listed separately under the topic and in your notebook.
برای تلگرام، توکن ساخته‌شده با BotFather را با نام\tFor Telegram, save the BotFather token under the name
برای خبرنامه، کلید Resend، فرستندهٔ تأییدشده و کلید امضا را مطابق راهنما در همان بخش Secrets ثبت کنید.\tFor the newsletter, configure the Resend key, verified sender and signing key in Secrets as described in the guide.
برو (باید وارد حساب گیت‌هابت باشی).\tOpen this page while signed in to GitHub.
تصاویر، جداول و الگوریتم‌های مباحث را یک‌جا جست‌وجو کنید و مستقیم به درس مربوط بروید.\tSearch topic images, tables and algorithms together and open the related lesson.
تصاویر، جدول‌ها و الگوریتم‌های مباحث را جست‌وجو، فیلتر و برای مراجعهٔ بعدی ذخیره کنید.\tSearch, filter and bookmark topic images, tables and algorithms.
تصمیم‌گیری بالینی خوب + نمرهٔ ۶۸ در ارتقا یعنی مشکل اصلی «ندانستن» نیست. نیاز اصلی‌تان تمرین closed-book و تایم‌دار است، نه مرور دوبارهٔ کتاب از اول.\tGood clinical decisions and a promotion-exam score of 68 suggest that the priority is timed, closed-book practice rather than restarting the entire textbook.
تغییر دستی مرحلهٔ فعلی:\tManually change the current phase:
تغییرات جدید و لینک مباحث را بنویسید.\tEnter the updates and topic links.
تلاش دوباره برای اعلان‌های در صف\tRetry queued notifications
ثبت کنید.\tSave it.
جستجو در میان کاربران (نام، نام کاربری، شماره نظام/دانشجویی، موبایل...)\tSearch users by name, username, registration / student number or mobile…
خبرنامهٔ جدید\tNew newsletter
خروجی CSV مشترکان فعال\tExport active subscribers as CSV
در\tin
در حالت بانک سؤال، سؤال‌ها و پاسخ‌های مستند حفظ می‌شوند و درسنامه و فلش‌کارت از نکات پاسخ ساخته می‌شوند. پاسخ‌های ناقص یا متناقض برای بررسی جدا می‌مانند.\tQuestion-bank mode preserves source questions and supported answers. Lessons and flashcards use answer evidence; incomplete or conflicting answers remain for review.
را انتخاب کن.\tSelect this option.
سپس در همین پنل «بررسی هر دو اتصال» را بزنید؛ گفت‌وگوی تلگرام را انتخاب و برای هر سرویس یک ارسال آزمایشی انجام دهید.\tThen choose Check both connections, select the Telegram chat and send one test through each service.
شش تصویر آموزشی با توضیح فارسی، منبع و مجوز روشن به فصل‌های کم‌خونی و CML افزوده شد؛ در کتابخانه نوع «PBS» را انتخاب کنید.\tSix educational images with Persian descriptions, source details and licensing were added to the anemia and CML chapters. Select PBS in the library.
عضویت اختیاری است و کاربر هر زمان می‌تواند آن را لغو کند. پیش از اولین ارسال، سرویس ایمیل را متصل و ارسال آزمایشی را بررسی کنید. هر نوبت حداکثر ۲۰ نفر از مشترکان واجد شرایط را پوشش می‌دهد.\tSubscription is optional and can be canceled at any time. Connect email and verify a test before the first send. Each batch covers at most 20 eligible subscribers.
علاقه‌مندی‌ها، وضعیت مطالعه، یادداشت‌ها و هایلایت‌ها در حساب شخصی شما همگام می‌شوند. پیش از بستن صفحه از نمایش وضعیت «آنلاین ✓» مطمئن شوید.\tFavorites, study status, notes and highlights sync with your account. Wait for Online ✓ before closing the page.
عنوان خبرنامه\tNewsletter title
فاز پایانی نقشهٔ اصلی روی «شهریور ۱۴۰۵» تنظیم شده بود — یعنی همین هفته، نه سال بعد. زمان‌بندی زیر از صفر و بر اساس فاصلهٔ واقعی تا آزمون بعدی بازسازی شده.\tThe original final phase was set for Shahrivar 1405, meaning that week rather than the next year. The timeline below was rebuilt from the actual time until the next exam.
فرض شده امتحان ارتقا و بورد کشوری از نظر فرمت و منبع به‌قدر کافی شبیه‌اند که نمرهٔ ۶۸ سیگنال معتبری برای آمادگی بورد باشد. اگر ساختار این دو امتحان در دانشگاهتان فرق زیادی دارد، فاز صفر را جدی‌تر بگیرید.\tThis plan assumes that the promotion exam and national boards are sufficiently similar in format and sources for a score of 68 to be informative. If they differ substantially at your university, give the initial assessment greater emphasis.
قلب، مبحث را به علاقه‌مندی‌ها می‌افزاید و برچسب وضعیت مسیر مرور شما را مشخص می‌کند.\tThe heart adds a topic to favorites; the status tag helps organize your review.
مباحث مورد علاقهٔ من\tMy favorite topics
متن استخراج‌شدهٔ منبع ممکن است خام و نامرتب باشد؛ خروجی‌های آماده را در بخش‌های ویرایش درسنامه و آزمون بررسی و اصلاح کنید. انتشار، نگارش محتوا را خودکار بازنویسی نمی‌کند.\tExtracted source text may be rough. Review and edit the prepared lesson and assessment outputs; publication does not automatically rewrite them.
متن خبرنامه\tNewsletter body
متن، PDF، تصویر و دست‌نویس تلگرام آنلاین تحلیل و به درسنامه، فلش‌کارت و آزمون آماده تبدیل می‌شوند. محتوا را باز کنید، دسته و مبحث را انتخاب کنید و با یک تأیید روی سایت منتشر کنید.\tTelegram text, PDFs, images and handwriting can be processed into lesson, flashcard and quiz drafts. Open the content, select its category and topic, and review it before publishing.
مثلاً: آزمون‌های تصویری قلب اضافه شد\tFor example: Cardiology image questions were added
مسیر مطالعه (فازها)\tStudy pathway (phases)
مشخصات را تکمیل یا ویرایش کنید؛ تغییر مشخصات، شناسهٔ حساب، هایلایت‌ها، یادداشت‌ها و سوابق مطالعه را تغییر نمی‌دهد. ایمیل بازیابی از بخش امنیت حساب و پس از تأیید لینک تغییر می‌کند.\tComplete or edit your profile without changing your account identity, highlights, notes or study history. Change the recovery email through account security and confirm the link.
معرفی کامل ساختار آزمون به یک خط تقلیل یافت. «تماشای کامل ویدیوها از پایه» فقط برای مباحث واقعاً ناآشنا نگه داشته شده. تست‌زنی از «فاز آخر» به «از هفتهٔ اول» منتقل شد، چون مشکل شما بر اساس داده‌ای که دادید تکنیک آزمون است نه محتوا.\tThe exam overview was shortened. Full foundational videos remain only for unfamiliar topics. Question practice now starts in week one because the reported priority is exam technique rather than repeating all content.
نام مباحث و محتوای درس‌ها را جست‌وجو کنید؛ هایلایت‌ها و یادداشت‌ها را جدا ببینید و از هرکدام PDF مستقل بگیرید.\tSearch topic names and lesson content, view notes and highlights separately, and export each as its own PDF.
نسخهٔ PWA اضافه شد؛ صفحات عمومی ضروری در قطعی موقت شبکه قابل دسترسی‌اند و اطلاعات خصوصی cache نمی‌شوند.\tThe PWA supports essential public pages during temporary disconnections; private information is not cached.
نشست‌های موقت پس از بستن مرورگر باقی نمی‌مانند و بی‌فعالیتی طولانی کنترل می‌شود.\tTemporary sessions do not persist after the browser closes, and prolonged inactivity is monitored.
هدف مطالعه را ثبت کنید و رویداد را به تقویم دستگاه یا Google Calendar بیفزایید.\tSave a study goal and add the event to your device calendar or Google Calendar.
هر آیتم یک چک‌باکس است؛ زیرش جا برای یادداشت کوتاه هست — همون‌جایی که گیر کردی یا اشتباه فهمیدی. همه‌چیز آنلاین ذخیره می‌شه و بین موبایل و مک همگام می‌مونه.\tEach item has a checkbox and space for a short note about difficulties or misunderstandings. Data saves online and syncs between mobile and Mac.
هر سرفصل را باز کنید و بین درسنامه، فلش‌کارت، آزمون، KF/PMP، تصاویر و جداول جابه‌جا شوید.\tOpen a topic and switch between lessons, flashcards, quizzes, KF/PMP, images and tables.
پس از راه‌اندازی یک‌باره، درخواست‌های جدید به بات تلگرام شما ارسال می‌شوند؛ دریافت اعلان روی آیفون به فعال‌بودن اعلان‌های Telegram بستگی دارد.\tAfter initial setup, new requests are sent to your Telegram bot. iPhone notifications depend on Telegram notification settings.
پیام‌ها، اعلان‌ها و تنظیمات حساب با مسیرهای روشن‌تر در دسترس‌اند.\tMessages, notifications and account settings have clearer navigation.
پیش‌نمایش و تعداد گیرندگان\tPreview and recipient count
چه چیزی از نقشهٔ اصلی حذف شد و چرا:\tWhat was removed from the original plan, and why:
۱. به\t1. Open
۲. «Resource owner» را حساب خودت بگذار؛ در «Repository access» فقط ریپوی\t2. Set Resource owner to your account; under Repository access select only
۳. در «Permissions → Repository permissions» فقط «Contents» را روی «Read and write» بگذار — بقیه را دست نزن.\t3. Under Permissions → Repository permissions, set only Contents to Read and write.
۴. توکن ساخته‌شده را کپی و بالا پیست کن.\t4. Copy the generated token and paste it above.`);
 lines(`در حال ورود...\tSigning in…
در حال ورود…\tSigning in…
در حال بررسی...\tChecking…
در حال بررسی…\tChecking…
در حال بارگذاری...\tLoading…
در حال بارگذاری…\tLoading…
در حال دریافت...\tLoading…
در حال دریافت…\tLoading…
در حال ارسال...\tSending…
در حال ارسال…\tSending…
در حال ذخیره…\tSaving…
در حال ذخیره\tSaving
ذخیره شد ✓\tSaved ✓
ذخیره شد.\tSaved.
اتصال برقرار شد ✓\tConnected ✓
دوباره تلاش کنید\tPlease retry
ارسال پاسخ\tSend reply
پاسخ به این پیام:\tReply to this message:
پیام جدید\tNew message
تاریخ آزمون\tExam date
زمان روزانه\tDaily study time
دقیقه در روز\tminutes per day
سطح ۱\tLearning depth 1
سطح ۲\tLearning depth 2
سطح ۳\tLearning depth 3
سطح ۴\tLearning depth 4
سطح ۵\tLearning depth 5
سطح ۶\tLearning depth 6`);
 register({'اتصال به گوگل':'Google connection','راهنمای استفاده از کتابخانه و کارگاه':'Using the library and workshop','جست‌وجو در کتابخانه و کارگاه':'Search the library and workshop','روز':'Day','شب':'Night','شیفت شب':'Night shift','حالت روز؛ تغییر به شب':'Day mode; switch to night','حالت شب؛ تغییر به Night Shift':'Night mode; switch to night shift','حالت Night Shift؛ تغییر به روز':'Night shift mode; switch to day','حالت شب؛ تغییر به شیفت شب':'Night mode; switch to night shift','حالت شیفت شب؛ تغییر به روز':'Night shift mode; switch to day','آموزش شخصی':'Personal learning','وضعیت محتوای مبحث':'Topic content availability','وضعیت مطالعه: نامشخص':'Study status: Not set','وضعیت مطالعه: ضعیف':'Study status: Needs work','وضعیت مطالعه: متوسط':'Study status: Developing','وضعیت مطالعه: خوب':'Study status: Confident','علاقه‌مندی':'Favorite','آموزش':'Learning','کتابخانه و کارگاه':'Library & workshop','برنامه‌های آموزش':'Learning plans','مدیریت تاریخ، زمان و برنامه':'Manage dates, time and plan','در حال آماده‌کردن آموزش…':'Preparing Learning…','بارگیری آموزش کامل نشد؛ اطلاعات قبلی شما محفوظ است.':'Learning could not load. Your saved information is preserved.'});
 register({"حاوی مطلب":"Content available","با علامت‌گذاری خودتان":"Based on your own labels","زمان فعال مطالعه":"Active study time","از شروع ثبت فعالیت":"Since activity tracking began","در حساب شخصی شما":"In your private account","علاقه‌مندی‌ها":"Favorites","میان‌بر به مباحث محبوب":"Shortcuts to favorite topics","با بازکردن درسنامه یا آزمون، مسیر اخیر شما اینجا نمایش داده می‌شود.":"Open a lesson or quiz to see your recent activity here.","برای پیشنهاد مرور، مباحث را «ضعیف» یا «نیاز به مرور» علامت بزنید.":"Mark topics as Needs work or Needs review to receive review suggestions.","برچسب‌ها را در داخل هر مبحث انتخاب کنید.":"Choose study tags within each topic.","پس از آغاز آزمون، پاسخ‌ها و کارنامهٔ هر نوبت در این بخش نمایش داده می‌شوند.":"After starting a quiz, your answers and each attempt report appear here.","با لمس قلب کنار هر مبحث، آن را به این فهرست اضافه کنید.":"Tap the heart beside a topic to add it to this list.","شماره نظام پزشکی / شماره دانشجویی":"Medical council / student number","برای عضویت، ابتدا ایمیل تأییدشدهٔ حساب را تکمیل کنید.":"Add a verified account email before subscribing.","مثلاً: علی رضایی":"Example: Alex Smith","جست‌وجو و انتخاب":"Search and select","مثلاً: ۱۲۳۴۵۶":"Example: 123456","مثلاً: ۰۹۱۲۱۲۳۴۵۶۷":"Example: 09121234567","مثلاً: name@example.com":"Example: name@example.com","در این وضعیت پیش‌نویسی وجود ندارد.":"No drafts have this status.","حساب‌های موجود":"Existing accounts","حساب‌های قدیمی نیازمند بررسی":"Older accounts requiring review","فعال در هفت روز":"Active in seven days","با بازشدن محتوا":"Based on content opens","دسترسی معلق":"Access suspended","اطلاعاتشان حفظ می‌شود":"Their information is retained","تعداد ورود:":"Sign-in count:","آخرین ورود:":"Last sign-in:","۵ ورود اخیر:":"Last 5 sign-ins:","ذخیره تغییرات پروفایل":"Save profile changes","بازیابی و تغییر رمز از مسیر امن ایمیل Supabase انجام می‌شود؛ مدیر به رمز فعلی یا جدید دسترسی ندارد.":"Passwords are recovered or changed through secure Supabase email. Administrators cannot access current or new passwords.","پیامت رو اینجا بنویس...":"Write your message here…","نشان‌کردن":"Bookmark","یادداشت مبحث":"Topic note","علاقه‌مندی‌های من":"My favorites","روزانه":"Daily","در انتظار ارزیابی":"Awaiting assessment","مبحث بازشده":"Topics opened","پاسخ درست نخستین":"First answers correct","مطالعه‌شده":"Completed","فعال":"active","هفتهٔ اول":"First week","۲ تا ۴ هفتهٔ آخر":"Last 2–4 weeks"});
 register({"تشخیص دقیق، قبل از شروع مطالعه":"Assess your needs before studying","هدف: به‌جای حدس زدن نقطه ضعف، از روی برگهٔ امتحان واقعی تصمیم بگیر. بدون این فاز، بقیهٔ برنامه حدسی می‌مونه.":"Use your actual exam results to identify weaknesses and guide the rest of your plan.","مرور کارنامهٔ آزمون ارتقای اخیر و لیست کردن سؤال‌های غلط بر اساس مبحث":"Review your latest promotion exam report and group incorrect answers by topic.","برای هر غلط، نوع خطا رو مشخص کن: دانشی / بددقتی در خواندن سؤال / فشار زمان / حدس اشتباه":"Classify each error: knowledge gap, misreading, time pressure or incorrect guess.","تاریخ دقیق دورهٔ بعدی آزمون دانشنامهٔ تخصصی داخلی رو از منبع رسمی تأیید کن و ماه‌های واقعی باقی‌مانده رو بشمار":"Confirm the next internal medicine board exam date from an official source and count the remaining months.","۳ مبحث پراشتباه رو ثبت کن و در بخش «نقشه دانش» پایین صفحه وضعیتشون رو «ضعیف» بزن":"Record your three weakest topics and mark them as Needs work in the knowledge map below.","ساخت عادت تست‌زنیِ closed-book":"Build a closed-book question practice habit","هدف: از همین اول عادت کن بدون تقلب کوچیک بالینی (بدون آپتودیت، بدون چک کردن دوز) جواب بدی — سر جلسهٔ بورد این ابزارها رو نداری.":"Practise answering without clinical references or dose checks, as these tools are unavailable during the board exam.","برای هر مبحث ضعیف فاز ۰: فقط جدول‌ها و الگوریتم‌های کلیدی هاریسون رو مرور کن — تماشای ویدیوی کامل فقط اگه مبحث واقعاً ناآشناست":"For each weak topic from phase 0, review key Harrison tables and algorithms; watch a full video only if the topic is unfamiliar.","هفته‌ای حداقل یک ست ۵۰ سؤالی تایم‌دار از تست‌های ۵ سال اخیر ارتقا/بورد — کاملاً closed-book":"Complete at least one timed, closed-book set of 50 questions weekly from the past five years of promotion and board exams.","بعد از هر ست، تک‌تک گزینه‌های غلط رو تحلیل کن، نه فقط جواب درست":"After each set, analyse every incorrect option as well as the correct answer.","برای هر نکتهٔ دام‌دار، فلش‌کارت active recall بساز به‌جای خلاصه‌نویسی دستی":"Turn common traps into active-recall flashcards instead of handwritten summaries.","جدول داروهای خوراکی دیابت رو از حفظ، بدون نگاه کردن، روی کاغذ بازسازی کن — تکرار تا بدون خطا":"Reconstruct the oral diabetes medication table from memory and repeat until accurate.","الگوریتم تاکی‌کاردی QRS باریک/پهن و پروتکل فئوکروموسیتوم رو closed-book روی کاغذ بازسازی کن":"Reconstruct narrow- and wide-QRS tachycardia algorithms and the pheochromocytoma protocol from memory.","افزایش حجم تست + پوشش بقیهٔ دروس":"Increase question practice and cover remaining subjects","هدف: یک چک واقعی بگیر که نمره داره بالا میره یا نه. اگه بعد این حجم پیشرفت نبود، فرض «فقط مشکل تکنیکه» رو کنار بذار.":"Check whether scores are improving. If they are not, reconsider the assumption that exam technique is the only problem.","حجم تست تایم‌دار رو به ۲ تا ۳ ست در هفته برسون":"Increase timed practice to two or three sets per week.","هفته‌ای دو بار شبیه‌سازی کیس KFP/PMP — مرحله‌به‌مرحله: اقدام فوری → تست تشخیصی → درمان قطعی":"Practise KFP/PMP cases twice weekly: immediate action → diagnostic test → definitive treatment.","روماتولوژی، هماتولوژی/آنکولوژی و عفونی رو با همون روش دو-قدمی پوشش بده":"Cover rheumatology, hematology/oncology and infectious diseases using the same two-step method.","نمرهٔ هر ست تایم‌دار رو ثبت کن":"Record the score of every timed set.","بعد از ۴ هفته: روند نمرات رو چک کن — اگه واضح بالا نرفته، این علامت خطره":"After four weeks, review your score trend; a lack of clear improvement is a warning sign.","سناریوی آدرنال اینسیدنتالوما و کوشینگ رو closed-book و الگوریتمی حل کن":"Work through adrenal incidentaloma and Cushing scenarios using closed-book algorithms.","شبیه‌سازی کامل شرایط آزمون":"Simulate full exam conditions","هدف: از تمرین قطعه‌قطعه به تحمل کامل ۱۵۰ سؤال زیر فشار زمان واقعی برس.":"Build from short practice sets to completing 150 questions under realistic time pressure.","هر ۲ هفته یک آزمون جامع کامل (۱۵۰ سؤال، زمان واقعی، بدون وقفه، بدون گوشی)":"Take a complete 150-question mock exam every two weeks, with realistic timing, no breaks and no phone.","بعد از هر آزمون جامع، فقط روی غلط‌ها تمرکز کن نه مرور کامل":"After each mock exam, focus your review on incorrect answers.","مرور کامل فلش‌کارت‌ها با spaced repetition":"Review all flashcards using spaced repetition.","۳ مبحث ضعیفی که هنوز پیشرفت نکردن رو جداگانه و فشرده مرور کن":"Give focused review time to three weak topics that have not improved.","حداقل یک بار شبیه‌سازی آزمون شفاهی/OSCE با هم‌گروه یا با کلود":"Complete at least one oral exam or OSCE simulation with a colleague or Claude.","مرور نهایی، بدون مطلب جدید":"Final review without new topics","هدف: تثبیت، نه یادگیری. شروع مبحث جدید در این بازه معمولاً نمره رو پایین میاره نه بالا.":"Focus on consolidation. Starting new topics at this stage may reduce rather than improve your score.","فقط مرور فلش‌کارت‌ها و جداول کلیدی — هیچ مبحث جدیدی شروع نکن":"Review flashcards and key tables without starting new topics.","یک آزمون جامع کامل در شرایط تا حد امکان شبیه روز واقعی":"Take one complete mock exam under conditions as close as possible to the real exam.","مرور نهایی ۳ مبحث ضعیف اصلی":"Give your three main weak topics a final review.","خواب کافی در هفتهٔ آخر — بی‌خوابی شب امتحان جبران‌کنندهٔ هیچ مروری نیست":"Get enough sleep during the final week; last-minute review does not compensate for losing sleep before the exam."});
 var monthNames=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'],monthEnglish=['Farvardin','Ordibehesht','Khordad','Tir','Mordad','Shahrivar','Mehr','Aban','Azar','Dey','Bahman','Esfand'];
 register({'درسنامه':'Lesson','فلش کارت نکات':'Flashcards','تصاویر مهم':'Key images','جداول مهم':'Key tables','شبیه‌سازی ونتیلاتور':'Ventilator simulation','محتوای شخصی من در این مبحث:':'My content in this topic:','نمایش هایلایت‌های من در این مبحث':'Show my highlights in this topic','نمایش یادداشت‌های شخصی من در این مبحث':'Show my personal notes in this topic'});
 function translated(value,depth){
  var input=String(value),key=normalize(input),plain=digits(key),mapped=dictionary[key];
  if(mapped!==undefined)return mapped;
  if(global.IntMedRegistration&&typeof global.IntMedRegistration.displayLabel==='function'){var profileLabel=global.IntMedRegistration.displayLabel(input);if(typeof profileLabel==='string'&&profileLabel!==input&&!letters.test(profileLabel))return profileLabel;}
  if(!persian.test(input))return input;
  if(!letters.test(plain))return plain;
  var m;
  if((m=/^([0-9]+) مبحث آموزشی در دسترس است\.$/.exec(plain)))return m[1]+' study topics are available.';
  if((m=/^([0-9]+)\/([0-9]+) خوب$/.exec(plain)))return m[1]+'/'+m[2]+' confident';
  if((m=/^([0-9]+) مورد پیدا شد\.$/.exec(plain)))return m[1]+' items found.';
  if((m=/^نمایش ([0-9]+) مورد دیگر$/.exec(plain)))return 'Show '+m[1]+' more items';
  if((m=/^([0-9]+) پیش نویس نمایش داده می شود\.$/.exec(plain)))return m[1]+' drafts shown.';
  if((m=/^([0-9]+) مشترک فعال با رضایت ثبت شده و ایمیل منطبق با حساب فعلی$/.exec(plain)))return m[1]+' active subscribers with recorded consent and an email matching their current account';
  if((m=/^([0-9]+) ورود$/.exec(plain)))return m[1]+' sign-ins';
  if((m=/^([0-9]+) در انتظار ارزیابی$/.exec(plain)))return m[1]+' awaiting assessment';
  if((m=/^([0-9]+) مبحث بازشده$/.exec(plain)))return m[1]+' topics opened';
  if((m=/^([0-9]+) مطالعه شده$/.exec(plain)))return m[1]+' completed';
  if((m=/^([0-9]+) از ([0-9]+) پاسخ درست نخستین$/.exec(plain)))return m[1]+' of '+m[2]+' first answers correct';
  if((m=/^([0-9]+) (ثانیه|دقیقه) فعال$/.exec(plain)))return m[1]+' active '+(m[2]==='ثانیه'?'seconds':'minutes');
  if((m=/^([0-9]{4}-[0-9]{2}-[0-9]{2})، ([0-9]+) (ثانیه|دقیقه)$/.exec(plain)))return m[1]+', '+m[2]+' '+(m[3]==='ثانیه'?'seconds':'minutes');
  if((m=/^آزمون: ([0-9]{1,2} [A-Za-z]+ [0-9]{4})$/.exec(plain)))return 'Exam: '+m[1];
  if((m=/^روزانه ([0-9]+) دقیقه$/.exec(plain)))return m[1]+' minutes daily';
  if((m=/^علاقه مندی های من ([0-9]+)$/.exec(plain)))return 'My favorites '+m[1];
  // Library actions can retain an untranslated authored clinical title.
  if((m=/^(بازکردن|نشان کردن) (.+)$/.exec(key)))return (m[1]==='بازکردن'?'Open ':'Bookmark ')+translated(m[2],(depth||0)+1);
  // UI wrappers around names preserve their user-authored payload verbatim.
  if((m=/^سلام، (.+)$/.exec(input)))return 'Hello, '+m[1];
  if((m=/^ارسال پیام به (.+):$/.exec(input)))return 'Send a message to '+m[1]+':';
  if((m=/^رفتن به (.+)، یادداشت مبحث$/.exec(key))){var topic=translated(m[1],(depth||0)+1);if(!letters.test(topic))return 'Open '+topic+', topic note';}
  if((m=/^رزیدنت سال ([1-4])$/.exec(plain)))return ['First','Second','Third','Fourth'][Number(m[1])-1]+'-year resident (R'+m[1]+')';
  if((m=/^(?:سطح|عمق)(?: آموزش| آموزشی)? ([1-6])$/.exec(plain)))return 'Learning depth '+m[1];
  if((m=/^روز ([0-9]+)$/.exec(plain)))return 'Day '+m[1];
  if((m=/^فاز ([0-9]+)$/.exec(plain)))return 'Phase '+m[1];
  if((m=/^ماه ([0-9]+) تا ([0-9]+)$/.exec(plain)))return 'Months '+m[1]+'–'+m[2];
  if((m=/^([0-9]+) از ([0-9]+)$/.exec(plain)))return m[1]+' of '+m[2];
  if((m=/^([0-9]+) از ([0-9]+) دقیقه هدف امروز ثبت شده است\.?$/.exec(plain)))return m[1]+' of '+m[2]+' daily-goal minutes recorded.';
  if((m=/^([0-9]+) (دقیقه|ثانیه|ساعت|روز|مبحث|کاربر|پاسخ|سوال|سؤال|صفحه|نوبت|لایک|هایلایت|درست|نادرست|ناقص|جلسه)(?: (?:فعال|مطالعه شده|باقی مانده))?$/.exec(plain))){var units={'دقیقه':'minutes','ثانیه':'seconds','ساعت':'hours','روز':'days','مبحث':'topics','کاربر':'users','پاسخ':'answers','سوال':'questions','سؤال':'questions','صفحه':'pages','نوبت':'attempts','لایک':'likes','هایلایت':'highlights','درست':'correct','نادرست':'incorrect','ناقص':'partial','جلسه':'sessions'};return m[1]+' '+units[m[2]];}
  if((m=/^([0-9]+) روز تا (?:امتحان|آزمون)$/.exec(plain)))return m[1]+' days until the exam';
  if((m=/^نوبت ([0-9]+)$/.exec(plain)))return 'Attempt '+m[1];
  if((m=/^نسخه ([0-9]+)$/.exec(plain)))return 'Version '+m[1];
  var date=plain;monthNames.forEach(function(name,i){date=date.split(name).join(monthEnglish[i]);});
  ['شنبه','یکشنبه','دوشنبه','سه شنبه','چهارشنبه','پنجشنبه','جمعه'].sort(function(a,b){return b.length-a.length;}).forEach(function(name){if(dictionary[normalize(name)])date=date.split(name).join(dictionary[normalize(name)]);});
  date=date.replace(/ساعت/g,'at').replace(/تهران/g,'Tehran');if(!letters.test(date))return date;
  var suffix=/^(.*?)([.:!?؟…]+)$/.exec(key);if(suffix&&dictionary[normalize(suffix[1])]!==undefined)return dictionary[normalize(suffix[1])]+suffix[2].replace(/؟/g,'?');
  if((depth||0)<3){
   var split=input.split(/(\s*[·؛]\s*|\s+—\s+)/);if(split.length>1){var parts=split.map(function(part){return /^[\s·؛—]+$/.test(part)?part.replace(/؛/g,';'):translated(part,(depth||0)+1);});if(parts.every(function(part){return !letters.test(part);}))return parts.join('');}
   var prefixes=[['انجام شد: ','Completed: '],['برداشتن از برنامه: ','Remove from plan: '],['رفتن به ','Open '],['باز کردن ','Open '],['بازکردن ','Open '],['مرور درس ','Review lesson '],['آزمون: ','Quiz: '],['منبع: ','Source: '],['نسخه: ','Version: '],['پاسخ درست: ','Correct answer: '],['گزینهٔ انتخاب شده: ','Selected option: '],['گزینهٔ درست: ','Correct option: ']];
   for(var i=0;i<prefixes.length;i++)if(key.indexOf(normalize(prefixes[i][0]))===0){var rest=key.slice(normalize(prefixes[i][0]).length).trim(),out=translated(rest,(depth||0)+1);if(out&&!letters.test(out))return prefixes[i][1]+out;}
  }
  return input;
 }
 function t(value){if(value==null)return '';var text=String(value);if(current!=='en')return text;var leading=(text.match(/^\s*/)||[''])[0],trailing=(text.match(/\s*$/)||[''])[0];return leading+translated(text.trim(),0)+trailing;}
 function excluded(node,attributes){var element=node.nodeType===1?node:node.parentElement;if(!element)return true;if(element.closest('script,style,template,noscript,[data-i18n-content],[data-user-content]'))return true;return !attributes&&!!element.closest(skipSelector);}
 function textNode(node){
  if(excluded(node,false)||!node.data)return;
  var parent=node.parentElement,single=parent&&(parent.childNodes||parent.children||[]).length===1,history=single?(elementTextHistory.get(parent)||[]):[],old=originalText.get(node);
  if(!old||node.data!==old.last){var source=node.data;if(current==='en'&&!letters.test(source)){var prior=history.find(function(item){return item.en===source;});if(prior)source=prior.source;}old={source:source,last:node.data};}
  var output=current==='en'?t(old.source):old.source,weekdays={'ش':'Sat','ی':'Sun','د':'Mon','س':'Tue','چ':'Wed','پ':'Thu','ج':'Fri'};
  if(current==='en'&&parent&&parent.closest('.persian-calendar-weekdays')&&weekdays[old.source.trim()])output=weekdays[old.source.trim()];
  if(single&&letters.test(old.source)){var en=translated(old.source);if(en!==old.source&&!history.some(function(item){return item.source===old.source&&item.en===en;})){history.push({source:old.source,en:en});if(history.length>12)history.shift();elementTextHistory.set(parent,history);}}
  old.last=output;originalText.set(node,old);
  if(node.data!==output){if(parent&&parent.tagName==='OPTION'){var original=optionValues.get(parent);if(!original){original={had:parent.hasAttribute('value'),value:parent.value};optionValues.set(parent,original);}if(current==='en'&&!original.had)parent.setAttribute('value',original.value);if(current==='fa'&&!original.had)parent.removeAttribute('value');}node.data=output;}
 }
 function attributes(element){if(excluded(element,true))return;var map=originalAttributes.get(element)||Object.create(null);['placeholder','aria-label','aria-description','title','alt'].forEach(function(name){var value=element.getAttribute(name);if(value===null)return;var old=map[name];if(!old||value!==old.last)old={source:value,last:value};var output=current==='en'?t(old.source):old.source;old.last=output;map[name]=old;if(value!==output)element.setAttribute(name,output);});originalAttributes.set(element,map);if(element.getAttribute('dir')==='rtl'&&current==='en'){directions.set(element,true);element.setAttribute('dir','ltr');}else if(current==='fa'&&directions.has(element)){element.setAttribute('dir','rtl');directions.delete(element);}if(element.getAttribute('lang')==='fa'&&current==='en'&&element!==global.document.documentElement){map.__lang='fa';element.setAttribute('lang','en');}else if(current==='fa'&&map.__lang){element.setAttribute('lang',map.__lang);delete map.__lang;}}
 function refresh(){var document=global.document;if(!document||!document.documentElement)return;var direction=current==='en'?'ltr':'rtl';if(document.documentElement.lang!==current)document.documentElement.lang=current;if(document.documentElement.dir!==direction)document.documentElement.dir=direction;var walker=document.createTreeWalker(document.documentElement,4),node;while((node=walker.nextNode()))textNode(node);Array.prototype.forEach.call(document.querySelectorAll('[placeholder],[aria-label],[aria-description],[title],[alt],[dir],[lang]'),attributes);}
 function queue(){if(pending)return;pending=true;Promise.resolve().then(function(){pending=false;refresh();});}
 function emit(){if(global.dispatchEvent&&typeof global.CustomEvent==='function')global.dispatchEvent(new global.CustomEvent('intmed-languagechange',{detail:{language:current}}));}
 function setLanguage(value){if(value!=='fa'&&value!=='en')return false;var changed=current!==value;current=value;try{global.localStorage.setItem('intmed-language',value);global.localStorage.setItem('ahg-lang',value);}catch{}refresh();if(changed)emit();return true;}
 function visible(element){if(!element||element.closest('[hidden],[aria-hidden="true"]'))return false;if(typeof element.getClientRects==='function'&&!element.getClientRects().length)return false;return true;}
 function audit(options){var result=[],seen=Object.create(null),document=global.document;if(current!=='en'||!document||!document.documentElement)return result;var all=options&&options.all,walker=document.createTreeWalker(document.documentElement,4),node;function add(text,element,attribute){if(!text||!letters.test(text)||excluded(element,attribute!==undefined)||(!all&&!visible(element)))return;var key=normalize(text);if(!seen[key]){seen[key]=true;result.push({text:text.trim(),tag:element.tagName||'',id:element.id||'',attribute:attribute||null});}}while((node=walker.nextNode()))if(!excluded(node,false))add(node.data,node.parentElement);Array.prototype.forEach.call(document.querySelectorAll('[placeholder],[aria-label],[aria-description],[title],[alt]'),function(element){['placeholder','aria-label','aria-description','title','alt'].forEach(function(name){add(element.getAttribute(name),element,name);});});return result;}
 function start(){if(observing||!global.document)return;observing=true;refresh();if(typeof global.MutationObserver==='function'){observer=new global.MutationObserver(function(records){var root=global.document.documentElement;if(root.lang==='fa'||root.lang==='en')if(root.lang!==current){setLanguage(root.lang);return;}if(records.some(function(record){return record.type!=='characterData'||!originalText.has(record.target)||record.target.data!==originalText.get(record.target).last;}))queue();});observer.observe(global.document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','aria-label','aria-description','title','alt','lang']});}}
 try{var local=global.localStorage.getItem('intmed-language'),shared=global.localStorage.getItem('ahg-lang'),saved=shared==='en'||shared==='fa'?shared:local;current=saved==='en'?'en':saved==='fa'?'fa':global.document&&global.document.documentElement.lang==='en'?'en':'fa';}catch{current=global.document&&global.document.documentElement.lang==='en'?'en':'fa';}
 register({'در حال درخواست ایمیل بازیابی…':'Requesting a password-reset email…','درخواست بازیابی پذیرفته شد؛ دریافت ایمیل هنوز تأیید نشده است.':'Reset request accepted. Email delivery has not yet been confirmed.','سقف ارسال ایمیل پر شده است. تنظیمات سرویس ایمیل را بررسی کنید و فعلاً درخواست را تکرار نکنید.':'The email sending limit has been reached. Check the email service settings and avoid repeated requests for now.','نشست مدیریت معتبر نیست؛ دوباره وارد شوید.':'The administrator session is not valid. Sign in again.','ارسال ایمیل انجام نشد. اتصال و تنظیمات سرویس ایمیل را بررسی کنید.':'The email could not be sent. Check the connection and email service settings.'});
 global.IntMedI18n={language:function(){return current;},setLanguage:setLanguage,t:t,refresh:refresh,audit:audit,register:register};
 if(global.addEventListener)global.addEventListener('storage',function(event){if((event.key==='ahg-lang'||event.key==='intmed-language')&&(event.newValue==='en'||event.newValue==='fa'))setLanguage(event.newValue);});
 if(global.document){if(global.document.readyState==='loading')global.document.addEventListener('DOMContentLoaded',start,{once:true});else start();}
})(window);
