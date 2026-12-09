import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

// Entirely synthetic private fixtures: no resident's lessons, answers or timetable.
const plannerWindow={};
vm.runInNewContext(await fs.readFile(new URL('../docs/js/intmed-classroom-plan.js',import.meta.url),'utf8'),{window:plannerWindow});
const units=Array.from({length:9},(_,i)=>({id:'unit-'+(i+1),sessionId:'unit-'+(i+1),title:'بخش آزمایشی '+(i+1),topicIds:['nephro-aki'],chapters:[i+1],objectives:['هدف ساختگی '+(i+1)],estimatedMinutes:180}));
const planning={startDate:'2026-11-29',examDate:'2026-12-15',dailyMinutes:210,targetFirstPassDays:10,timeZone:'Asia/Tehran',units};
const result=JSON.parse(JSON.stringify(plannerWindow.IntMedClassroomPlan.compute(planning)));
const course={...planning,id:'fixture-course',title:'دوره آزمایشی',startTime:'09:00',days:result.days,updatedAt:'2026-11-29T06:00:00Z',planRevision:0,i18n:{en:{title:'Synthetic study course',units:units.map((u,i)=>({id:u.id,title:'Study unit '+(i+1),objectives:['Synthetic objective '+(i+1)]}))}}};
const questions=Array.from({length:5},(_,i)=>({id:'q'+(i+1),stem:'سناریوی ساختگی '+(i+1),options:['الف','ب','ج','د'],correctIndex:i%4,explanation:'توضیح ساختگی '+(i+1),optionExplanations:['دلیل الف','دلیل ب','دلیل ج','دلیل د'],sourceIds:['source']}));
const session={id:'unit-1',courseId:course.id,title:'درس آزمایشی',revision:1,reviewStatus:'draft',alignmentNote:'این متن فقط برای آزمایش رابط کاربری است.',review:[{id:'review',heading:'مرور ساختگی',paragraphs:['متن ساختگی بدون اطلاعات شخصی.'],sourceIds:['source']}],algorithms:[{id:'algorithm',title:'مسیر ساختگی',steps:['قدم اول'],sourceIds:['source']}],flashcards:[{id:'card',front:'پرسش ساختگی',back:'پاسخ ساختگی',sourceIds:['source']}],updates:[{id:'update',title:'خبر ساختگی',text:'متن ساختگی.',sourceIds:['source']}],sources:[{id:'source',title:'منبع ساختگی',url:'https://example.test/synthetic-source',status:'reference'}],mcq:questions,i18n:{en:{title:'Synthetic lesson',alignmentNote:'Synthetic interface test only.',review:[{id:'review',heading:'Synthetic review',paragraphs:['Synthetic text with no personal information.'],sourceIds:['source']}],algorithms:[{id:'algorithm',title:'Synthetic algorithm',steps:['First synthetic step'],sourceIds:['source']}],flashcards:[{id:'card',front:'Synthetic prompt',back:'Synthetic answer',sourceIds:['source']}],updates:[{id:'update',title:'Synthetic update',text:'Synthetic update text.',sourceIds:['source']}],sources:[{id:'source',title:'Synthetic reference',status:'reference'}],mcq:questions.map((q,i)=>({...q,stem:'Synthetic scenario '+(i+1),options:['Alpha','Bravo','Charlie','Delta'],explanation:'Synthetic explanation '+(i+1),optionExplanations:['Reason Alpha','Reason Bravo','Reason Charlie','Reason Delta']}))}}};
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const courseKey='classroom:course:'+course.id,sessionKey='classroom:session:'+course.id+':'+session.id;
const states={[owner]:{itemState:{[courseKey]:course,[sessionKey]:session,'nephro-aki':{note:'یادداشت محفوظ'}},highlights:{},meta:{}},[other]:{itemState:{privateMarker:{text:'unrelated user'}},highlights:{},meta:{}}};
const originalSession=JSON.stringify(session),otherBefore=JSON.stringify(states[other]);
const playwright=createRequire(import.meta.url)('playwright'),engine=process.env.PLAYWRIGHT_BROWSER||'chromium',exe=process.env.PLAYWRIGHT_EXECUTABLE_PATH;
const browser=await playwright[engine].launch({headless:true,...(exe?{executablePath:exe}:{})});
const base=process.env.INTMED_BASE_URL||'http://127.0.0.1:8765';
const context=await browser.newContext({ignoreHTTPSErrors:process.env.INTMED_SELF_SIGNED_TEST==='1',viewport:{width:390,height:844},acceptDownloads:true});
await context.addInitScript(id=>localStorage.setItem('intmed_supabase_session',JSON.stringify({access_token:id,user:{id}})),owner);
const requests=[],unexpected=[],errors=[],studyOperations=new Set();let writes=0;
context.on('request',r=>requests.push(r.url()));
await context.route(/https:\/\/(?:[^/]+\.supabase\.co|api\.drgerami-md\.ir)\//,async route=>{
 const req=route.request(),url=new URL(req.url()),uid=(req.headers().authorization||'').replace('Bearer ','')||owner;
 if(url.pathname==='/rest/v1/profiles'){const profile={id:uid,username:'synthetic',full_name:'کاربر ساختگی',role:'user',approved:true};return route.fulfill({json:url.searchParams.has('id')?profile:[profile]});}
 if(url.pathname==='/rest/v1/rpc/merge_intmed_study_delta'){
  const body=req.postDataJSON(),operation=uid+':'+body.p_operation_id,duplicate=studyOperations.has(operation);
  if(!duplicate){for(const change of body.p_changes||[]){const bucket=states[uid][change.section]||(states[uid][change.section]={});if(change.section==='highlights'){const rows=bucket[change.key]||[],index=rows.findIndex(row=>row.id===change.id);if(index>=0)rows.splice(index,1);if(!change.deleted)rows.push(change.value);bucket[change.key]=rows;}else if(change.deleted)delete bucket[change.key];else bucket[change.key]=change.value;}if(body.p_login_log?.length)states[uid].loginLog=body.p_login_log;studyOperations.add(operation);writes++;}
  return route.fulfill({json:{applied:true,duplicate,updated_at:'2026-11-29T10:00:00Z'}});
 }
 if(url.pathname==='/rest/v1/study_state'){
  if(req.method()==='PATCH'){const body=req.postDataJSON();states[uid]=body.state;writes++;return route.fulfill({json:[{user_id:uid,...body}]});}
  return route.fulfill({json:[{user_id:uid,state:states[uid],updated_at:'2026-10-21T10:00:00Z'}]});
 }
 if(['/rest/v1/tickets','/rest/v1/intmed_conversations','/rest/v1/intmed_recovery_tickets'].includes(url.pathname))return route.fulfill({json:[]});
 if(url.pathname==='/functions/v1/intmed-content-review')return route.fulfill({json:{items:[],counts:{}}});
 if(url.pathname==='/functions/v1/intmed-study-event')return route.fulfill({json:{sent:true}});
 if(url.pathname==='/functions/v1/intmed-telegram-bot')return route.fulfill({json:{ok:true}});
 unexpected.push(url.pathname);return route.fulfill({status:500,json:{error:'Unexpected synthetic fixture request'}});
});
const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
await page.clock.setFixedTime(new Date('2026-11-29T07:00:00Z'));
const root=page.locator('#classroomRoot');
async function header(){if(await page.locator('#headerCollapseBtn').getAttribute('aria-expanded')==='false')await page.locator('#headerCollapseBtn').click();}
async function flush(){await page.waitForFunction(()=>/آنلاین|Online/.test(document.getElementById('connStatus').textContent));await page.waitForTimeout(850);}
async function noOverflow(label){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' horizontal overflow');}
function rgb(value){const n=(value.match(/[\d.]+/g)||[]).map(Number);return[n[0],n[1],n[2],n[3]??1];}
function over(fg,bg){return fg.slice(0,3).map((v,i)=>v*fg[3]+bg[i]*(1-fg[3]));}
function luminance(rgb){return rgb.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);}
function contrast(a,b){const x=luminance(a),y=luminance(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
async function readableControls(locator,description){
 const styles=await locator.evaluateAll(nodes=>nodes.map(button=>{const s=getComputedStyle(button),count=button.querySelector('.cnt'),c=count&&getComputedStyle(count);return{text:button.textContent,color:s.color,background:s.backgroundImage,plain:s.backgroundColor,count:count?.textContent&&c?{color:c.color,background:c.backgroundColor}:null};}));
 assert(styles.length>0);
 for(const s of styles){const paints=(s.background.match(/rgba?\([^)]+\)/g)||[s.plain]).map(rgb);assert(paints.every(bg=>contrast(rgb(s.color),bg)>=4.5),description+' text contrast '+JSON.stringify(s));if(s.count)assert(paints.every(bg=>contrast(rgb(s.count.color),over(rgb(s.count.background),bg))>=4.5),description+' badge contrast '+JSON.stringify(s));}
 return styles;
}
try{
 await page.goto(base);await flush();
 assert(!requests.some(url=>/\/(?:intmed-classroom\.css|js\/intmed-classroom(?:-plan|-calendar)?\.js)(?:\?|$)/.test(url)),'Learning assets fetched before opening the panel');
 await header();const icon=page.locator('#tabBtnClassroom');assert(await icon.locator('svg').count());assert.equal(await page.locator('.header-quick-actions #tabBtnClassroom').count(),0,'Learning must leave the upper quick controls');assert.equal(await page.locator('.tabbar > #tabBtnClassroom').count(),1);assert.deepEqual(await page.locator('.tabbar > button').evaluateAll(nodes=>nodes.map(n=>n.id)),['tabBtnClassroom','tabBtnEducation','tabBtnLibrary','tabBtnDashboard','tabBtnManagement'],'Learning first; dashboard immediately before management');
 for(const id of ['tabBtnEducation','tabBtnLibrary','tabBtnDashboard']){const symbol=page.locator('#'+id+' .tab-nav-icon');assert.equal(await symbol.count(),1,'Related compact navigation icon '+id);assert.equal(await symbol.getAttribute('aria-hidden'),'true');assert.equal(await symbol.evaluate(svg=>getComputedStyle(svg).width),'18px');}
 await page.evaluate(()=>document.getElementById('tabBtnManagement').hidden=false);
 for(const language of ['fa','en']){
  await page.evaluate(lang=>window.IntMedI18n.setLanguage(lang),language);
  for(const management of [false,true]){
   await page.evaluate(show=>document.getElementById('tabBtnManagement').hidden=!show,management);
   for(const width of [1440,900,390,320]){
    await page.setViewportSize({width,height:1000});await noOverflow('Classic navigation '+language+' '+width);
    assert((await page.locator('header.top').boundingBox()).height<340,'Expanded five-tab menu must stay compact');
    const layout=await page.locator('.tabbar').evaluate(nav=>{const r=nav.getBoundingClientRect(),s=getComputedStyle(nav);return{left:r.left+parseFloat(s.borderLeftWidth)+parseFloat(s.paddingLeft),right:r.right-parseFloat(s.borderRightWidth)-parseFloat(s.paddingRight),buttons:[...nav.querySelectorAll('button')].filter(b=>!b.hidden).map(b=>{const q=b.getBoundingClientRect(),c=getComputedStyle(b);return{x:q.left,right:q.right,y:q.top,w:q.width,h:q.height,radius:parseFloat(c.borderRadius),shadow:c.boxShadow};})};});
    const rows=[];for(const button of layout.buttons){let row=rows.find(row=>Math.abs(row[0].y-button.y)<1);if(!row){row=[];rows.push(row);}row.push(button);assert(button.h>=44&&button.radius<=16&&button.shadow!=='none','Classic button shape/height');}
    assert.equal(rows.length,width>600?1:management?3:2);
    for(const row of rows){assert(Math.abs(Math.min(...row.map(b=>b.x))-layout.left)<1&&Math.abs(Math.max(...row.map(b=>b.right))-layout.right)<1,'Every navigation row fills the box '+JSON.stringify({language,width,layout}));assert(row.every(b=>Math.abs(b.w-row[0].w)<1),'Equal-width buttons within each row');}
   }
  }
 }
 await page.evaluate(()=>window.IntMedI18n.setLanguage('fa'));
 await page.evaluate(()=>document.getElementById('tabBtnManagement').hidden=true);await page.setViewportSize({width:390,height:844});
 for(const id of ['headerClock','connStatus'])assert.match(await page.locator('#'+id).evaluate(e=>getComputedStyle(e).fontFamily),/Vazirmatn/,'Header clock/status font');
 await page.screenshot({path:'/tmp/intmed-learning-topbar-mobile.png'});
 let downloads=0;page.on('download',()=>downloads++);await icon.click();await root.locator('.cr-hero').waitFor();
 assert.equal(await root.locator('.cr-day').count(),16);assert.match(await root.textContent(),/دوره آزمایشی/);assert.equal(downloads,0);
 await root.locator('.cr-section-button').nth(2).click();assert.equal(await root.locator('.cr-question').count(),5);assert.equal(await root.locator('.cr-feedback').count(),0);
 await root.locator('.cr-question').nth(0).locator('input[value="0"]').check();await root.locator('.cr-question').nth(0).locator('button').click();
 await root.locator('.cr-question').nth(1).locator('input[value="2"]').check();
 assert.equal(await root.locator('.cr-question').nth(0).locator('input').first().isDisabled(),true);assert.equal(await root.locator('.cr-feedback').count(),1);
 await root.locator('[data-classroom-note]').fill('یادداشت پیش‌نویس محفوظ');
 await header();await page.locator('#languageToggleButton').click();await page.waitForFunction(()=>window.IntMedI18n?.language()==='en');
 assert.equal(await root.getAttribute('dir'),'ltr');assert.match(await root.locator('.cr-question-stem').first().textContent(),/Synthetic scenario 1/);
 assert.equal(await root.locator('.cr-question').nth(0).locator('input[value="0"]').isChecked(),true);assert.equal(await root.locator('.cr-question').nth(0).locator('input').first().isDisabled(),true);
 assert.equal(await root.locator('.cr-question').nth(1).locator('input[value="2"]').isChecked(),true,'Unsubmitted choice lost during language switch');
 assert.equal(await root.locator('[data-classroom-note]').inputValue(),'یادداشت پیش‌نویس محفوظ');
 assert(!/[\u0600-\u06ff]/.test(await root.locator('.cr-section-nav').textContent()),'Persian section controls in English mode');
 const audit=await page.evaluate(()=>window.IntMedI18n.audit());
 await root.locator('.cr-question').nth(1).locator('button').click();await flush();
 const answerEntries=Object.entries(states[owner].itemState).filter(([key])=>key.startsWith('classroom-answer:'));assert.equal(answerEntries.length,2);
 assert.equal(answerEntries.find(([,v])=>v.questionId==='q2')[1].selectedIndex,2);
 await root.locator('.cr-notes button').click();await flush();assert.equal(states[owner].itemState['classroom-note:'+course.id+':unit-1'].text,'یادداشت پیش‌نویس محفوظ');
 await root.locator('.cr-settings > summary').click();
 const exam=page.locator('#classroomExamDate'), calendar=page.locator('#classroomExamDateCalendar');
 const hour=page.locator('#classroomStartTimeHour'),minute=page.locator('#classroomStartTimeMinute');
 assert.equal(await exam.inputValue(),'1405/09/24','Older Gregorian date should render in the Persian calendar');
 await exam.press('Enter');
 assert.equal(await exam.getAttribute('aria-expanded'),'true');
 assert.equal(await calendar.locator('.selected').getAttribute('data-date'),'2026-12-15');
 await calendar.getByRole('combobox',{name:'Month'}).selectOption('10');
 assert.equal(await calendar.locator('.persian-calendar-day').first().getAttribute('data-date'),'2026-12-22');
 await calendar.getByRole('combobox',{name:'Year'}).selectOption('1406');
 assert.equal(await calendar.locator('.persian-calendar-day').first().getAttribute('data-date'),'2027-12-22');
 await calendar.getByRole('combobox',{name:'Year'}).selectOption('1405');
 await calendar.getByRole('button',{name:'Previous month'}).click();
 await calendar.locator('[data-date="2026-12-16"]').click();
 assert.equal(await exam.getAttribute('aria-expanded'),'false');
 assert.equal(await exam.evaluate(input=>document.activeElement===input),true);
 await page.locator('#classroomDailyMinutes').fill('180');
 await hour.selectOption('18');await minute.selectOption('30');
 for(const language of ['fa','en']){
  await page.evaluate(lang=>window.IntMedI18n.setLanguage(lang),language);
  assert.equal(await exam.inputValue(),language==='fa'?'۱۴۰۵/۰۹/۲۵':'1405/09/25','Language changes preserve unsaved date');
  assert.equal(await hour.inputValue(),'18','Language changes preserve unsaved hour');
  assert.equal(await minute.inputValue(),'30','Language changes preserve unsaved minute');
  assert.equal(await hour.locator('option:checked').textContent(),language==='fa'?'۱۸':'18');
  assert.match(await page.locator('#classroomExamDate-help').textContent(),language==='en'?/1405/:/۱۴۰۵/,'Full Jalali date includes its year');
  assert.match(await page.locator('#classroomDailyMinutes-help').textContent(),language==='en'?/3 h/:/۳ ساعت/);
  if(language==='en')assert(!/[\u0600-\u06ff]/.test(await root.locator('.cr-settings').innerText()),'Plan settings must be fully English');
  for(const width of [1440,900,390,320]){
   await page.setViewportSize({width,height:1000});
   const geometry=await page.locator('.cr-setting-control,.cr-settings-form button[type="submit"]').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,h:r.height,w:r.width,font:getComputedStyle(n).fontFamily}}));
   assert.equal(geometry.length,4);assert(geometry.every(r=>Math.abs(r.h-48)<1&&/Vazirmatn/.test(r.font)),'Consistent control height/font '+JSON.stringify({width,language,geometry}));
   if(width>=1100)assert(geometry.every(r=>Math.abs(r.y-geometry[0].y)<1),'Four controls aligned on desktop '+JSON.stringify(geometry));
   else if(width>=681){assert(Math.abs(geometry[0].y-geometry[1].y)<1);assert(Math.abs(geometry[2].y-geometry[3].y)<1);}
   else{assert(geometry.every(r=>Math.abs(r.x-geometry[0].x)<1&&Math.abs(r.w-geometry[0].w)<1),'Mobile boxes share both edges');}
   await exam.press('Enter');
   const bounds=await calendar.boundingBox();assert(bounds.x>=11&&bounds.x+bounds.width<=width-11,'Calendar fits viewport '+JSON.stringify(bounds));
   assert.equal(await calendar.locator('.persian-calendar-day[tabindex="0"]').count(),1);
   await page.keyboard.press(language==='fa'?'ArrowLeft':'ArrowRight');
   assert.equal(await calendar.locator('.persian-calendar-day:focus').getAttribute('data-date'),'2026-12-17');
   await page.keyboard.press('Escape');assert.equal(await exam.getAttribute('aria-expanded'),'false');
   await noOverflow('Plan settings '+language+' '+width);
   if(language==='fa'&&width===390&&process.env.INTMED_SETTINGS_SCREENSHOT){
    const previousTheme=await page.evaluate(()=>{const root=document.documentElement,theme=root.dataset.theme;root.dataset.theme='dark';document.activeElement.blur();return theme;});
    await root.locator('.cr-settings').screenshot({path:process.env.INTMED_SETTINGS_SCREENSHOT});
    await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;},previousTheme);
   }
  }
  await page.setViewportSize({width:1440,height:1000});await root.locator('.cr-settings').scrollIntoViewIfNeeded();await page.screenshot({path:'/tmp/intmed-plan-settings-'+language+'-desktop.png'});
 }
 await page.setViewportSize({width:390,height:844});
 await root.locator('.cr-settings-form button[type="submit"]').click();await page.waitForFunction(()=>document.getElementById('classroomStartTimeHour').value==='18'&&document.getElementById('classroomStartTimeMinute').value==='30');await flush();
 assert.equal(await root.locator('.cr-sync-retry:visible').count(),0,'Successful sync must not suggest retry');
 const saved=states[owner].itemState[courseKey];assert.equal(saved.examDate,'2026-12-16');assert.equal(saved.dailyMinutes,180);assert.equal(saved.startTime,'18:30');assert.equal(saved.planRevision,1);assert.equal(saved.days.length,17);assert.equal(saved.days.at(-1).date,'2026-12-15');
 assert.equal(JSON.stringify(states[owner].itemState[sessionKey]),originalSession,'Replanning/translation modified lesson source');assert.equal(states[owner].itemState['nephro-aki'].note,'یادداشت محفوظ');
 const google=new URL(await root.locator('.cr-calendar-link').getAttribute('href'));assert.equal(google.hostname,'calendar.google.com');assert.equal(google.searchParams.get('ctz'),'Asia/Tehran');assert.match(google.searchParams.get('dates'),/^20261129T150000Z\//);assert.equal(downloads,0);
 const downloadPromise=page.waitForEvent('download');await root.locator('.cr-calendar-actions button').click();const download=await downloadPromise;assert.match(download.suggestedFilename(),/^intmed-.*\.ics$/);const content=await fs.readFile(await download.path(),'utf8');assert.equal((content.match(/BEGIN:VEVENT/g)||[]).length,17);assert.match(content,/DTSTART:20261129T150000Z/);assert(!content.includes('یادداشت پیش‌نویس محفوظ'));assert(!content.includes('Synthetic scenario'));assert(!content.includes(owner));assert.equal(downloads,1);
 for(const width of [320,390]){await page.setViewportSize({width,height:844});await noOverflow('Learning '+width);}
 await header();await page.locator('#tabBtnDashboard').click();await page.locator('#classroomDashboardPlans').waitFor();assert.match(await page.locator('#classroomDashboardPlans').textContent(),/Synthetic study course/);
 await page.locator('#classroomDashboardPlans .secondary-action').first().click();await root.locator('.cr-hero').waitFor({state:'visible'});
 await header();await page.locator('#tabBtnDashboard').click();await page.locator('#classroomDashboardPlans [data-education-manage="'+course.id+'"]').click();assert.equal(await root.locator('.cr-settings').getAttribute('open'),'');
 await header();await page.locator('#accountQuickBtn').click();await page.locator('#learningProfession').waitFor({state:'visible'});assert.equal(await page.locator('#learningResidentYear option').count(),5);assert.equal(await page.locator('#learningProfession option[value="nurse"]').count(),1);
 await page.locator('#learningProfession').selectOption('other');assert.equal(await page.locator('#learningField').getAttribute('required'),'');assert.equal(await page.locator('#learningKnowledgeLevel').getAttribute('max'),'6');
 for(const width of [320,390]){await page.setViewportSize({width,height:844});await noOverflow('Profile '+width);}
 await header();await page.locator('#languageToggleButton').click();await page.waitForFunction(()=>window.IntMedI18n.language()==='fa');await header();await page.locator('#tabBtnClassroom').click();await root.locator('.cr-hero').waitFor({state:'visible'});assert.match(await root.textContent(),/دوره آزمایشی/);
 await header();await page.locator('#tabBtnEducation').click();const gi=page.locator('.topic-item').filter({has:page.locator('[data-lc="gi-cirrhosis-mcq"]')});await gi.evaluate(e=>e.closest('.topic-cat').classList.add('open'));if(!await gi.evaluate(e=>e.classList.contains('open')))await gi.locator('.topic-open-btn').click();await gi.scrollIntoViewIfNeeded();await page.screenshot({path:'/tmp/intmed-learning-gi-controls-mobile.png'});await noOverflow('Library compact topic controls');
 await gi.locator('.cnt').evaluateAll(nodes=>nodes.forEach((count,i)=>count.textContent=['2','13','168','24','6','22','82','45'][i%8]));
 for(const language of ['fa','en']){
  await page.evaluate(lang=>window.IntMedI18n.setLanguage(lang),language);
  if(language==='en')assert(!/[\u0600-\u06ff]/.test((await gi.locator('.learn-row').allInnerTexts()).join(' ')),'Every lesson action label is English');
  for(const theme of ['light','dark','night-shift']){
   await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   for(const width of [1440,1201,1200,900,390,320]){
    await page.setViewportSize({width,height:1000});await noOverflow('Raised lesson controls '+language+' '+theme+' '+width);

    for(const selector of ['.learn-row:not(.learn-row-highlights)','.learn-row-highlights']){
     assert.equal(await gi.locator(selector).evaluate(row=>getComputedStyle(row).direction),language==='en'?'ltr':'rtl','Lesson actions follow the selected language direction');
     const layout=await gi.locator(selector).evaluate(row=>{const rect=row.getBoundingClientRect();return{left:rect.left,right:rect.right,buttons:[...row.querySelectorAll('.learn-btn')].map(button=>{const r=button.getBoundingClientRect(),s=getComputedStyle(button),label=button.querySelector('.learn-btn-label'),l=getComputedStyle(label),count=button.querySelector('.cnt'),c=count.getBoundingClientRect(),lr=label.getBoundingClientRect(),icon=button.querySelector('.learning-symbol,.learn-btn-icon').getBoundingClientRect();return{countInline:getComputedStyle(count).position==='static'&&Math.abs(c.y+c.height/2-lr.y-lr.height/2)<1&&c.left>=r.left&&c.right<=r.right,iconCompact:icon.width<=20&&icon.height<=20,x:r.left,right:r.right,y:r.top,w:r.width,h:r.height,font:s.fontFamily,size:parseFloat(s.fontSize),shadow:s.boxShadow,labelComplete:l.whiteSpace==='nowrap'&&l.textOverflow!=='ellipsis'&&label.scrollWidth<=label.clientWidth+1};})};});
     assert(layout.buttons.length>=2);const rows=[];
     for(const button of layout.buttons){let row=rows.find(row=>Math.abs(row[0].y-button.y)<1);if(!row){row=[];rows.push(row);}row.push(button);assert(button.h>=44&&button.h<=48&&button.countInline&&button.iconCompact&&button.size>=11&&/Vazirmatn/.test(button.font)&&button.shadow!=='none'&&button.labelComplete,'Readable raised button '+JSON.stringify({language,theme,width,button}));}
     for(const row of rows){assert(Math.abs(Math.min(...row.map(b=>b.x))-layout.left)<1&&Math.abs(Math.max(...row.map(b=>b.right))-layout.right)<1,'Lesson actions fill every row '+JSON.stringify({language,width,layout}));assert(row.every(b=>Math.abs(b.w-row[0].w)<1&&Math.abs(b.h-row[0].h)<1),'Equal button sizes within each row');}
     assert.equal(rows.length,selector.includes(':not')?(width>1200?1:width>600?2:width<=360?6:3):(width>600?1:2));
    }
    // The topic-specific simulation title must remain complete at breakpoint edges.
    const simBounds=await gi.locator('.learn-row:not(.learn-row-highlights)').evaluate((row,language)=>{const button=row.querySelector('button').cloneNode(true);button.dataset.learnKind='ventSim';button.querySelector('.learn-btn-label').textContent=language==='en'?'Ventilator simulation':'شبیه‌سازی ونتیلاتور';button.querySelector('.cnt').textContent='168';row.insertBefore(button,row.children[4]);const r=button.getBoundingClientRect(),label=button.querySelector('.learn-btn-label'),l=label.getBoundingClientRect(),c=button.querySelector('.cnt').getBoundingClientRect();const result={fits:label.scrollWidth<=label.clientWidth+1,fullRow:Math.abs(r.width-row.getBoundingClientRect().width)<1,inline:Math.abs(l.y+l.height/2-c.y-c.height/2)<1};button.remove();return result;},language);
    assert(simBounds.fits&&simBounds.fullRow&&simBounds.inline,'Complete inline simulation action '+JSON.stringify({language,theme,width,simBounds}));
    if(width===1440){
     await page.mouse.move(0,0);await header();await readableControls(page.locator('header.top .tab-btn:visible'),theme+' navigation');assert.match(await page.locator('header.top .tab-btn:not(.active):visible').first().evaluate(button=>getComputedStyle(button).backgroundImage),/rgb\(48, 105, 131\)/,'Header retains its original blue button palette in every theme');
     const normal=await readableControls(gi.locator('.learn-btn'),theme+' lesson');
     if(theme==='light')assert((normal[0].background.match(/rgba?\([^)]+\)/g)||[]).map(rgb).every(color=>luminance(color)>.7),'Day buttons must have genuinely pale faces');
     const action=gi.locator('[data-learn-kind="lesson"]');await action.hover();await readableControls(action,theme+' hover');await page.mouse.move(0,0);
     await action.evaluate(button=>button.classList.add('active'));await readableControls(action,theme+' selected');await action.evaluate(button=>button.classList.remove('active'));
    }
    if(process.env.INTMED_LESSON_SCREENSHOT_DIR&&[1440,390].includes(width)){await fs.mkdir(process.env.INTMED_LESSON_SCREENSHOT_DIR,{recursive:true});await page.locator('header.top').screenshot({path:process.env.INTMED_LESSON_SCREENSHOT_DIR+'/header-'+theme+'-'+language+'-'+width+'.png'});await page.locator('header.top').evaluate(header=>header.style.visibility='hidden');await gi.locator('.topic-detail').screenshot({path:process.env.INTMED_LESSON_SCREENSHOT_DIR+'/lesson-'+theme+'-'+language+'-'+width+'.png'});await page.locator('header.top').evaluate(header=>header.style.visibility='');}
   }
  }
 }
 await header();await page.evaluate(()=>document.documentElement.dataset.theme='light');
 const dayFace=await gi.locator('.learn-btn').first().evaluate(button=>getComputedStyle(button).backgroundImage);
 for(const mode of ['dark','night-shift','light']){await page.locator('#themeToggleBtn').click();assert.equal(await page.locator('html').getAttribute('data-theme'),mode);assert.equal(await page.evaluate(()=>localStorage.getItem('bp_theme')),mode);const face=await gi.locator('.learn-btn').first().evaluate(button=>getComputedStyle(button).backgroundImage);assert.equal(face===dayFace,mode==='light','Actual theme toggle updates lesson button palette');}
 // A seventh topic-specific action must fill its final row too.
 const actionRow=gi.locator('.learn-row:not(.learn-row-highlights)');await actionRow.evaluate(row=>row.append(row.querySelector('button').cloneNode(true)));
 const last=await actionRow.locator('button').last().boundingBox(),rowBounds=await actionRow.boundingBox();assert(Math.abs(last.width-rowBounds.width)<1,'A partial final row grows to full width');
 await actionRow.locator('button').last().evaluate(button=>button.remove());
 const lessonAction=gi.locator('[data-learn-kind="lesson"]');await lessonAction.focus();await page.keyboard.press('Enter');await gi.locator('.learn-panel.open').waitFor();assert(await lessonAction.evaluate(button=>button.classList.contains('active')));await page.keyboard.press('Enter');assert.equal(await gi.locator('.learn-panel.open').count(),0);
 // The catalogue can combine ready lessons from separate subjects without copying
 // a source session, resetting either original plan or touching frozen answers.
 const giUnit={id:'gi-u1',sessionId:'gi-session',title:'آسیت',topicIds:['gi-ascites'],chapters:[],objectives:['ارزیابی آسیت'],estimatedMinutes:90};
 const giPlan=JSON.parse(JSON.stringify(plannerWindow.IntMedClassroomPlan.compute({...planning,units:[giUnit]})));
 const giCourse={...course,id:'fixture-gi',kind:'curriculum',title:'آموزش گوارش',units:[giUnit],days:[{id:giUnit.id,title:giUnit.title,kind:'learn',sessionId:giUnit.sessionId,sessionIds:[giUnit.sessionId],unitIds:[giUnit.id],topicIds:giUnit.topicIds,objectives:giUnit.objectives,minutes:giUnit.estimatedMinutes,date:null}],i18n:{en:{title:'Gastroenterology learning',units:[{id:giUnit.id,title:'Ascites',objectives:['Assess ascites']}]}}};
 delete giCourse.examDate;delete giCourse.startDate;delete giCourse.startTime;delete giCourse.dailyMinutes;
 const giSession={...session,id:'gi-session',courseId:giCourse.id,title:'آسیت',i18n:{en:{...session.i18n.en,title:'Ascites'}}};
 const giSecondUnit={...giUnit,id:'gi-u2',sessionId:'gi-session-two',title:'آسیت مقاوم'};
 giCourse.units.push(giSecondUnit);giCourse.i18n.en.units.push({id:giSecondUnit.id,title:'Refractory ascites',objectives:['Manage refractory ascites']});
 giCourse.days.push({id:giSecondUnit.id,title:giSecondUnit.title,kind:'learn',sessionId:giSecondUnit.sessionId,sessionIds:[giSecondUnit.sessionId],unitIds:[giSecondUnit.id],topicIds:giSecondUnit.topicIds,objectives:giSecondUnit.objectives,minutes:giSecondUnit.estimatedMinutes,date:null});
 states[owner].itemState['classroom:session:'+giCourse.id+':'+giSecondUnit.sessionId]={...giSession,id:giSecondUnit.sessionId,title:giSecondUnit.title,i18n:{en:{...giSession.i18n.en,title:'Refractory ascites'}}};
 states[owner].itemState['classroom:course:'+giCourse.id]=giCourse;
 states[owner].itemState['classroom:session:'+giCourse.id+':'+giSession.id]=giSession;
 const sourceBeforePlanning=JSON.stringify(states[owner].itemState);
 await page.reload();await flush();await header();await page.locator('#tabBtnClassroom').click();await root.locator('.cr-hero').waitFor();await page.evaluate(()=>window.IntMedI18n.setLanguage('fa'));
 await root.locator('.cr-catalogue > summary').click();
 assert.equal(await root.locator('[data-teaching-topic^="general-"],[data-teaching-topic^="poison-"]').count(),0,'Deferred General and toxicology are absent');
 assert.equal(await root.locator('[data-teaching-topic="nephro-ckd"]').isDisabled(),true,'A planned topic without a real lesson is not ready');
 await root.locator('[data-teaching-topic="nephro-aki"]').check();
 const giSubject=root.locator('.cr-catalogue-subject[data-teaching-subject="gi"]');
 await giSubject.locator(':scope > summary').click();await root.locator('[data-teaching-topic="gi-ascites"]').check();
 assert.match(await root.locator('.cr-catalogue-selection').textContent(),/۲/);
 for(const language of ['en','fa']){
  await page.evaluate(lang=>window.IntMedI18n.setLanguage(lang),language);
  assert.equal(await root.locator('[data-teaching-topic="nephro-aki"]').isChecked(),true);
  assert.equal(await root.locator('[data-teaching-topic="gi-ascites"]').isChecked(),true);
  if(language==='en')assert(!/[\u0600-\u06ff]/.test(await root.locator('.cr-catalogue').innerText()),'Catalogue and planner UI are fully English');
  const topicGroup=root.locator('[data-teaching-subject="gi"]');if(!await topicGroup.evaluate(node=>node.open))await topicGroup.locator(':scope > summary').click();
  const lessonChoice=topicGroup.locator('.cr-catalogue-lessons');await lessonChoice.locator('summary').click();
  assert.equal(await lessonChoice.locator('.cr-catalogue-lesson-entry').count(),2,'Every distinct lesson for a shared topic is available');
  assert.match(await lessonChoice.textContent(),language==='en'?/Refractory ascites/:/آسیت مقاوم/);
  for(const width of [1440,390,320]){await page.setViewportSize({width,height:1000});await noOverflow('Learning catalogue '+language+' '+width);}
 }
 await root.locator('[data-teaching-subject="gi"] .cr-catalogue-lessons').getByRole('button',{name:'آسیت مقاوم',exact:true}).click();assert.equal(await root.locator('.cr-day-heading h3').textContent(),'آسیت مقاوم','The additional lesson opens instead of silently reusing the first');
 const customForm=root.locator('.cr-catalogue-planner');await customForm.locator('input[type="text"]').fill('برنامه ترکیبی من');await customForm.locator('input[type="date"]').fill('2026-12-15');await customForm.locator('button[type="submit"]').click();
 await page.waitForFunction(()=>document.querySelector('.cr-hero h2')?.textContent==='برنامه ترکیبی من');await flush();
 const newPlans=Object.entries(states[owner].itemState).filter(([key])=>key.startsWith('classroom:course:study-'));
 assert.equal(newPlans.length,1);const newPlan=newPlans[0][1];assert.equal(newPlan.i18n.en.title,'My selected learning plan','A user-edited Persian title keeps the existing English fallback');assert.equal(newPlan.units.length,3);assert.equal(Object.keys(newPlan.sessionRefs).length,3);assert(Object.values(newPlan.sessionRefs).some(ref=>ref.sessionId==='gi-session-two'),'Selecting one shared topic schedules its second lesson as well');
 const expectedAfter=JSON.parse(sourceBeforePlanning);expectedAfter[newPlans[0][0]]=newPlan;assert.equal(JSON.stringify(states[owner].itemState),JSON.stringify(expectedAfter),'Creating a mixed plan only adds its own course metadata');
 await root.locator('.cr-section-button').nth(2).click();assert.equal(await root.locator('.cr-question').count(),5,'Referenced source lesson remains fully usable');
 await page.evaluate(()=>window.IntMedI18n.setLanguage('en'));assert.match(await root.locator('.cr-question-stem').first().textContent(),/Synthetic scenario/);
 assert.equal(JSON.stringify(states[owner].itemState[sessionKey]),originalSession,'Cross-subject planning preserves source lesson bytes');
 await root.locator('.cr-subject-select select').selectOption('gi');await root.locator('.cr-curriculum-hero').waitFor();
 assert.equal(await root.locator('.cr-settings,.cr-calendar-actions').count(),0,'An unscheduled curriculum cannot display exam settings or create calendar actions');
 assert(!/exam|days until|scheduled days|Tehran start/i.test(await root.locator('.cr-curriculum-hero').textContent()),'A template does not invent an exam or schedule');
 assert.match(await root.locator('.cr-day-heading h3').textContent(),/Ascites/);
 await root.getByRole('button',{name:'Images',exact:true}).click();assert.equal(await root.locator('.cr-related-workshop').count(),1,'Teaching images can be reviewed through the existing Workshop');
 await root.locator('.cr-related-workshop button').click();await page.locator('[data-topic-id="gi-ascites"] .learn-panel.open').waitFor();

 // Duplicate stored nephrology records become one subject; source records and
 // locked attempts remain addressable through their original IDs/deep links.
 const renalLibrary={...course,id:'education-nephro-20261208',kind:'curriculum',title:'آموزش جامع نفرولوژی؛ از تصمیم بالینی تا تمرین',units:units.slice(0,2),days:[],sessionRefs:{'unit-1':{courseId:course.id,sessionId:session.id},'unit-2':{courseId:'fixture-renal-extra',sessionId:'renal-extra'}},i18n:{en:{title:'Comprehensive nephrology learning',units:course.i18n.en.units.slice(0,2)}}};
 renalLibrary.days=renalLibrary.units.map(unit=>({id:unit.id,title:unit.title,unitIds:[unit.id],kind:'learn',sessionId:unit.sessionId,sessionIds:[unit.sessionId],topicIds:unit.topicIds,objectives:unit.objectives,date:null}));
 states[owner].itemState['classroom:course:'+renalLibrary.id]=renalLibrary;
 states[owner].itemState['classroom:session:fixture-renal-extra:renal-extra']={...session,id:'renal-extra',courseId:'fixture-renal-extra',title:'درس دوم نفرولوژی',i18n:{en:{...session.i18n.en,title:'Second nephrology lesson'}}};
 const personalRenal={...course,id:'nephro-20261129',title:'آموزش نفرولوژی: دور اول ۱۰روزه',sessionRefs:{'unit-1':{courseId:course.id,sessionId:session.id}}};states[owner].itemState['classroom:course:'+personalRenal.id]=personalRenal;
 const plainSubjects=[['nephro','نفرولوژی','Nephrology'],['gi','گوارش و کبد','Gastroenterology and hepatology'],['endo','غدد و متابولیسم','Endocrinology and metabolism'],['pulm','ریه','Pulmonology']];
 for(const [category,titleFA,titleEN] of plainSubjects.filter(s=>['endo','pulm'].includes(s[0]))){const topic=category==='endo'?'endo-diabetes-tx':'pulm-asthma',id='education-'+category+'-20261208',unit={id:category+'-u1',sessionId:category+'-s1',title:titleFA,topicIds:[topic],objectives:[],chapters:[],estimatedMinutes:90};states[owner].itemState['classroom:course:'+id]={id,kind:'curriculum',title:'آموزش مفهومی '+titleFA,units:[unit],days:[{id:unit.id,title:titleFA,unitIds:[unit.id],kind:'learn',sessionId:unit.sessionId,sessionIds:[unit.sessionId],topicIds:unit.topicIds,objectives:[],date:null}],i18n:{en:{title:'Conceptual '+titleEN,units:[{id:unit.id,title:titleEN,objectives:[]}]}}};states[owner].itemState['classroom:session:'+id+':'+unit.sessionId]={...session,id:unit.sessionId,courseId:id,title:titleFA,i18n:{en:{...session.i18n.en,title:titleEN}}};}
 // Use a built-in ID for the previously tested GI library too.
 const builtInGI={...giCourse,id:'education-gi-20261208',days:giCourse.days.map((day,index)=>index?{...day,date:'2099-12-31'}:day),sessionRefs:{[giUnit.sessionId]:{courseId:giCourse.id,sessionId:giUnit.sessionId},[giSecondUnit.sessionId]:{courseId:giCourse.id,sessionId:giSecondUnit.sessionId}}};states[owner].itemState['classroom:course:'+builtInGI.id]=builtInGI;
 // Both GI source records remain available to the readiness resolver; the subject
 // chooser still gets a single GI option, just like the two nephrology records.
 await page.reload();await flush();await header();await page.locator('#tabBtnClassroom').click();await root.locator('.cr-curriculum-hero').waitFor();await page.evaluate(()=>window.IntMedI18n.setLanguage('fa'));
 assert.equal(await root.locator('.cr-subject-select option[value="nephro"]').count(),1,'One nephrology subject combines the stored exam plan and curriculum');
 assert.equal(await root.locator('.cr-curriculum-hero h2').textContent(),'نفرولوژی');assert.equal(await root.locator('.cr-day').count(),2,'The subject library includes the additional lesson');
 const protectedRenal=JSON.stringify(states[owner].itemState['classroom:course:nephro-20261129']);
 await root.locator('[data-study-view="plans"]').click();await root.locator('.cr-hero').waitFor();assert.equal(await root.locator('.cr-hero h2').textContent(),'نفرولوژی');assert.equal(await root.locator('.cr-day').count(),16,'Original scheduled learning and review days stay available');
 await page.evaluate(()=>window.IntMedClassroom.open({courseId:'nephro-20261129',dayId:'day-01'}));assert.equal(await root.locator('.cr-hero').count(),1,'An existing plan deep link opens that plan');
 await root.locator('[data-study-view="lessons"]').click();assert.equal(await root.locator('.cr-curriculum-hero h2').textContent(),'نفرولوژی');
 assert.equal(JSON.stringify(states[owner].itemState['classroom:course:nephro-20261129']),protectedRenal,'Browsing the merged subject never rewrites the saved exam timetable');
 const beforeLessonBrowsing=JSON.stringify(states[owner].itemState);
 await page.setViewportSize({width:390,height:844});
 for(const [category,lastTitle] of [['nephro','بخش آزمایشی 2'],['gi','آسیت مقاوم']]){
  await root.locator('.cr-subject-select select').selectOption(category);
  const lessonList=root.locator('.cr-curriculum-roadmap .cr-days');
  assert.equal(await lessonList.locator('.cr-day').count(),2,'Every ready lesson appears at once');
  assert(await lessonList.evaluate(list=>getComputedStyle(list).display==='grid'&&list.scrollWidth<=list.clientWidth),'The mobile curriculum does not hide lessons behind a horizontal rail');
  await lessonList.locator('.cr-day').last().click();
  assert.equal(await root.locator('.cr-day-heading h3').textContent(),lastTitle,'The last lesson opens without waiting for any stored date');
  assert(await root.locator('.cr-day-heading h3').evaluate(title=>document.activeElement===title),'Lesson selection moves keyboard focus to the selected lesson');
  await root.getByRole('button',{name:'بازگشت به فهرست درس‌ها',exact:true}).click();
  assert(await lessonList.locator('.cr-day.is-current').evaluate(button=>document.activeElement===button),'Returning from a lesson restores focus to its card');
 }
 assert.equal(JSON.stringify(states[owner].itemState),beforeLessonBrowsing,'Opening curriculum lessons does not write progress, notes or schedule data');
 for(const language of ['fa','en']){
  await page.evaluate(lang=>window.IntMedI18n.setLanguage(lang),language);
  for(const [category,titleFA,titleEN] of plainSubjects){await root.locator('.cr-subject-select select').selectOption(category);assert.equal(await root.locator('.cr-subject-select option[value="'+category+'"]').count(),1);assert.equal(await root.locator('.cr-subject-select option:checked').textContent(),language==='fa'?titleFA:titleEN);assert.equal(await root.locator('.cr-subject-plan').isEnabled(),true,'Every ready subject has its own planning entry');assert.equal(await root.locator('.cr-curriculum-hero h2').textContent(),language==='fa'?titleFA:titleEN);if(language==='en')assert(!/[\u0600-\u06ff]/.test(await root.locator('.cr-subject-navigation').innerText()),'Subject navigation is completely English');for(const width of [1440,390,320]){await page.setViewportSize({width,height:1000});await noOverflow('Subject navigation '+category+' '+language+' '+width);}}
 }
 await page.evaluate(()=>window.IntMedClassroom.open({courseId:'education-endo-20261208',planning:true}));assert.equal(await root.locator('.cr-catalogue').getAttribute('open'),'','A dashboard planning deep link opens the planner');assert((await root.locator('[data-teaching-topic]:checked').evaluateAll(nodes=>nodes.map(n=>n.dataset.teachingTopic))).every(id=>id.startsWith('endo-')),'A dashboard planning deep link preselects only the requested subject');
 await page.evaluate(()=>window.IntMedI18n.setLanguage('fa'));await flush();const beforeScopedPlans=JSON.stringify(states[owner].itemState),priorScopedKeys=new Set(Object.keys(states[owner].itemState));
 for(const [category,titleFA] of plainSubjects){
  await root.locator('.cr-subject-select select').selectOption(category);await root.locator('.cr-subject-plan').click();
  const selectedTopicIds=await root.locator('[data-teaching-topic]:checked').evaluateAll(nodes=>nodes.map(n=>n.dataset.teachingTopic));assert(selectedTopicIds.length>0);assert(selectedTopicIds.every(id=>id.startsWith(category+'-')||category==='nephro'&&id==='rhabdo-myopathy'),'Subject planning only preselects its own scope');
  const scoped=root.locator('.cr-catalogue-planner');await scoped.locator('input[type="date"]').fill('2026-12-20');await scoped.locator('input[type="number"]').fill('120');await scoped.locator('input[type="time"]').fill('18:15');await scoped.locator('button[type="submit"]').click();await root.locator('.cr-hero').waitFor();await flush();
  assert.equal(await root.locator('.cr-hero h2').textContent(),titleFA);
 }
 const addedScoped=Object.entries(states[owner].itemState).filter(([key])=>!priorScopedKeys.has(key));assert.equal(addedScoped.length,4,'Four subjects each create an independent plan');
 for(const [key,value]of addedScoped){assert(key.startsWith('classroom:course:study-'));assert.equal(value.startTime,'18:15');assert.equal(value.dailyMinutes,120);assert.equal(value.examDate,'2026-12-20');assert.equal(value.i18n.en.title,plainSubjects.find(subject=>subject[1]===value.title)?.[2],'An unchanged Persian subject default keeps its canonical English subject name');assert(Object.keys(value.sessionRefs).length>0);assert(!JSON.stringify(value).includes('Synthetic text with no personal information'),'Only metadata and references are stored');}
 const afterScoped=JSON.parse(beforeScopedPlans);for(const [key,value]of addedScoped)afterScoped[key]=value;assert.equal(JSON.stringify(states[owner].itemState),JSON.stringify(afterScoped),'Scoped scheduling preserves every prior lesson, timetable, frozen answer and note');

 assert.equal(JSON.stringify(states[other]),otherBefore,'Unrelated account changed');assert(writes>=4);assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);assert.deepEqual(audit,[],'Untranslated visible UI: '+JSON.stringify(audit));
 console.log('Learning browser passed: lazy assets, lower navigation, aligned bilingual plan fields/fonts, five bilingual questions and preserved choices, saved notes, replan/calendar export, dashboard links, profile controls, 320/390px layout and private source preservation.');
}catch(error){console.error('Synthetic browser failure:',{url:page.url(),status:await page.locator('#connStatus').textContent(),unexpected,errors,apiRequests:requests.filter(url=>/supabase|api\.drgerami/.test(url)).slice(-8)});throw error;}finally{await browser.close();}
