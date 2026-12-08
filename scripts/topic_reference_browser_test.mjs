import assert from 'node:assert/strict';
import {chromium} from 'playwright';

// All account IDs, plans and teaching text are synthetic fixtures.
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const course={id:'fixture-reference',kind:'reference',title:'مباحث تکمیلی ساختگی',startDate:'2099-01-01',days:[{id:'nephro-edema',sessionId:'nephro-edema',topicIds:['nephro-edema'],title:'ادم ساختگی'}],i18n:{en:{title:'Synthetic supplementary references',days:[{id:'nephro-edema',title:'Synthetic edema'}]}}};
const exam={id:'fixture-exam',title:'برنامه آزمون ساختگی',startDate:'2026-11-29',examDate:'2026-12-15',dailyMinutes:210,timeZone:'Asia/Tehran',startTime:'09:00',days:[{id:'exam-day',date:'2026-11-29',sessionId:'exam-day',topicIds:['nephro-aki'],title:'روز آزمون ساختگی',minutes:210}],i18n:{en:{title:'Synthetic exam plan',days:[{id:'exam-day',title:'Synthetic exam day'}]}}};
const session={id:'nephro-edema',courseId:course.id,title:'ادم ساختگی',revision:1,reviewStatus:'draft',alignmentNote:'صرفا آزمون رابط کاربری.',review:[{id:'review',heading:'مرور ساختگی ادم',paragraphs:['این متن ساختگی فقط در حساب آزمایشی اول است.']}],flashcards:[{id:'card',front:'نمونه پرسش',back:'نمونه پاسخ'}],mcq:[{id:'q',stem:'کدام؟',options:['الف','ب'],correctIndex:0}],sources:[],i18n:{en:{flashcards:[{id:'card',front:'Synthetic question',back:'Synthetic answer'}],mcq:[{id:'q',stem:'Which?',options:['A','B'],correctIndex:0}],title:'Synthetic edema',alignmentNote:'Synthetic interface test only.',review:[{id:'review',heading:'Synthetic edema review',paragraphs:['This synthetic text belongs only to the first test account.']}],sources:[]}}};
// A second reference course can cover the same canonical topic without displacing its pointer.
const otherCourse={...course,id:'second-workshop',title:'کارگاه دوم',i18n:{en:{...course.i18n.en,title:'Second workshop'}}};
const baseItems={
 ['classroom:course:'+otherCourse.id]:otherCourse,
 ['classroom:session:'+otherCourse.id+':nephro-edema']:{...session,courseId:otherCourse.id},
 ['classroom:course:'+course.id]:course,
 ['classroom:course:'+exam.id]:exam,
 ['classroom:session:'+course.id+':nephro-edema']:session,
 ['classroom:topic-reference:nephro-edema']:{courseId:course.id,dayId:'nephro-edema'},
 // Malformed bindings cannot produce working buttons for other topics.
 ['classroom:topic-reference:nephro-aki']:{courseId:exam.id,dayId:'exam-day'},
 ['classroom:topic-reference:nephro-ckd']:{courseId:course.id,dayId:'nephro-edema'},
 ['classroom:topic-reference:nephro-gn']:{courseId:course.id,dayId:'missing'},
 ['classroom:topic-reference:gi-cirrhosis']:{courseId:'missing-course',dayId:'nephro-edema'},
 'nephro-aki':{note:'یادداشت ساختگی محفوظ'},
};
const states={[owner]:{itemState:structuredClone(baseItems),highlights:{},meta:{}},[other]:{itemState:{privateMarker:{text:'Unrelated synthetic account'}},highlights:{},meta:{}}};
const originalExam=JSON.stringify(exam),originalSession=JSON.stringify(session),otherBefore=JSON.stringify(states[other].itemState);
const executable=process.env.PLAYWRIGHT_EXECUTABLE_PATH;
const browser=await chromium.launch({...(executable?{executablePath:executable}:{}),args:['--no-sandbox']});
const base=process.env.INTMED_BASE_URL||'http://127.0.0.1:8765';
const errors=[],unexpected=[],writes=[];
function readOnlyStudy(w){
 const current=structuredClone(w.state),previous=structuredClone(w.before);
 for(const state of [current,previous]){
  delete state.loginLog;
  if(w.uid===owner)for(const key of Object.keys(state.itemState||{}))if(/^activity:nephro-aki:\d{4}-\d{2}-\d{2}$/.test(key))delete state.itemState[key];
 }
 return JSON.stringify(current)===JSON.stringify(previous);
}
async function account(uid){
 const context=await browser.newContext({viewport:{width:390,height:844},ignoreHTTPSErrors:process.env.INTMED_SELF_SIGNED_TEST==='1'});
 await context.addInitScript(uid=>localStorage.setItem('intmed_supabase_session',JSON.stringify({access_token:uid,user:{id:uid}})),uid);
 await context.route(/https:\/\/(?:[^/]+\.supabase\.co|api\.drgerami-md\.ir)\//,async route=>{
  const req=route.request(),url=new URL(req.url()),actor=(req.headers().authorization||'').replace('Bearer ','')||uid;
  assert.equal(actor,uid,'An account context cannot fetch another owner’s private state');
  if(url.pathname==='/rest/v1/profiles'){const profile={id:uid,username:'synthetic',full_name:'کاربر ساختگی',role:'user',approved:true};return route.fulfill({json:url.searchParams.has('id')?profile:[profile]});}
  if(url.pathname==='/rest/v1/study_state'){
   if(req.method()==='PATCH'){const body=req.postDataJSON();writes.push({uid,before:structuredClone(states[uid]),state:structuredClone(body.state)});states[uid]=body.state;return route.fulfill({json:[{user_id:uid,...body}]});}
   return route.fulfill({json:[{user_id:uid,state:states[uid],updated_at:'2026-11-29T06:00:00Z'}]});
  }
  if(['/rest/v1/tickets','/rest/v1/intmed_conversations','/rest/v1/intmed_recovery_tickets'].includes(url.pathname))return route.fulfill({json:[]});
  if(url.pathname==='/functions/v1/intmed-content-review')return route.fulfill({json:{items:[],counts:{}}});
  if(url.pathname==='/functions/v1/intmed-study-event')return route.fulfill({json:{sent:true}});
  if(url.pathname==='/functions/v1/intmed-telegram-bot')return route.fulfill({json:{ok:true}});
  unexpected.push(url.pathname);return route.fulfill({status:500,json:{error:'Unexpected synthetic fixture request'}});
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date('2026-11-29T07:00:00Z'));await page.goto(base);await page.waitForFunction(()=>/آنلاین|Online/.test(document.getElementById('connStatus').textContent));await page.waitForTimeout(850);
 return {context,page};
}
async function header(page){if(await page.locator('#headerCollapseBtn').getAttribute('aria-expanded')==='false')await page.locator('#headerCollapseBtn').click();}
async function education(page){await header(page);await page.locator('#tabBtnEducation').click();}
async function openEdema(page){
 const topic=page.locator('.topic-item').filter({has:page.locator('[data-lc="nephro-edema-mcq"]')});await topic.waitFor({state:'attached'});await topic.evaluate(e=>e.closest('.topic-cat').classList.add('open'));if(!await topic.evaluate(e=>e.classList.contains('open')))await topic.locator('.topic-open-btn').click();return topic;
}
try{
 const {context,page}=await account(owner);await education(page);const topic=await openEdema(page),button=topic.locator('[data-topic-reference="nephro-edema"]');await button.waitFor();assert.equal(await button.innerText(),'باز کردن کارگاه این مبحث');assert.equal(await page.locator('[data-topic-reference]').count(),1,'Malformed course/day/topic bindings never produce another supplement button');
 for(const language of ['fa','en']){
  await page.evaluate(lang=>window.IntMedI18n.setLanguage(lang),language);await page.waitForFunction(lang=>window.IntMedI18n.language()===lang,language);assert.equal(await button.innerText(),language==='fa'?'باز کردن کارگاه این مبحث':'Open topic workshop');
  await button.click();const root=page.locator('#workshopRoot');assert.equal(await page.locator('#tabBtnEducation').getAttribute('aria-pressed'),'true');await root.locator('.cr-reference-header').waitFor({state:'visible'});assert.equal(await root.locator('.cr-hero,.cr-settings,.cr-calendar-actions,.cr-day-date').count(),0);assert.equal(await root.locator('.cr-day-heading h3').innerText(),language==='fa'?'ادم ساختگی':'Synthetic edema');assert.equal(await root.locator('.cr-session-body h3').first().innerText(),language==='fa'?'مرور ساختگی ادم':'Synthetic edema review');
  assert.equal(await root.locator('.cr-source-chip').count(),0);
  assert.equal(await root.locator('.cr-course-select option').count(),2);
  await root.locator('.cr-course-select select').selectOption(otherCourse.id);
  assert.equal(await root.locator('.cr-reference-header h3').innerText(),language==='fa'?'کارگاه دوم':'Second workshop');
  for(const [kind,selector] of [['flashcards','.cr-flashcard'],['mcq','.cr-quiz-summary']]){
   const action=topic.locator('[data-learn-kind="'+kind+'"]');
   assert.match(await action.locator('.cnt').innerText(),/[۱1]/);await action.click();await root.locator(selector).waitFor({state:'visible'});
  }
  await header(page);await page.locator('#tabBtnClassroom').click();await page.locator('#classroomRoot .cr-hero').waitFor();
  assert.equal(await page.locator('#classroomRoot .cr-reference-header,#classroomRoot .cr-course-select').count(),0);
  await page.locator('#classroomRoot .cr-day-heading .cr-topic-links button').first().click();
  assert.equal(await page.locator('#tabBtnEducation').getAttribute('aria-pressed'),'true');
  await page.locator('.topic-item.open [data-lc="nephro-aki-lesson"]').waitFor();await page.locator('.topic-item.open .learn-panel .lesson-section, .topic-item.open .learn-panel .lesson-group-header').first().waitFor();
  await education(page);await openEdema(page);
 }
 await header(page);await page.locator('#tabBtnDashboard').click();const plans=page.locator('#classroomDashboardPlans');await plans.waitFor({state:'visible'});assert.equal(await plans.locator('article.annotation-card').count(),1);assert.match(await plans.innerText(),/Synthetic exam plan/);assert(!(await plans.innerText()).includes('Synthetic supplementary references'),'Supplementary references do not become dashboard exam plans');
 assert(writes.every(readOnlyStudy),'Only login and the opened canonical lesson activity may change; teaching, answers and notes stay untouched');assert.equal(JSON.stringify(states[owner].itemState['classroom:course:'+exam.id]),originalExam);assert.equal(JSON.stringify(states[owner].itemState['classroom:session:'+course.id+':nephro-edema']),originalSession);
 // A formerly valid topic pointer becomes inert when its course no longer exists.
 await context.close();const saved=states[owner].itemState['classroom:topic-reference:nephro-edema'];states[owner].itemState['classroom:topic-reference:nephro-edema']={courseId:'missing-course',dayId:'nephro-edema'};
 const missing=await account(owner);await education(missing.page);await openEdema(missing.page);assert.equal(await missing.page.locator('[data-topic-reference]').count(),0);await missing.context.close();states[owner].itemState['classroom:topic-reference:nephro-edema']=saved;
 const second=await account(other);await education(second.page);assert.equal(await second.page.locator('#privateWorkshop').isVisible(),false);await openEdema(second.page);assert.equal(await second.page.locator('[data-topic-reference]').count(),0,'A different account cannot see the owner’s reference launcher');await header(second.page);await second.page.locator('#tabBtnClassroom').click();await second.page.locator('#classroomRoot .cr-card').waitFor({state:'visible'});assert.equal(await second.page.locator('#classroomRoot .cr-reference-header').count(),0);assert(!(await second.page.locator('#classroomRoot').innerText()).includes('Synthetic edema'));await second.context.close();
 assert.equal(JSON.stringify(states[other].itemState),otherBefore);assert(writes.every(readOnlyStudy),'Reference reads never write private learning data');assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
 console.log('Workshop browser passed: owner-only topic launcher, direct lesson/flashcard/quiz actions, multi-collection FA/EN routing, malformed binding rejection, reference-free Classroom and dashboard, unchanged teaching data with normal login logging, and preserved exam/session/other-owner state.');
}finally{await browser.close();}
