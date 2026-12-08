import {applyStudyDeltaFixture} from './study_delta_fixture.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

// Every account, question, figure and lesson in this test is synthetic.
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',topicId='cardio-arrhythmia';
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jHFAAAAAASUVORK5CYII=';
function session(id,label){return {id,courseId:'fixture-reference',title:label,revision:1,reviewStatus:'draft',sources:[{id:'upload',title:'Private PDF paragraph source',url:'https://example.test/audit-only'}],review:[{id:'review',heading:'درس مستقل '+label,paragraphs:['هدایت قلبی را با ارتباط فعالیت دهلیز و بطن تحلیل کنید.'],paragraphIds:[id+'-p1'],sourceIds:['upload']}],algorithms:[{id:'algorithm',title:'مسیر تصمیم '+label,steps:['ابتدا پایداری بیمار را بررسی کنید.']}],mcq:[{id:id+'-q1',stem:'در بیمار ناپایدار با اختلال هدایت، نخستین اقدام چیست؟',options:['ارزیابی و حمایت فوری','انتظار بدون پایش'],correctIndex:0,explanation:'حمایت فوری لازم است.',optionExplanations:['درست؛ پایداری اولویت دارد.','انتظار ایمن نیست.'],sourceIds:['upload']}],flashcards:[{id:id+'-fc1',front:'اولویت در اختلال هدایت چیست؟',back:'ارزیابی پایداری بیمار'}],tables:[{id:id+'-table',title:'خلاصه تصمیم',columns:['یافته','اقدام'],rows:[['ناپایداری','حمایت فوری']]}],figures:id==='av'?[{id:'fixture-image',title:'نوار ساختگی',alt:'پیکسل ساختگی',caption:'تصویر ساختگی برای آزمون رابط.',imageDataUrl:png,credit:'PDF page 4',sourceIds:['upload']}]:[],i18n:{en:{title:'Synthetic '+id,review:[{id:'review',heading:'Independent '+id+' lesson',paragraphs:['Analyze conduction using atrial and ventricular activity relationships.']}],algorithms:[{id:'algorithm',title:'Decision pathway '+id,steps:['Assess hemodynamic stability first.']}],mcq:[{id:id+'-q1',stem:'What is the first step for an unstable patient with conduction disease?',options:['Immediate assessment and support','Wait without monitoring'],explanation:'Immediate support is required.',optionExplanations:['Correct: stability takes priority.','Waiting is unsafe.']}],flashcards:[{id:id+'-fc1',front:'What takes priority in conduction disease?',back:'Assess patient stability.'}],tables:[{id:id+'-table',title:'Decision summary',columns:['Finding','Action'],rows:[['Instability','Immediate support']]}],figures:id==='av'?[{id:'fixture-image',title:'Synthetic strip',alt:'Synthetic pixel',caption:'A synthetic interface-testing figure.',credit:'PDF page 4'}]:[]}}};}
const av=session('av','بلوک AV'),sa=session('sa','گره سینوسی');
const reference={id:'fixture-reference',kind:'reference',contentHome:'workshop',title:'مجموعه منتقل‌شده',days:[{id:'av',sessionId:'av',topicIds:[topicId],title:av.title},{id:'sa',sessionId:'sa',topicIds:[topicId],title:sa.title}],i18n:{en:{title:'Moved reference collection',days:[{id:'av',title:'Synthetic AV block'},{id:'sa',title:'Synthetic sinus node'}]}}};
const plan={id:'fixture-exam',title:'برنامه اصلی نفرولوژی',startDate:'2026-11-29',examDate:'2026-12-15',dailyMinutes:210,timeZone:'Asia/Tehran',startTime:'09:00',days:[{id:'day-01',sessionId:'day-01',date:'2026-11-29',title:'مطالعه اصلی',minutes:210}],i18n:{en:{title:'Main nephrology plan',days:[{id:'day-01',title:'Main study day'}]}}};
const itemState={
 'classroom:course:fixture-reference':reference,'classroom:course:fixture-exam':plan,
 'classroom:session:fixture-reference:av':av,'classroom:session:fixture-reference:sa':sa,
 ['classroom:topic-reference:'+topicId]:{courseId:reference.id,dayId:'av'},
 ['workshop:topic:'+topicId]:{topicId,sessionKeys:['classroom:session:fixture-reference:av','classroom:session:fixture-reference:sa']},
 'classroom:attempt:fixture-reference:av:frozen':{id:'frozen',courseId:reference.id,sessionId:'av',revision:1,round:1,startedAt:'2026-11-29T05:00:00Z',questions:[structuredClone(av.mcq[0])]},
 'classroom-answer:frozen:av-q1':{attemptId:'frozen',questionId:'av-q1',selectedIndex:1,answeredAt:'2026-11-29T05:01:00Z'},
 'classroom-note:fixture-reference:av':{text:'یادداشت قدیمی محفوظ',updatedAt:'2026-11-29T05:02:00Z'},
 [topicId]:{note:'یادداشت مبحث محفوظ',status:'خوب'}
};
const states={[owner]:{itemState:structuredClone(itemState),highlights:{},meta:{}},[other]:{itemState:{privateMarker:{text:'Other account'}},highlights:{},meta:{}}};
const ownerBefore=structuredClone(states[owner].itemState),otherBefore=structuredClone(states[other].itemState);
const oldDoc={lesson:[{id:'legacy',heading:'نسخه پیشین',paragraphs:[{id:'legacy-p1',text:'متن نسخه پیشین محفوظ است.'}]}],mcq:[],flashcards:[],tables:[],images:[],kfPmp:[],sources:[]};
const browser=await chromium.launch({...(process.env.PLAYWRIGHT_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}:{}),args:['--no-sandbox']});
const errors=[],unexpected=[],writes=[];
async function account(uid,width=390){
 const context=await browser.newContext({viewport:{width,height:900},ignoreHTTPSErrors:process.env.INTMED_SELF_SIGNED_TEST==='1'});
 await context.addInitScript(uid=>localStorage.setItem('intmed_supabase_session',JSON.stringify({access_token:uid,user:{id:uid}})),uid);
 await context.route('**/content/topics/cardio-arrhythmia.json*',route=>route.fulfill({json:oldDoc}));
 await context.route(/https:\/\/(?:[^/]+\.supabase\.co|api\.drgerami-md\.ir)\//,async route=>{
  const req=route.request(),url=new URL(req.url()),actor=(req.headers().authorization||'').replace('Bearer ','')||uid;assert.equal(actor,uid,'Network state access is bound to the signed-in owner');
  if(url.pathname==='/rest/v1/profiles'){const p={id:uid,username:'synthetic',full_name:'کاربر ساختگی',role:'user',approved:true};return route.fulfill({json:url.searchParams.has('id')?p:[p]});}
  if(url.pathname==='/rest/v1/rpc/merge_intmed_study_delta'){const receipt=applyStudyDeltaFixture(states[uid],req.postDataJSON());writes.push({uid,state:structuredClone(states[uid])});return route.fulfill({json:receipt});}
 if(url.pathname==='/rest/v1/study_state'){
   if(req.method()==='PATCH'){const body=req.postDataJSON();writes.push({uid,state:structuredClone(body.state)});states[uid]=body.state;return route.fulfill({json:[{user_id:uid,...body}]});}
   return route.fulfill({json:[{user_id:uid,state:states[uid],updated_at:'2026-11-29T06:00:00Z'}]});
  }
  if(['/rest/v1/tickets','/rest/v1/intmed_conversations','/rest/v1/intmed_recovery_tickets'].includes(url.pathname))return route.fulfill({json:[]});
  if(url.pathname==='/functions/v1/intmed-content-review')return route.fulfill({json:{items:[],counts:{}}});
  if(url.pathname==='/functions/v1/intmed-study-event')return route.fulfill({json:{sent:true}});
  if(url.pathname==='/functions/v1/intmed-telegram-bot')return route.fulfill({json:{ok:true}});
  unexpected.push(url.pathname);return route.fulfill({status:500,json:{error:'Unexpected fixture request'}});
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.clock.setFixedTime(new Date('2026-11-29T07:00:00Z'));await page.goto(process.env.INTMED_BASE_URL||'http://127.0.0.1:8765');await page.waitForFunction(()=>/آنلاین|Online/.test(document.getElementById('connStatus').textContent));await page.waitForTimeout(600);return {context,page};
}
async function header(page){if(await page.locator('#headerCollapseBtn').getAttribute('aria-expanded')==='false')await page.locator('#headerCollapseBtn').click();}
async function openTopic(page){await header(page);await page.locator('#tabBtnEducation').click();const topic=page.locator('.topic-item').filter({has:page.locator('[data-lc="cardio-arrhythmia-mcq"]')});await topic.waitFor({state:'attached'});await topic.evaluate(e=>e.closest('.topic-cat').classList.add('open'));if(!await topic.evaluate(e=>e.classList.contains('open')))await topic.locator('.topic-open-btn').click();return topic;}
async function learn(topic,type){await topic.locator('[data-learn-kind="'+type+'"]').click();await topic.locator('.learn-panel').waitFor({state:'visible'});}
try{
 const first=await account(owner);const {page}=first;let topic=await openTopic(page);
 assert.equal(await topic.locator('[data-workshop-view]').count(),3,'Updated, previous-material and preserved-history controls are present');
 for(const language of ['fa','en'])for(const width of [390,1440]){
  await page.setViewportSize({width,height:900});await page.evaluate(lang=>window.IntMedI18n.setLanguage(lang),language);topic=await openTopic(page);
  await topic.locator('[data-workshop-view="current"]').click();const panel=topic.locator('.learn-panel');await panel.locator('.lesson-heading').first().waitFor();
  assert.equal(await panel.locator('.lesson-heading').count(),4,'Two linked topics each contribute review and algorithm');
  assert.match(await panel.innerText(),language==='en'?/Independent av lesson/:/درس مستقل/);assert.doesNotMatch(await panel.innerText(),/PDF|paragraph source|طبق سؤال/);
  if(language==='en')assert.equal(/[\u0600-\u06ff]/.test(await panel.innerText()),false,'The curated English reading surface has no Persian lesson prose');
  await learn(topic,'flashcards');assert.equal(await panel.locator('.fc-card').count(),2);await panel.locator('.fc-reveal').first().click();assert.match(await panel.locator('.fc-back').first().innerText(),language==='en'?/stability/:/پایداری/);
  await learn(topic,'tables');assert.equal(await panel.locator('.md-table').count(),2);
  await learn(topic,'images');assert.equal(await panel.locator('.img-inline').count(),1);await panel.locator('.img-inline').evaluate(image=>image.decode());assert.equal(await panel.locator('.img-inline').getAttribute('src'),png);assert.doesNotMatch(await panel.innerText(),/PDF page/);
  await learn(topic,'mcq');assert.equal(await panel.locator('.mcq-block').count(),2);assert.equal(await panel.locator('.question-sources a').count(),0,'Question explanation does not expose intake references');
  if(language==='fa'&&width===390){
   const initial=await page.evaluate(topic=>window.IntMedExams.current(topic,'mcq'),topicId);assert.equal(initial.questions[0].label,av.mcq[0].stem);
   await panel.locator('[data-question-id="av-q1"] .mcq-opt').first().click();
   const locked=await page.evaluate(({topic,id})=>window.IntMedExams.response(window.IntMedExams.current(topic,'mcq'),id),{topic:topicId,id:'av-q1'});assert.equal(locked.selectedIndex,0);assert.equal(locked.correct,true);
   await page.evaluate(()=>window.IntMedI18n.setLanguage('en'));
   await panel.locator('[data-question-id="sa-q1"] .mcq-stem').waitFor();assert.match(await panel.locator('[data-question-id="sa-q1"] .mcq-stem').innerText(),/What is the first step/);
   assert.equal(await panel.locator('[data-question-id="av-q1"] .mcq-opt:disabled').count(),2,'The first locked response stays locked when the display language changes');
   await panel.locator('[data-question-id="sa-q1"] .mcq-opt').nth(1).click();
   const continued=await page.evaluate(topic=>{const attempt=window.IntMedExams.current(topic,'mcq');return {attempt,first:window.IntMedExams.response(attempt,'av-q1'),second:window.IntMedExams.response(attempt,'sa-q1'),score:window.IntMedExams.summary(attempt)};},topicId);
   assert.equal(continued.attempt.id,initial.id,'Switching FA to EN continues the same practice round');assert.equal(continued.attempt.questions[0].label,av.mcq[0].stem,'The frozen Persian question label is never overwritten by its English display');assert.deepEqual(continued.first,locked,'A locked response is immutable across language changes');assert.equal(continued.second.selectedIndex,1);assert.equal(continued.second.correct,false);assert.equal(continued.score.answered,2);assert.equal(continued.score.correct,1);assert.equal(continued.score.wrong,1);
   assert.equal(await panel.locator('.section-caption').count(),0,'A language-only change does not warn that the clinical question changed');
   await page.evaluate(()=>window.IntMedI18n.setLanguage('fa'));
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,language+' '+width+' stays inside the viewport');
 }
 await topic.locator('[data-workshop-view="archive"]').click();assert.match(await topic.locator('.learn-panel').innerText(),/نسخه پیشین/,'The original canonical lesson remains accessible');
 await topic.locator('[data-workshop-view="current"]').click();assert.match(await topic.locator('.learn-panel').innerText(),/Independent av lesson/,'Returning to the curated edition restores its English prose');
 await header(page);await page.locator('#tabBtnClassroom').click();const root=page.locator('#classroomRoot');await root.locator('.cr-hero').waitFor();assert.equal(await root.locator('.cr-course-select option').count(),0,'Moved references no longer appear as ordinary teaching courses');assert.match(await root.innerText(),/Main nephrology plan/);
 topic=await openTopic(page);await topic.locator('[data-workshop-view="history"]').click();await root.locator('.cr-reference-header').waitFor({state:'visible'});assert.match(await root.innerText(),/Synthetic AV block/);assert.equal(await root.locator('.cr-source-chip').count(),0,'Historical review retains provenance outside the learner prose');
 await root.locator('.cr-section-button').nth(2).click();await root.locator('.cr-history').waitFor();await root.locator('.cr-history').evaluate(node=>node.open=true);await root.locator('.cr-history-round').evaluate(node=>node.open=true);assert.match(await root.locator('.cr-history').innerText(),/Needs review/,'The original locked incorrect response remains reviewable after relocation');
 await first.context.close();
 const second=await account(other);const otherTopic=await openTopic(second.page);assert.equal(await otherTopic.locator('[data-workshop-view]').count(),0,'A different owner has no private Workshop controls');await learn(otherTopic,'lesson');assert.doesNotMatch(await otherTopic.locator('.learn-panel').innerText(),/Independent av lesson|درس مستقل/);await second.context.close();
 for(const [key,value] of Object.entries(ownerBefore))assert.deepEqual(states[owner].itemState[key],value,'Existing source, notes, plan and frozen attempts remain unchanged: '+key);
 assert.deepEqual(states[other].itemState,otherBefore);
 for(const key of Object.keys(states[owner].itemState))if(!Object.hasOwn(ownerBefore,key))assert.match(key,/^(?:exam-(?:definition|attempt|answer):|quiz:cardio-arrhythmia:(?:av|sa)-q1$|activity:cardio-arrhythmia:2026-11-29$)/,'Only ordinary practice definitions/rounds/answers, compatibility quiz results and existing topic-open activity logging may be created');
 for(const write of writes)for(const [key,value] of Object.entries(write.uid===owner?ownerBefore:otherBefore))assert.deepEqual(write.state.itemState[key],value,'Every intermediate save preserves preexisting item state');
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
 console.log('Workshop browser passed: FA/EN curated lessons and practice, private PNGs, responsive layouts, preserved archives/history/plans, safe ordinary practice creation and owner isolation.');
}finally{await browser.close();}
