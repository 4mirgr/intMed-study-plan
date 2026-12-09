import {applyStudyDeltaFixture} from './study_delta_fixture.mjs';
import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const playwright=createRequire(import.meta.url)('playwright'),engine=process.env.PLAYWRIGHT_BROWSER||'chromium',exe=process.env.PLAYWRIGHT_EXECUTABLE_PATH;
const browser=await playwright[engine].launch({headless:true,...(exe?{executablePath:exe}:{})});
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',pending='33333333-3333-4333-8333-333333333333',topic='cardio-ecg';
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
let admin=false,profileWrites=0,stateWrites=0,adminUpdates=0,conversations=[];
const profiles=[{id:owner,username:'owner',full_name:'کاربر آزمایشی',degree:'رزیدنت',email:'owner@example.com',approved:true,role:'user',province:'تهران',specialty:'پزشکی داخلی'},{id:other,username:'member',full_name:'کاربر دوم',role:'user',approved:true,email:'other@example.com'},{id:pending,username:'pending',role:'user',approved:false,rejected:false}];
const states={[owner]:{itemState:{[topic]:{note:'یادداشت قبلی',status:'ضعیف'}},highlights:{[topic]:[{id:'stable-hl',quote:'متن مهم',note:'یادداشت هایلایت'}]},meta:{}},[other]:{itemState:{['activity:'+topic+':'+today]:{opens:5,seconds:120,lastOpenedAt:new Date().toISOString()},['favorite:'+topic]:{favorite:true}},highlights:{},meta:{}},[pending]:{itemState:{},highlights:{},meta:{}}};
const examDay=new Date(Date.parse(today+'T12:00:00Z')+16*86400000).toISOString().slice(0,10);
function curriculum(category,topicId,title,enTitle){const id='education-'+category+'-20261208',unit={id:'unit-01',title:'درس ساختگی',topicIds:[topicId],sessionId:'lesson-01',objectives:[],estimatedMinutes:90};return {id,kind:'curriculum',title,units:[unit],days:[{id:'unit-01',kind:'learn',date:null,title:'درس ساختگی',topicIds:[topicId],sessionId:'lesson-01',unitIds:[unit.id]}],i18n:{en:{title:enTitle,units:[{id:unit.id,title:'Synthetic lesson',objectives:[]}]}}};}
const educationFixtures={
 'classroom:course:nephro-20261129':{id:'nephro-20261129',title:'آموزش نفرولوژی؛ دور اول۱۰روزه',examDate:examDay,dailyMinutes:210,units:[{id:'aki',topicIds:['nephro-aki']}],days:[{id:'day-01',date:today,title:'درس ساختگی کلیه',topicIds:['nephro-aki']}],i18n:{en:{title:'Nephrology training: first pass',days:[{id:'day-01',title:'Synthetic renal lesson'}]}}},
 'classroom:course:education-nephro-20261208':curriculum('nephro','nephro-aki','آموزش جامع نفرولوژی: از تصمیم بالینی تا تمرین','Comprehensive nephrology teaching'),
 'classroom:course:education-gi-20261208':curriculum('gi','gi-cirrhosis','آموزش مفهومی گوارش و کبد','Conceptual gastroenterology teaching'),
 'classroom:course:education-endo-20261208':curriculum('endo','endo-diabetes-tx','آموزش مفهومی غدد و متابولیسم','Conceptual endocrine teaching'),
 'classroom:course:education-pulm-20261208':curriculum('pulm','pulm-copd','آموزش مفهومی ریه','Conceptual lung teaching'),
 'classroom:course:custom-renal':{id:'custom-renal',kind:'learning',title:'برنامه شیفت شب من',examDate:examDay,dailyMinutes:45,units:[{id:'aki',topicIds:['nephro-aki']}],days:[],i18n:{en:{title:'My night-shift plan'}}},
 'classroom:course:custom-mixed':{id:'custom-mixed',kind:'learning',title:'برنامه ترکیبی من',examDate:examDay,dailyMinutes:60,units:[{id:'mixed',topicIds:['nephro-aki','gi-cirrhosis']}],days:[],i18n:{en:{title:'My mixed plan'}}},
 'classroom:course:hidden-workshop':{id:'hidden-workshop',kind:'reference',contentHome:'workshop',title:'مرجع خصوصی',days:[]}
};
Object.assign(states[owner].itemState,educationFixtures);const courseOriginals=JSON.stringify(educationFixtures);
const page=await browser.newPage({ignoreHTTPSErrors:process.env.INTMED_SELF_SIGNED_TEST==='1',viewport:{width:390,height:844}});await page.clock.install({time:new Date()});
await page.addInitScript(id=>localStorage.setItem('intmed_supabase_session',JSON.stringify({access_token:'test-token',user:{id,email:'owner@example.com'}})),owner);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route(/https:\/\/(?:[^/]+\.supabase\.co|api\.drgerami-md\.ir)\//,async route=>{
 const req=route.request(),u=new URL(req.url()),method=req.method();
 if(u.pathname==='/rest/v1/profiles'){
  if(method==='PATCH'){profileWrites++;Object.assign(profiles[0],req.postDataJSON());return route.fulfill({status:204,body:''});}
  const list=(admin?profiles:[profiles[0]]).map(p=>p.id===owner?{...p,role:admin?'admin':'user'}:p);
  return route.fulfill({json:u.searchParams.has('id')?list[0]:list});
 }
 if(u.pathname==='/rest/v1/rpc/merge_intmed_study_delta'){const receipt=applyStudyDeltaFixture(states[owner],req.postDataJSON());stateWrites++;return route.fulfill({json:receipt});}
 if(u.pathname==='/rest/v1/study_state'){
  if(method==='PATCH'){stateWrites++;const body=req.postDataJSON();states[owner]=body.state;return route.fulfill({json:[{user_id:owner,...body}]});}
  return route.fulfill({json:(u.searchParams.has('user_id')?[owner]:(admin?Object.keys(states):[owner])).map(id=>({user_id:id,state:states[id],updated_at:'2026-10-21T10:00:00Z'}))});
 }
 if(u.pathname==='/rest/v1/tickets')return route.fulfill({json:[]});
 if(u.pathname==='/rest/v1/intmed_conversations')return route.fulfill({json:conversations});
 if(u.pathname==='/rest/v1/rpc/mark_intmed_conversation_read'){const body=req.postDataJSON(),thread=conversations.find(c=>c.id===body.target_conversation);if(thread)thread.intmed_conversation_reads=[{user_id:owner,last_read_at:new Date().toISOString(),last_read_message_id:body.target_message}];return route.fulfill({status:204,body:''});}
 if(u.pathname==='/functions/v1/intmed-telegram-bot'||u.pathname==='/functions/v1/intmed-study-event')return route.fulfill({json:{ok:true}});
 if(u.pathname==='/functions/v1/intmed-content-review')return route.fulfill({json:{items:[],counts:{}}});
 if(u.pathname==='/rest/v1/rpc/update_intmed_username'){profiles[0].username=req.postDataJSON().new_username;return route.fulfill({status:204,body:''});}
 if(u.pathname==='/rest/v1/rpc/set_intmed_user_approval'){const body=req.postDataJSON(),p=profiles.find(p=>p.id===body.target_user);p.approved=body.new_approved;p.rejected=!p.approved;return route.fulfill({status:204,body:''});}
 if(u.pathname==='/functions/v1/intmed-admin-user'){const body=req.postDataJSON(),p=profiles.find(p=>p.id===body.userId);adminUpdates++;Object.assign(p,{username:body.username,email:body.email,full_name:body.profile.fullName,degree:body.profile.degree,specialty:body.profile.specialty,province:body.profile.province,id_number:body.profile.idNumber,phone:body.profile.phone});return route.fulfill({json:body});}
 if(u.pathname==='/functions/v1/intmed-signup-notify'){const body=req.postDataJSON();return route.fulfill({json:body.action==='discover'?{chats:[{id:'123',name:'مدیر'}]}:body.action==='status'?{tokenConfigured:true,connected:true,pending:1}:{connected:true,sent:1}});}
 throw Error('Unexpected endpoint '+u.pathname);
});
await page.route('**/rest/v1/intmed_recovery_tickets?*',r=>r.fulfill({json:[]}));
try{
 await page.goto(process.env.INTMED_BASE_URL||'http://127.0.0.1:8765');await page.waitForFunction(()=>document.getElementById('connStatus').textContent.includes('آنلاین'));
 assert.equal(await page.locator('header.top').evaluate(e=>e.classList.contains('collapsed')),true,'Mobile header should start collapsed');
 const collapsedHeight=await page.locator('header.top').evaluate(e=>e.getBoundingClientRect().height);assert.ok(collapsedHeight<80,'Collapsed mobile header is too tall: '+collapsedHeight);
 assert.equal(await page.locator('#accountQuickBtn').isVisible(),true,'Collapsed mobile header lost account shortcut');assert.equal(await page.locator('#messagesQuickBtn').isVisible(),false,'Collapsed mobile header should keep secondary controls hidden');
 const collapsedSync=await page.locator('#connStatus').evaluate(e=>({display:getComputedStyle(e).display,header:e.closest('header').className,mobile:matchMedia('(max-width:600px)').matches}));assert.equal(collapsedSync.display,'none','Collapsed mobile header should hide sync status: '+JSON.stringify(collapsedSync));
 const collapsedSizes=await page.locator('#accountQuickBtn,#themeToggleCompactBtn,#headerCollapseBtn').evaluateAll(nodes=>nodes.map(n=>[n.getBoundingClientRect().width,n.getBoundingClientRect().height,getComputedStyle(n).borderRadius]));assert.deepEqual(collapsedSizes,[[38,38,'12px'],[38,38,'12px'],[38,38,'12px']]);
 await page.locator('#headerCollapseBtn').click();assert.ok(await page.locator('header.top').evaluate(e=>e.getBoundingClientRect().height)<340,'Expanded mobile header takes too much of the viewport');assert.equal(await page.locator('.header-quick-actions>#connStatus').isVisible(),true,'Expanded sync status is not in the upper icon row');
 const actionLayout=await page.locator('#themeToggleBtn,#logoutBtn').evaluateAll(nodes=>nodes.map(n=>({x:n.getBoundingClientRect().x,w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height,r:getComputedStyle(n).borderRadius})));assert.ok(actionLayout.every(v=>v.w>120&&v.h>=42),'Mobile theme/logout actions must keep their full-size treatment: '+JSON.stringify(actionLayout));assert.ok(actionLayout[1].x<actionLayout[0].x,'Logout must stay left of theme control');
 assert.equal(await page.locator('.study-hero + .site-updates').count(),1,'Product news must follow personal study greeting');assert.ok((await page.locator('.site-updates').textContent()).includes('کتابخانهٔ تصاویر و الگوریتم‌ها'),'Library release is missing from product news');
 const row=page.locator('.topic-item').filter({hasText:'خواندن و تفسیر ECG'});await row.evaluate(e=>e.closest('.topic-cat').classList.add('open'));await row.locator('.topic-open-btn').click();
 await row.locator('.topic-tags summary').click();await row.locator('[data-study-tag="مطالعه‌شده"]').click();await row.locator('[data-study-tag="مهم"]').click();await row.locator('.topic-favorite').click();
 await page.waitForTimeout(300);assert.equal(await row.locator('.topic-favorite').evaluate(e=>getComputedStyle(e).color),'rgb(233, 77, 157)');
 await row.locator('.learn-btn').filter({hasText:'درسنامه'}).click();await row.locator('.lesson-section').first().waitFor({state:'attached'});await page.waitForTimeout(700);
 assert.equal(states[owner].itemState['activity:'+topic+':'+today].opens,1);assert.equal(states[owner].itemState['tag:'+topic].tags.length,2);
 await page.clock.fastForward(30010);await page.waitForTimeout(700);assert.ok(states[owner].itemState['activity:'+topic+':'+today].seconds>0);
 await row.locator('.learn-btn').filter({hasText:'آزمون ۴ گزینه‌ای'}).click();await row.locator('.mcq-block').first().waitFor({state:'visible'});
 const payload=await (await page.request.get(new URL('/content/topics/cardio-ecg.json',process.env.INTMED_BASE_URL||'http://127.0.0.1:8765').href)).json();
 await row.locator('.mcq-block').first().locator('.mcq-opt').nth(payload.mcq[0].correctIndex).click();await page.waitForTimeout(700);
 assert.equal(states[owner].itemState['quiz:'+topic+':'+payload.mcq[0].id].firstCorrect,true);
 await page.locator('#tabBtnDashboard').click();assert.ok((await page.locator('#studyQuizSummary').textContent()).includes('۱۰۰'));assert.ok((await page.locator('#studyMetrics').textContent()).includes('۱'));assert.equal(await page.locator('#studyTagged [data-insight-topic]').count(),1);
 const teaching=page.locator('#classroomDashboardPlans');
 assert.equal(await teaching.locator('[data-education-subject=nephro]').count(),1,'The exam plan and full nephrology library form one subject card');
 assert.deepEqual(await teaching.locator('article > h4').allTextContents(),['نفرولوژی','گوارش و کبد','غدد و متابولیسم','ریه','برنامه ترکیبی من']);
 assert.doesNotMatch(await teaching.innerText(),/آموزش (?:جامع|مفهومی)|undefined/,'Builtin headings are short and templates do not invent exam values');
 assert.match(await teaching.locator('[data-education-subject=nephro]').innerText(),/برنامه شیفت شب من/,'The custom plan name is retained inside the subject');
 for(const category of ['gi','endo','pulm']){const card=teaching.locator('[data-education-subject='+category+']');assert.equal(await card.locator('[data-education-schedule]').count(),1);assert.equal(await card.locator('.classroom-dashboard-plan').count(),0,'Undated curricula are not personal schedules');assert.doesNotMatch(await card.innerText(),/آزمون:|روزانه|undefined|۰ دقیقه/);}
 await page.evaluate(()=>window.IntMedI18n.setLanguage('en'));
 assert.deepEqual(await teaching.locator('article > h4').allTextContents(),['Nephrology','Gastroenterology and liver','Endocrinology and metabolism','Pulmonology','My mixed plan']);
 assert.doesNotMatch(await teaching.innerText(),/[\u0600-\u06ff]/,'Authored subject/planning display is completely English');
 await page.evaluate(()=>window.IntMedI18n.setLanguage('fa'));
 // Load the lazy module once, then observe dashboard navigation arguments only.
 await page.locator('#tabBtnClassroom').click();await page.waitForFunction(()=>!!window.IntMedClassroom);
 await page.evaluate(()=>{window.__dashboardLearningOpens=[];window.__dashboardOriginalOpen=window.IntMedClassroom.open;window.IntMedClassroom.open=options=>window.__dashboardLearningOpens.push(options);});
 await page.locator('#tabBtnDashboard').click();
 await teaching.locator('[data-education-schedule=education-gi-20261208]').click();
 assert.deepEqual(await page.evaluate(()=>window.__dashboardLearningOpens.at(-1)),{courseId:'education-gi-20261208',planning:true},'Subject planning targets the selected library without a fabricated schedule');
 await page.locator('#tabBtnDashboard').click();await teaching.locator('[data-education-manage=nephro-20261129]').click();
 assert.deepEqual(await page.evaluate(()=>window.__dashboardLearningOpens.at(-1)),{courseId:'nephro-20261129',settings:true},'The original exam plan remains the settings target');
 await page.locator('#tabBtnDashboard').click();
 assert.equal(JSON.stringify(Object.fromEntries(Object.keys(educationFixtures).map(key=>[key,states[owner].itemState[key]]))),courseOriginals,'Reading/grouping/planning navigation never rewrites any course');
 await page.evaluate(()=>window.IntMedClassroom.open=window.__dashboardOriginalOpen);
 await page.locator('#planDateOpen').click();assert.equal(await page.locator('#planDate').getAttribute('aria-expanded'),'true');assert.ok(await page.locator('.persian-calendar-day').count()>=29);await page.locator('.persian-calendar-day.selected').click();assert.equal(await page.locator('#planDate').getAttribute('aria-expanded'),'false');assert.match(await page.locator('#planDate').inputValue(),/^[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}$/);
 const clock=page.locator('#planStartTime');
 assert.equal(await clock.locator('option:checked').allTextContents().then(values=>values.join(':')),'۰۹:۰۰');
 for(const width of [1440,680,390,320]){
  await page.setViewportSize({width,height:844});
  const boxes=await page.locator('#planTopic,.study-plan-field .persian-date-field,#planStartTime,#planMinutes').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,w:r.width,h:r.height,y:r.y};}));
  assert.ok(boxes.every(r=>Math.abs(r.h-46)<1),'Dashboard fields share a height');
  if(width<=440)assert.ok(boxes.every(r=>Math.abs(r.x-boxes[0].x)<1&&Math.abs(r.w-boxes[0].w)<1),'Dashboard mobile fields share both edges');
  await page.locator('#planDateOpen').click();const bounds=await page.locator('#planDateCalendar').boundingBox();
  assert.ok(bounds.x>=11&&bounds.x+bounds.width<=width-11,'Dashboard calendar fits viewport');
  await page.keyboard.press('Escape');
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('#planTopic').fill(await page.locator('#planTopicOptions option').first().getAttribute('value'));
 await clock.locator('select').first().selectOption('23');await clock.locator('select').last().selectOption('45');
 await page.locator('#studyPlanForm button[type="submit"]').click();
 await page.waitForFunction(()=>document.getElementById('studyPlanStatus').textContent.includes('ارسال شد'));
 await page.waitForTimeout(700);
 const savedPlan=Object.values(states[owner].itemState).find(value=>value.id?.startsWith('plan:'));
 assert.equal(savedPlan.dueDate,today);assert.equal(savedPlan.startTime,'23:45');assert.equal(savedPlan.timeZone,'Asia/Tehran');
 await page.locator('#studyTagFilter').selectOption('نیاز به مرور');assert.equal(await page.locator('#studyTagged [data-insight-topic]').count(),0);
 await page.waitForTimeout(700);const preserved=JSON.stringify(states[owner]);const previousStateWrites=stateWrites;
 conversations=[{id:'44444444-4444-4444-8444-444444444444',user_id:owner,subject:'پشتیبانی',status:'open',created_at:'2026-10-26T10:00:00Z',last_message_at:'2026-10-26T10:01:00Z',intmed_messages:[{id:'55555555-5555-4555-8555-555555555555',sender_id:null,sender_role:'admin',body:'پاسخ تازهٔ مدیر',created_at:'2026-10-26T10:01:00Z'}],intmed_conversation_reads:[]}];
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.waitForFunction(()=>!document.getElementById('messagesBadge').hidden);
 assert.equal(await page.locator('#messagesBadge').textContent(),'۱');assert.equal(await page.locator('#headerCollapseBtn').evaluate(e=>e.classList.contains('has-message-notification')),true,'New message did not notify the collapsed-header control');
 await page.locator('#messagesQuickBtn').click();assert.equal(await page.locator('#tabPanelMessages').isVisible(),true);assert.equal(await page.locator('#ticketMessage').isVisible(),true);assert.equal(await page.locator('#profileEditor').isVisible(),false,'Profile leaked into the messages workspace');
 await page.waitForFunction(()=>document.getElementById('ticketHistoryList').textContent.includes('پاسخ تازهٔ مدیر'));await page.waitForFunction(()=>document.getElementById('messagesBadge').hidden);
 await page.locator('#accountQuickBtn').click();assert.equal(await page.locator('#tabPanelAccount').isVisible(),true);assert.equal(await page.locator('#profileEditor').getAttribute('open'),'');assert.equal(await page.locator('#ticketMessage').isVisible(),false,'Messages leaked into the account workspace');
 await page.locator('#profileInput-fullName').fill('نام ویرایش‌شده');await page.locator('#profileInput-province').click();assert.equal(await page.locator('#profileInput-province').getAttribute('aria-expanded'),'true');await page.locator('#profileInput-province').fill('فار');await page.locator('#profileInput-province-options [role=option]').filter({hasText:'فارس'}).click();assert.equal(await page.locator('#profileInput-province').inputValue(),'فارس');await page.locator('#profileSaveBtn').click();await page.waitForFunction(()=>document.getElementById('profileSavedNote').textContent.includes('مشخصات ذخیره شد'));
 assert.equal(profileWrites,1);assert.equal(stateWrites,previousStateWrites,'Profile edit rewrote study state');assert.equal(JSON.stringify(states[owner]),preserved);assert.equal(profiles[0].full_name,'نام ویرایش‌شده');assert.equal(await page.locator('#profileInput-email').getAttribute('readonly'),'');
 await page.locator('.account-security summary').click();await page.locator('#accountUsername').fill('new_username');await page.locator('#accountSave').click();await page.waitForFunction(()=>document.getElementById('accountStatus').textContent.includes('اطلاعات حساب ذخیره شد'));assert.equal(profiles[0].username,'new_username');assert.equal(states[owner].highlights[topic][0].id,'stable-hl');
 admin=true;await page.reload();await page.waitForFunction(()=>document.getElementById('connStatus').textContent.includes('آنلاین'));await page.locator('#headerCollapseBtn').click();await page.locator('#tabBtnManagement').click();
 assert.equal(await page.locator('#adminPanelCard').isVisible(),true);assert.equal(await page.locator('[data-user-row="'+owner+'"]').count(),1,'Admin cannot edit own profile');assert.equal(await page.locator('#studyMetrics').isVisible(),false);assert.ok((await page.locator('#managementBadge').textContent()).includes('۱'));assert.ok((await page.locator('#adminOverview').textContent()).includes('منتظر تأیید'));assert.ok((await page.locator('#adminReadChart').textContent()).includes('خواندن و تفسیر ECG'));
 await page.locator('#analyticsMetric').selectOption('completed');assert.ok((await page.locator('#adminReadChart').textContent()).includes('۱ کاربر'));await page.locator('#analyticsMetric').selectOption('readers');assert.ok((await page.locator('#adminReadChart').textContent()).includes('۲ کاربر'));
 await page.locator('[data-user-toggle="'+other+'"]').click();assert.equal(await page.locator('#passBox-'+other).count(),0,'Admin password editor must stay unavailable');await page.locator('#adminEdit-'+other+'-username').fill('member_edited');await page.locator('#adminEdit-'+other+'-fullName').fill('کاربر ویرایش‌شده');await page.locator('#adminEdit-'+other+'-email').fill('edited@example.com');await page.locator('#adminEdit-'+other+'-specialty').fill('داخلی');await page.locator('#adminEdit-'+other+'-specialty-options [role=option]').filter({hasText:'بیماری های داخلی'}).click();await page.locator('#adminEdit-'+other+'-province').fill('فارس');await page.locator('#adminEdit-'+other+'-province-options [role=option]').filter({hasText:'فارس'}).click();await page.locator('[data-save-profile="'+other+'"]').click();await page.waitForFunction(id=>document.getElementById('saveNote-'+id).textContent.includes('تمام اطلاعات حساب'),other);assert.equal(adminUpdates,1);assert.equal(profiles[1].username,'member_edited');assert.equal(profiles[1].email,'edited@example.com');assert.equal(profiles[1].specialty,'بیماری های داخلی');const otherBefore=JSON.stringify(states[other]);page.once('dialog',dialog=>dialog.accept());await page.locator('[data-account-approval="'+other+'"]').click();await page.waitForFunction(()=>document.getElementById('adminOverview').textContent.includes('دسترسی معلق'));
 await page.waitForTimeout(200);assert.equal(profiles[1].approved,false);assert.equal(JSON.stringify(states[other]),otherBefore);
 await page.locator('[data-approve-signup="'+pending+'"]').click();await page.waitForFunction(id=>document.querySelector('[data-account-approval="'+id+'"]').dataset.approved==='true',pending);assert.equal(profiles[2].approved,true);
 await page.locator('.notification-panel summary').filter({hasText:'اعلان ثبت‌نام در تلگرام'}).click();await page.locator('[data-notification-action="status"]').click();await page.waitForFunction(()=>document.getElementById('notificationStatus').textContent.includes('تلگرام متصل است'));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(250);await page.screenshot({path:'/tmp/intmed-dashboard-v2-mobile.png',fullPage:true});await page.setViewportSize({width:1365,height:900});await page.screenshot({path:'/tmp/intmed-dashboard-v2-desktop.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('Dashboard browser passed: pink likes, tags, recorded activity/time, personal/admin analytics, profile and username edits preserve UUID/highlights/state, suspension preserves data and notification controls.');
}finally{await browser.close()}
