import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const executable=process.env.PLAYWRIGHT_EXECUTABLE_PATH;
const browser=await chromium.launch({headless:true,...(executable?{executablePath:executable}:{})});
const page=await browser.newPage({viewport:{width:390,height:844}});let signupBody,loginBody,gatewayAttempts=0,signupRequests=0;
await page.route(/https:\/\/(?:[^/]+\.supabase\.co|api\.drgerami-md\.ir)\//,async route=>{
 const req=route.request(),url=new URL(req.url());
 if(url.hostname==='api.drgerami-md.ir'){gatewayAttempts++;return route.abort('failed');}
 if(url.pathname==='/auth/v1/health')return route.fulfill({json:{name:'GoTrue',version:'synthetic'}});
 if(url.pathname==='/auth/v1/signup'){signupRequests++;signupBody=req.postDataJSON();return route.fulfill({json:{user:{id:'test-signup',identities:signupBody.email==='duplicate@example.com'?[]:[{id:'identity'}]}}});}
 if(url.pathname==='/functions/v1/intmed-login'){loginBody=req.postDataJSON();return route.fulfill({status:401,json:{message:'نام کاربری یا رمز عبور اشتباه است.'}});}
 throw Error('Unexpected request '+url.pathname);
});
await page.route('**/rest/v1/intmed_recovery_tickets?*',r=>r.fulfill({json:[]}));
try{
 await page.goto(process.env.INTMED_BASE_URL||'http://127.0.0.1:8765');
 if(await page.locator('#loginUser').getAttribute('placeholder')!=='نام کاربری')throw Error('Login asks for email');
 await page.locator('#loginUser').fill('Doctor');await page.locator('#loginPass').fill(' password unchanged ');await page.locator('#loginForm button[type=submit]').click();
 await page.waitForFunction(()=>document.getElementById('loginErr').classList.contains('show'));
 if(loginBody.username!=='doctor'||loginBody.password!==' password unchanged ')throw Error('Username/password login payload wrong');
 await page.locator('#showSignupLink').click();
 for(const id of ['signupFullName','signupUser','signupPass','signupPassConfirm','signupDegree'])if(!await page.locator('#'+id).evaluate(e=>e.required))throw Error(id+' not required');
 const degreeLabels=await page.locator('#signupDegree option').allTextContents();
 const expectedDegrees=['دانشجوی پزشکی','اینترن','پزشکی عمومی','رزیدنت سال ۱','رزیدنت سال ۲','رزیدنت سال ۳','رزیدنت سال ۴','پرستار','متخصص','فلوشیپ','فوق تخصص','سایر'];
 if(degreeLabels.length!==13||JSON.stringify(degreeLabels.slice(1))!==JSON.stringify(expectedDegrees))throw Error('Degree list/order wrong');
 if(await page.evaluate(()=>window.IntMedRegistration.valid('رزیدنت','','')||!window.IntMedRegistration.valid('رزیدنت','','',{allowLegacyResident:true})))throw Error('Legacy resident read compatibility or new-year requirement failed');
 if(await page.evaluate(()=>window.IntMedRegistration.provinces.length)!==31)throw Error('Province list incomplete');
 for(const degree of expectedDegrees.filter(value=>value.startsWith('رزیدنت سال '))){await page.locator('#signupDegree').selectOption({value:degree});if(!await page.locator('#signupDegree').evaluate(node=>node.checkValidity()))throw Error('Resident year cannot be selected');}
 await page.locator('#signupDegree').selectOption({value:'پرستار'});
 if(await page.locator('#signupSpecialty').evaluate(node=>node.required))throw Error('Nurse specialty unexpectedly required');
 await page.locator('#signupDegree').selectOption({value:'سایر'});
 if(!await page.locator('#signupSpecialty').evaluate(node=>node.required)||await page.locator('#signupSpecialty').evaluate(node=>node.checkValidity()))throw Error('Other does not require a field of study');
 if(await page.evaluate(()=>window.IntMedRegistration.valid('سایر','سایر','')||!window.IntMedRegistration.valid('سایر','بهداشت حرفه‌ای','')))throw Error('Other field-of-study validation failed');
 await page.locator('#signupFullName').fill('پزشک آزمایشی');await page.locator('#signupUser').fill('Doctor_۱۲');await page.locator('#signupIdNumber').fill(' ۱۲۳ ٤٥٦ ');await page.locator('#signupMobile').fill('۰۹۱۲ ۳۴۵-۶۷۸۹');await page.locator('#signupPass').fill('StrongPassword-123');await page.locator('#signupPassConfirm').fill('different-password');await page.locator('#signupDegree').selectOption({value:'رزیدنت سال ۴'});
 await page.locator('#signupSpecialty').fill('داخلی');await page.getByRole('option',{name:'بیماری های داخلی',exact:true}).click();
 await page.locator('#signupProvince').fill('غيرمعتبر');
 if(await page.locator('#signupProvince').evaluate(e=>e.checkValidity()))throw Error('Invalid province accepted');
 await page.locator('#signupProvince').fill('اذربايجان');
 // Normal Persian spelling and Arabic Yeh searches both match.
 await page.locator('#signupProvince').fill('آذربايجان');await page.locator('#signupProvince').press('ArrowDown');await page.locator('#signupProvince').press('Enter');
 if(await page.locator('#signupProvince').inputValue()!=='آذربایجان شرقی')throw Error('Province keyboard selection failed');
 await page.locator('#signupEmail').fill('QA۱۲@example.com');await page.locator('#signupForm button[type=submit]').click();
 if(!await page.locator('#signupErr').textContent().then(t=>t.includes('یکسان نیستند')))throw Error('Password confirmation mismatch accepted');
 await page.locator('#signupPassConfirm').fill('StrongPassword-123');await page.locator('#signupForm button[type=submit]').click();await page.locator('#signupSuccessBox').waitFor({state:'visible'});
 if(!gatewayAttempts)throw Error('Public gateway fallback was not exercised');
 if(signupBody.email!=='qa12@example.com'||signupBody.data.username!=='doctor_12'||signupBody.data.idNumber!=='123456'||signupBody.data.phone!=='09123456789')throw Error('Persian/Arabic digit normalization failed');
 if(await page.locator('#signupIdNumber').getAttribute('inputmode')!=='numeric'||await page.locator('#signupMobile').getAttribute('inputmode')!=='tel')throw Error('Mobile numeric keyboard hints are missing');
 if(signupBody.data.specialty!=='بیماری های داخلی'||signupBody.data.province!=='آذربایجان شرقی'||signupBody.data.degree!=='رزیدنت سال ۴'||signupBody.data.app!=='intmed')throw Error('New profile metadata lost');
 await page.locator('#backToLoginFromSuccess').click();await page.locator('#showSignupLink').click();await page.locator('#signupDegree').selectOption({value:'سایر'});await page.locator('#signupSpecialty').fill('');
 const beforeInvalid=signupRequests;await page.locator('#signupForm button[type=submit]').click();
 if(signupRequests!==beforeInvalid)throw Error('Missing Other field reached signup API');
 await page.locator('#signupSpecialty').fill('بهداشت حرفه‌ای');await page.locator('#signupForm button[type=submit]').click();await page.locator('#signupSuccessBox').waitFor({state:'visible'});
 if(signupBody.data.degree!=='سایر'||signupBody.data.specialty!=='بهداشت حرفه‌ای')throw Error('Other custom field missing from native metadata');
 await page.locator('#backToLoginFromSuccess').click();await page.locator('#showSignupLink').click();
 await page.locator('#loginLanguageToggle').click();await page.waitForFunction(()=>window.IntMedI18n&&window.IntMedI18n.language()==='en');
 await page.locator('#signupDegree').selectOption({value:'پرستار'});
 if(await page.locator('#signupDegree option:checked').textContent()!=='Nurse')throw Error('Nurse English label missing');
 if(await page.locator('#signupDegree option[value="رزیدنت سال ۴"]').textContent()!=='Resident year 4')throw Error('Resident English label missing');
 await page.locator('#signupSpecialty').fill('nursing');await page.getByRole('option',{name:'Nursing',exact:true}).click();
 if(await page.locator('#signupSpecialty').inputValue()!=='پرستاری')throw Error('English specialty selection changed FA wire value');
 await page.locator('#signupProvince').fill('Tehran');await page.getByRole('option',{name:'Tehran',exact:true}).click();
 if(await page.locator('#signupProvince').inputValue()!=='تهران')throw Error('English province selection changed FA wire value');
 if(await page.locator('#signupFullName').inputValue()!=='پزشک آزمایشی')throw Error('English switch mutated user-entered name');
 await page.locator('#signupForm button[type=submit]').click();await page.locator('#signupSuccessBox').waitFor({state:'visible'});
 if(signupBody.data.degree!=='پرستار'||signupBody.data.specialty!=='پرستاری'||signupBody.data.province!=='تهران')throw Error('Nurse English signup lost Persian wire metadata');
 await page.locator('#loginLanguageToggle').click();await page.waitForFunction(()=>window.IntMedI18n.language()==='fa');
 await page.locator('#backToLoginFromSuccess').click();await page.locator('#showSignupLink').click();await page.locator('#signupEmail').fill('duplicate@example.com');await page.locator('#signupForm button[type=submit]').click();await page.locator('#signupRecoveryGuide').waitFor({state:'visible'});
 if(!await page.locator('#signupErr').textContent().then(t=>t.includes('این ایمیل قبلاً ثبت شده است')))throw Error('Duplicate email message missing');
 await page.locator('#signupRecoveryLink').click();if(await page.locator('#forgotUser').inputValue()!=='duplicate@example.com')throw Error('Recovery did not receive duplicate email');
 console.log('Registration browser passed: nurse, resident years 1–4, Other required/custom field, legacy compatibility, bilingual lists with Persian wire values, profile metadata and recovery guidance.');
}finally{await browser.close()}
