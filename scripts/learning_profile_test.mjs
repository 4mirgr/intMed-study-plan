import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let language='fa';
const sandbox={document:{getElementById:()=>null,querySelectorAll:()=>[]},window:{addEventListener(){},IntMedI18n:{language:()=>language}},Intl,Event};
vm.createContext(sandbox);
for(const file of ['intmed-registration.js','intmed-learning-profile.js'])vm.runInContext(fs.readFileSync('docs/js/'+file,'utf8'),sandbox);
const reg=sandbox.window.IntMedRegistration,model=sandbox.window.IntMedLearningProfile.model;
assert.equal(reg.degrees.length,12);
assert(reg.valid('پرستار','پرستاری','تهران'));
for(let year=1;year<=4;year++){
 const label='رزیدنت سال '+'۰۱۲۳۴۵۶۷۸۹'[year];
 assert(reg.valid(label,'بیماری های داخلی',''));
 assert.equal(reg.residentYear(label),year);
 assert.equal(reg.normalizeDegree('رزیدنت سال '+year),label);
 assert.equal(reg.normalizeDegree('رزیدنت سال '+'٠١٢٣٤٥٦٧٨٩'[year]),label);
 assert.equal(model.infer({degree:label}).knowledgeLevel,year+1);
}
assert(!reg.valid('رزیدنت','',''));
assert(reg.valid('رزیدنت','','',{allowLegacyResident:true}));
assert.equal(model.infer({degree:'رزیدنت'}).residentYear,null);
for(const invalid of ['', ' ', 'سایر','Other','1','12345','به\u0000داشت','a'.repeat(121)]){
 assert(!reg.valid('سایر',invalid,''),JSON.stringify(invalid));
 assert(!model.validate({profession:'other',fieldOfStudy:invalid,knowledgeLevel:1}).valid);
}
assert(reg.valid('سایر','بهداشت حرفه‌ای',''));
assert(!reg.valid('پرستار','نام ناشناخته',''));
assert(!reg.valid('پرستار','','unknown'));
assert(!model.validate({profession:'resident',residentYear:null,knowledgeLevel:2}).valid);
for(const depth of [0,7,1.5,'2'])assert(!model.validate({profession:'nurse',knowledgeLevel:depth}).valid);
for(let depth=1;depth<=6;depth++){
 const result=model.validate({profession:'nurse',knowledgeLevel:depth,fieldOfStudy:'پرستاری',role:'admin',approved:true});
 assert(result.valid);
 assert.equal(result.value.profession,'nurse');
 assert(!('role' in result.value));assert(!('approved' in result.value));
 assert.equal(result.value.curriculumStatus,'pending-owner-rules');
}
language='en';
assert.equal(reg.displayLabel('پرستار'),'Nurse');
assert.equal(reg.displayLabel('رزیدنت سال ۴'),'Resident year 4');
assert(reg.provinces.every(value=>reg.displayLabel(value)!==value),'all province labels translated');
assert(reg.specialties.every(value=>reg.displayLabel(value)!==value),'all specialty labels translated');
assert.equal(reg.degrees[3],'رزیدنت سال ۱','translation does not mutate stored metadata');
console.log('Learning profile model passed: nurse, years 1–4, Other required, legacy resident, private preference scope and English labels.');

if(process.argv.includes('--browser')){
 const {chromium}=await import('playwright');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',error=>errors.push(String(error)));
  await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:12px;font:16px sans-serif}select,input{max-width:100%}button{padding:12px}</style><form id="signupForm"><label><select id="signupDegree"><option value="">Degree</option></select></label><div class="search-select" data-options="specialties"><input id="signupSpecialty"><div role="listbox" id="specialtyList" hidden></div></div></form><div id="learningProfileRoot"></div>`);
  await page.addStyleTag({path:'docs/learning-profile.css'});
  await page.evaluate(()=>{window.locale='fa';window.IntMedI18n={language:()=>window.locale};window.person='a';window.fail=false;window.writes=[];window.data={users:{a:{profile:{degree:'رزیدنت'},itemState:{}},b:{profile:{degree:'پرستار'},itemState:{}}}};});
  for(const file of ['intmed-registration.js','intmed-learning-profile.js'])await page.addScriptTag({path:'docs/js/'+file});
  await page.evaluate(()=>{window.IntMedLearningProfile.init({state:()=>window.data,user:()=>window.person,ready:()=>true,save:(key,value)=>{window.writes.push({owner:window.person,key,value});window.data.users[window.person].itemState[key]=value;},flush:()=>window.fail?Promise.reject(Error('offline')):Promise.resolve(true),wait:()=>Promise.resolve(true)});window.IntMedLearningProfile.render();});
  assert.equal(await page.locator('#signupDegree option').count(),13);
  await page.selectOption('#signupDegree','سایر');
  assert.equal(await page.locator('#signupSpecialty').evaluate(node=>node.required),true);
  await page.fill('#signupSpecialty','بهداشت حرفه‌ای');
  assert(await page.locator('#signupSpecialty').evaluate(node=>node.checkValidity()));
  await page.selectOption('#learningProfession','other');
  assert.equal(await page.locator('#learningField').evaluate(node=>node.required),true);
  await page.fill('#learningField','زیست پزشکی');
  await page.evaluate(()=>{document.querySelector('#learningKnowledgeLevel').value='5';document.querySelector('#learningKnowledgeLevel').dispatchEvent(new Event('input',{bubbles:true}));window.locale='en';window.dispatchEvent(new Event('intmed-languagechange'));});
  assert.equal(await page.locator('#learningField').inputValue(),'زیست پزشکی');
  assert.equal(await page.locator('#learningProfileRoot').getAttribute('dir'),'ltr');
  assert.equal(await page.locator('#learningProfileRoot h3').textContent(),'My learning pathway');
  assert.match(await page.locator('#learningKnowledgeLevel').getAttribute('aria-valuetext'),/5.*Resident year 4/);
  assert.equal(await page.locator('#signupDegree').inputValue(),'سایر');
  assert.equal(await page.locator('#signupDegree option:checked').textContent(),'Other');
  assert.equal(await page.locator('#signupSpecialty').inputValue(),'بهداشت حرفه‌ای');
  await page.evaluate(()=>{window.fail=true;});
  await page.click('#learningProfileRoot button[type=submit]');
  await page.waitForFunction(()=>document.querySelector('.lp-status').dataset.error==='true');
  assert.equal(await page.locator('#learningField').inputValue(),'زیست پزشکی');
  await page.evaluate(()=>{window.fail=false;});
  await page.click('#learningProfileRoot button[type=submit]');
  await page.waitForFunction(()=>document.querySelector('.lp-status').textContent==='Learning pathway saved and synced.');
  const saved=await page.evaluate(()=>window.writes.at(-1));assert.equal(saved.key,'learning-profile');assert.equal(saved.owner,'a');assert.equal(saved.value.knowledgeLevel,5);assert(!('role' in saved.value));
  await page.evaluate(()=>{window.person='b';window.IntMedLearningProfile.render();});
  assert.equal(await page.locator('#learningProfession').inputValue(),'nurse');
  assert.equal(await page.locator('#learningField').inputValue(),'');
  assert.match(await page.locator('.lp-role-hint').textContent(),/nurses/);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'mobile width has no overflow');
  assert.deepEqual(errors,[]);
  console.log('Learning profile Chromium passed: native signup, mobile layout, bilingual dirty input, sync failure/retry and owner isolation.');
 }finally{await browser.close();}
}
