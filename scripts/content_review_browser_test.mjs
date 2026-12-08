import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import vm from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
let playwright;try{playwright=createRequire(import.meta.url)('playwright');}catch{playwright=createRequire('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/package.json')('playwright');}
const {chromium}=playwright;
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const reviewMarkup=fs.readFileSync(path.join(root,'docs/index.html'),'utf8');
assert.doesNotMatch(reviewMarkup,/contentReviewSourceClass|contentReviewRightsNote|اجازهٔ استفاده از فایل/,'no hidden or visible rights declaration remains');
// Exercise the real service handler: editing must preserve provenance, reject
// malformed answer keys and reject a concurrent update instead of overwriting it.
let handler,concurrent=false,patches=[],workerResult={processed:1},jobDispatches=[],jobsActive=false,serviceAdmin=true,serviceAuth=true,figureRows=[],figureCalls=[],signedCalls=[],reviewCalls=[],releasedURLs=[];
const draftId='11111111-1111-4111-8111-111111111111',adminId='22222222-2222-4222-8222-222222222222';
const stored={id:draftId,status:'approved',review_revision:7,intmed_content_ingest:{id:adminId,status:'accepted'},draft_json:{sourceEvidence:['page 4'],generation:{phase:'generated'},mcqDrafts:[{stem:'old',options:['a','b','c','d'],correctIndex:0,explanation:'old',sourcePages:[4],sourceRefs:[{sourceId:'original',page:4}]}]}};
const serviceFetch=async(url,options={})=>{
  if(url.endsWith('/auth/v1/user'))return serviceAuth?Response.json({id:adminId}):Response.json({},{status:401});
  if(url.includes('/rest/v1/profiles?'))return Response.json([{role:serviceAdmin?'admin':'user',approved:true,rejected:false}]);
  if(url==='https://drgerami-md.ir/intmed/content/taxonomy.json')return Response.json({categories:[{id:'id',label:'عفونی',topics:[{id:'id-cns',label:'عفونت عصبی'}]}]});
  if(url.endsWith('/rest/v1/rpc/apply_intmed_content_review')){const value=JSON.parse(options.body);reviewCalls.push(value);return Response.json({...stored,status:value.new_status,source_summary:value.new_summary});}
  if(url.includes('/rest/v1/intmed_content_figures?'))return Response.json(figureRows);
  if(url.endsWith('/rest/v1/rpc/intmed_materialize_figure')){figureCalls.push(JSON.parse(options.body));return concurrent?Response.json({message:'stale review revision'},{status:409}):Response.json({draftId:adminId,ingestId:adminId,reused:false});}
  if(url.includes('/storage/v1/object/sign/')){signedCalls.push({url,body:JSON.parse(options.body)});return Response.json({signedURL:'/object/sign/intmed-content-inbox/preview?token=test'});}
  if(url.includes('/rest/v1/intmed_content_drafts?')){
    if(options.method==='PATCH'){patches.push({url,value:JSON.parse(options.body)});return Response.json(concurrent?[]:[{...stored,...JSON.parse(options.body)}]);}
    return Response.json([stored]);
  }
  if(url.includes('/rest/v1/intmed_content_ingest?')){releasedURLs.push(url);return Response.json([{id:adminId,status:'pending_review'}]);}
  if(url.includes('/rest/v1/intmed_content_jobs?'))return Response.json(jobsActive?[{id:adminId,status:'running'}]:[]);
  if(url.endsWith('/functions/v1/intmed-content-jobs')){jobDispatches.push(JSON.parse(options.body));return Response.json({jobId:adminId,status:'queued'},{status:202});}
  if(url.endsWith('/functions/v1/intmed-content-worker'))return Response.json(workerResult);
  throw Error('Unexpected service URL '+url);
};
const context=vm.createContext({Deno:{serve:fn=>handler=fn,env:{get:key=>({SUPABASE_URL:'https://project.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'secret',SUPABASE_ANON_KEY:'anon'})[key]}},fetch:serviceFetch,Response,Request,TextEncoder,URL,crypto,console});
vm.runInContext(stripTypeScriptTypes(fs.readFileSync(path.join(root,'backend/supabase/functions/intmed-content-review/index.ts'),'utf8')),context);
const edit={action:'save_artifacts',draftId,revision:7,artifacts:{mcqDrafts:[{index:0,value:{stem:'edited',options:['a','b','c','d'],correctIndex:2,explanation:'new',sourceRefs:[{sourceId:'forged'}]}}]}};
const request=body=>handler(new Request('https://project.supabase.co/functions/v1/intmed-content-review',{method:'POST',headers:{authorization:'Bearer admin','content-type':'application/json'},body:JSON.stringify(body)}));
let response=await request(edit);assert.equal(response.status,200);
let saved=(await response.json()).draft;assert.equal(saved.status,'draft_ready');assert.equal(saved.review_revision,8);assert.deepEqual(saved.draft_json.mcqDrafts[0].sourceRefs,[{sourceId:'original',page:4}]);assert.deepEqual(saved.draft_json.sourceEvidence,['page 4']);assert.deepEqual(saved.draft_json.generation,{phase:'generated'});assert.equal(saved.draft_json.mcqDrafts[0].correctIndex,2);assert.match(patches[0].url,/review_revision=eq.7/);assert.match(patches[0].url,/status=in/);
assert.equal((await request({...edit,revision:6})).status,409);
assert.equal((await request({...edit,artifacts:{mcqDrafts:[{index:0,value:{...edit.artifacts.mcqDrafts[0].value,correctIndex:9}}]}})).status,400);
assert.equal((await request({...edit,artifacts:{mcqDrafts:[{index:0,value:{...edit.artifacts.mcqDrafts[0].value,options:['same','same','c','d']}}]}})).status,400);
concurrent=true;assert.equal((await request(edit)).status,409);
concurrent=false;
jobsActive=true;
assert.equal((await request(edit)).status,409,'active processing must block edits from another browser tab');
assert.equal((await request({action:'publish',draftId,revision:7})).status,409,'active processing must block publication of old artifacts');
jobsActive=false;
stored.draft_json.lessonDrafts=[{heading:'old lesson',paragraphs:['old text'],keyPoints:[],sourcePages:[4]}];
stored.draft_json.flashcardDrafts=[{front:'old',back:'answer'}];
const unchangedLesson=await request({...edit,artifacts:{...edit.artifacts,lessonDrafts:[{index:0,value:{heading:'old lesson',paragraphs:['old text'],keyPoints:[]}}]}});
assert.equal(unchangedLesson.status,200);const unchangedDraft=(await unchangedLesson.json()).draft;assert.equal(unchangedDraft.draft_json.mcqDrafts[0].stem,'edited');assert.equal(unchangedDraft.draft_json.flashcardDrafts.length,1);
const revised=await request({...edit,artifacts:{lessonDrafts:[{index:0,value:{heading:'new lesson',paragraphs:['new text'],keyPoints:[]}}]}});
assert.equal(revised.status,200);const revisedDraft=(await revised.json()).draft;assert.deepEqual(revisedDraft.draft_json.mcqDrafts,[]);assert.deepEqual(revisedDraft.draft_json.flashcardDrafts,[]);assert.deepEqual(revisedDraft.draft_json.lessonDrafts[0].sourcePages,[4]);
assert.equal((await request({action:'reanalyze',draftId,revision:7})).status,400);
assert.equal((await request({action:'reanalyze',draftId,revision:7,confirmReanalysis:true})).status,202);
stored.intmed_content_ingest.status='rejected';
assert.equal((await request({action:'reanalyze',draftId,revision:7,confirmReanalysis:true})).status,202);
assert.match(releasedURLs.at(-1),/status=in\.\(accepted,pending_review,error,rejected\)/,'explicit admin reanalysis permits reopened rejected sources');
stored.intmed_content_ingest.status='accepted';
workerResult={processed:0,reason:'empty_or_busy'};
assert.equal((await request({action:'reanalyze',draftId,revision:7,confirmReanalysis:true})).status,202);
assert.equal(patches.at(-1).value.status,'error');assert.equal(patches.at(-1).value.error_code,'reanalysis_dispatch_failed');assert.match(patches.at(-1).url,/review_revision=eq.8/);
response=await request({action:'generate',draftId,revision:7,outputs:['mcq'],sourceMode:'question_bank'});
assert.equal(response.status,202);assert.equal((await response.json()).jobId,adminId);
assert.equal(jobDispatches.at(-1).kind,'generate');assert.equal(jobDispatches.at(-1).revision,7);
assert.equal(jobDispatches.at(-1).sourceMode,'question_bank','the selected source interpretation must reach the durable generation job');
stored.intmed_content_ingest.kind='pdf';stored.intmed_content_ingest.mime_type='application/pdf';
response=await request({action:'reanalyze',draftId,revision:7,confirmReanalysis:true});
assert.equal(response.status,202);assert.equal(jobDispatches.at(-1).kind,'extract');
stored.intmed_content_ingest.kind='text';
const beforeFindings=structuredClone(stored);
stored.draft_json.reviewFindings=[{severity:'blocking',status:'open',scope:'دوز دارو',finding:'توضیح نیازمند اصلاح',evidenceUrl:'https://example.test/reference'}];
response=await request({action:'approve',draftId,revision:7});assert.equal(response.status,409);assert.equal((await response.json()).code,'unresolved_scientific_findings');
assert.equal((await request({action:'publish',draftId,revision:7})).status,409);
const resolution={action:'resolve_finding',draftId,revision:7,findingIndex:0,resolution:'زمان‌بندی دارو با مرجع تطبیق و توضیح اصلاح شد.'};
assert.equal((await request({...resolution,resolution:'ok'})).status,400);
assert.equal((await request({...resolution,findingIndex:10})).status,400);
assert.equal((await request({...resolution,revision:6})).status,409);
serviceAdmin=false;assert.equal((await request(resolution)).status,403);serviceAdmin=true;
serviceAuth=false;assert.equal((await request(resolution)).status,401);serviceAuth=true;
jobsActive=true;assert.equal((await request(resolution)).status,409);jobsActive=false;
concurrent=true;assert.equal((await request(resolution)).status,409);concurrent=false;
response=await request(resolution);assert.equal(response.status,200);const resolved=(await response.json()).draft;
assert.equal(resolved.status,'draft_ready');assert.equal(resolved.review_revision,8);assert.equal(resolved.reviewed_at,null);
assert.equal(resolved.draft_json.reviewFindings[0].status,'resolved');assert.equal(resolved.draft_json.reviewFindings[0].resolution.reviewedBy,adminId);
assert.equal(resolved.draft_json.reviewFindings[0].resolution.note,resolution.resolution);
assert.equal(resolved.draft_json.scientificReviewHistory[0].findingIndex,0);assert.deepEqual(resolved.draft_json.sourceEvidence,stored.draft_json.sourceEvidence);
assert.equal(resolved.draft_json.generation.phase,stored.draft_json.generation.phase,'resolving one finding must not approve all clinical content');
stored.draft_json.reviewFindings=resolved.draft_json.reviewFindings;
assert.equal((await request({action:'approve',draftId,revision:7})).status,400,'resolved findings pass the scientific gate and still require final approval fields');
stored.draft_json.reviewFindings[0].status='open';
const editedWithFinding=await request(edit);assert.equal((await editedWithFinding.json()).draft.draft_json.reviewFindings[0].status,'open','editing alone must not resolve a scientific finding');
Object.assign(stored,beforeFindings);
stored.ingest_id=adminId;stored.intmed_content_ingest.kind='pdf';stored.intmed_content_ingest.mime_type='application/pdf';
const figureId='33333333-3333-4333-8333-333333333333';
figureRows=[{id:figureId,ingest_id:adminId,page:4,xref:22,width:640,height:480,sha256:'a'.repeat(64),storage_path:'figures/'+adminId+'/'+ 'a'.repeat(64)+'.png',mime_type:'image/png',byte_size:1000,job_id:'private'}];
response=await request({action:'detail',draftId});assert.equal(response.status,200);const figureDetail=await response.json();
assert.equal(figureDetail.figures.length,1);assert.equal(figureDetail.figures[0].page,4);assert.match(figureDetail.figures[0].previewUrl,/token=test/);assert.equal(figureDetail.figures[0].storage_path,undefined);assert.equal(figureDetail.figures[0].job_id,undefined);assert.equal(signedCalls.at(-1).body.expiresIn,900);
const materialize={action:'materialize_figure',draftId,figureId,revision:7};
const extractFigures={action:'extract_figures',draftId,revision:7};
const beforeFigureBackfill=structuredClone(stored);
response=await request(extractFigures);assert.equal(response.status,202);
assert.deepEqual(jobDispatches.at(-1),{action:'dispatch',kind:'extract',figuresOnly:true,draftId,ingestId:adminId,revision:7});assert.deepEqual(stored,beforeFigureBackfill,'figure-only backfill does not modify parent draft or teacher approval');
assert.equal((await request({...extractFigures,revision:6})).status,409);
assert.equal((await request({...extractFigures,revision:null})).status,409);
jobsActive=true;assert.equal((await request(extractFigures)).status,409);jobsActive=false;
stored.status='published';assert.equal((await request(extractFigures)).status,202,'published PDF backfill needs no reopen or renewed scientific approval');
stored.status='publishing';assert.equal((await request(extractFigures)).status,409);
stored.status='rejected';assert.equal((await request(extractFigures)).status,409);stored.status=beforeFigureBackfill.status;
serviceAdmin=false;assert.equal((await request(extractFigures)).status,403);serviceAdmin=true;
serviceAuth=false;assert.equal((await request(extractFigures)).status,401);serviceAuth=true;
serviceAdmin=false;assert.equal((await request(materialize)).status,403);serviceAdmin=true;
serviceAuth=false;assert.equal((await request(materialize)).status,401);serviceAuth=true;
assert.equal((await request({...materialize,revision:6})).status,409);
jobsActive=true;assert.equal((await request(materialize)).status,409);jobsActive=false;
assert.equal((await request({...materialize,figureId:'44444444-4444-4444-8444-444444444444'})).status,404);
concurrent=true;assert.equal((await request(materialize)).status,409);concurrent=false;
const parentBefore=structuredClone(stored);response=await request(materialize);assert.equal(response.status,200);assert.equal((await response.json()).draftId,adminId);assert.deepEqual(stored,parentBefore);
assert.deepEqual(figureCalls.at(-1),{p_figure_id:figureId,p_reviewer_id:adminId,p_expected_revision:7});
figureRows.push({...figureRows[0],id:adminId,storage_path:'other-private-object'});
assert.equal((await (await request({action:'detail',draftId})).json()).figures.length,1,'unexpected private paths are neither returned nor signed');
stored.draft_json.figureOrigin={figureId,ingestId:adminId,page:4,sha256:'a'.repeat(64)};stored.intmed_content_ingest.mime_type='image/png';stored.intmed_content_ingest.kind='photo';
assert.equal((await request(extractFigures)).status,400,'figure-only extraction rejects image children');
const figureReview={action:'approve',draftId,revision:7,title:'شرح فارسی تصویر',topicId:'id-cns',sourceSummary:'شرح فارسی علمی و نکات اصلی این تصویر برای بازبینی و استفاده آموزشی در مبحث انتخاب‌شده ثبت شده است.',targetKind:'image',rightsNote:'مجوز دقیق به همراه منبع',confirmMedicalReview:true};
assert.equal((await request(figureReview)).status,200,'rights declaration is not an extra review step');
assert.equal(reviewCalls.at(-1).new_source_class,null,'unknown source rights must not become authored');
assert.equal((await request({...figureReview,sourceClass:'authored',confirmMedicalReview:false})).status,400,'figure still needs scientific approval');
response=await request({...figureReview,sourceClass:'open-license'});assert.equal(response.status,200);assert.match(reviewCalls.at(-1).new_summary,/page 4/);assert.match(reviewCalls.at(-1).new_summary,new RegExp('a'.repeat(64)));assert.deepEqual(stored.draft_json.figureOrigin,{figureId,ingestId:adminId,page:4,sha256:'a'.repeat(64)});
stored.target_source_class='open-license';stored.target_rights_note='Existing source and license metadata';
await request(figureReview);assert.equal(reviewCalls.at(-1).new_source_class,'open-license');assert.equal(reviewCalls.at(-1).new_rights_note,'Existing source and license metadata');
stored.target_source_class='harrison-private';stored.target_rights_note='Previously recorded private source';
assert.equal((await request({...figureReview,action:'publish',confirmPublish:true,sourceClass:'authored'})).status,400,'hidden form cannot erase stored private provenance');
delete stored.target_source_class;delete stored.target_rights_note;
assert.equal((await request({...figureReview,targetKind:'lesson',sourceClass:'authored'})).status,400);
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH||'/usr/bin/chromium'});
const page=await browser.newPage();
await page.setContent(reviewMarkup.slice(reviewMarkup.indexOf('<dialog id="contentReviewDialog"'),reviewMarkup.indexOf('</dialog>',reviewMarkup.indexOf('<dialog id="contentReviewDialog"'))+9));
assert.equal(await page.locator('#contentReviewNewTopicFields,#contentReviewNewTopicToggle,#contentReviewNewTopicLabel,#contentReviewNewTopicCategory').count(),0,'destination selection must not expose a second new-topic form');
await page.setContent(`<!doctype html><html lang="fa" dir="rtl"><body>
<button id="tabBtnManagement">مدیریت</button><span id="managementBadge" hidden></span>
<details id="contentReviewPanel" open><span id="contentReviewBadge" hidden></span><select id="contentReviewFilter"><option value="open">open</option></select><button id="contentReviewRefresh">refresh</button><p id="contentReviewStatus"></p><div id="contentReviewList"></div></details>
${reviewMarkup.slice(reviewMarkup.indexOf('<dialog id="contentReviewDialog"'),reviewMarkup.indexOf('</dialog>',reviewMarkup.indexOf('<dialog id="contentReviewDialog"'))+9)}
</body></html>`);
await page.evaluate(()=>{
  window.__calls=[];
  window.INTMED_CONFIG={supabaseUrl:'https://example.supabase.co',supabaseAnonKey:'public-test-key'};
  let job=null,pendingOutputs=[];let draft={id:'11111111-1111-4111-8111-111111111111',ingest_id:'22222222-2222-4222-8222-222222222222',status:'draft_ready',topic_id:'id-cns-meningoencephalitis',topic_confidence:.9,title:'انسفالیت',source_summary:'خلاصه',review_revision:0,updated_at:'2026-10-27T10:00:00Z',model:'gemma',draft_json:{lessonOutline:['تعریف و رویکرد تشخیصی انسفالیت ویروسی'],lessonDrafts:[{heading:'رویکرد',paragraphs:['متن کامل درسنامه'],keyPoints:['MRI و CSF']}],documentExtraction:{pageCount:2,pages:[{page:1,heading:'تعریف',text:'تب و تغییر سطح هوشیاری',unreadable:false},{page:2,heading:'تشخیص',text:'MRI و CSF',unreadable:false}],warnings:[]},sourceEvidence:[{claim:'تب و تغییر سطح هوشیاری از تظاهرات مهم هستند'},{claim:'MRI و بررسی CSF در ارزیابی تشخیصی نقش دارند'}],medicalWarnings:['نیازمند بازبینی'],insufficientEvidence:[],mcqDrafts:[],kfDrafts:[],imageCandidates:[]},intmed_content_ingest:{kind:'photo',mime_type:'image/png',content_text:'متن منبع'}};
  draft.reviewer_note='توضیح خطای شناخته‌شده <img src=x onerror=alert(1)>';
  draft.draft_json.reviewFindings=[{severity:'blocking',status:'open',scope:'زمان‌بندی دارو',finding:'زمان‌بندی باید با مرجع تطبیق داده شود.',evidenceUrl:'https://example.test/reference'},{severity:'info',status:'open',scope:'یادداشت',finding:'اطلاعات تکمیلی',evidenceUrl:'javascript:alert(1)'}];
  window.fetch=async (url,options)=>{if(String(url).includes('taxonomy.json'))return {ok:true,json:async()=>({categories:[{id:'id',label:'عفونی',topics:[{id:'id-cns-meningoencephalitis',label:'مننژیت و انسفالیت'}]}]})};const payload=JSON.parse(options.body);window.__calls.push(payload);if(payload.action==='list')return {ok:true,status:200,text:async()=>JSON.stringify({items:[draft],counts:{[draft.status]:1}})};if(payload.action==='detail'){if(job&&job.status==='queued'&&window.__finishJob){job={...job,status:'completed',progress:{completedOutputs:pendingOutputs}};draft={...draft,review_revision:draft.review_revision+1,draft_json:{...draft.draft_json,mcqDrafts:[{stem:'نمونه',options:['الف','ب','ج','د'],correctIndex:0,explanation:'شرح'}],generation:{phase:'generated',generated:pendingOutputs}}};}return {ok:true,status:200,text:async()=>JSON.stringify({draft,sourceUrl:null,job})};}if(payload.action==='save_artifacts'){if(window.__rejectEdit)return {ok:false,status:409,text:async()=>JSON.stringify({message:'نسخهٔ محتوا تغییر کرده'})};const json={...draft.draft_json};Object.keys(payload.artifacts).forEach(kind=>{json[kind]=payload.artifacts[kind].map(change=>({...draft.draft_json[kind][change.index],...change.value}));});draft={...draft,status:'draft_ready',draft_json:json,review_revision:draft.review_revision+1};return {ok:true,status:200,text:async()=>JSON.stringify({message:'اصلاحات ذخیره شد',draft})};}if(payload.action==='resolve_finding'){if(window.__rejectResolution)return {ok:false,status:409,text:async()=>JSON.stringify({message:'نسخهٔ محتوا تغییر کرده'})};draft={...draft,status:'draft_ready',review_revision:draft.review_revision+1,draft_json:{...draft.draft_json,reviewFindings:draft.draft_json.reviewFindings.map((item,index)=>index===payload.findingIndex?{...item,status:'resolved',resolution:{note:payload.resolution}}:item)}};return {ok:true,status:200,text:async()=>JSON.stringify({message:'نتیجهٔ بررسی ثبت شد',draft})};}if(payload.action==='generate'){pendingOutputs=payload.outputs;job={id:'job-1',kind:'generate',status:'queued',progress:{completedOutputs:['source_questions']}};return {ok:true,status:202,text:async()=>JSON.stringify({jobId:job.id,status:job.status,progress:job.progress,draft})};}draft={...draft,status:payload.action==='approve'?'approved':payload.action==='publish'?'publish_requested':'draft_ready',review_revision:draft.review_revision+1,target_topic_is_new:payload.createTopic,target_topic_label:payload.newTopicLabel,target_category_id:payload.newTopicCategoryId,target_content_kind:payload.targetKind,target_source_class:payload.sourceClass,target_rights_note:payload.rightsNote,source_summary:payload.sourceSummary};return {ok:true,status:200,text:async()=>JSON.stringify({message:'ok',draft})};};
  window.IntMedBackend={session:()=>({access_token:'test-token'}),refreshSession:async()=>({access_token:'test-token'})};
});
await page.addStyleTag({path:path.join(root,'docs/content-review.css')});
await page.addScriptTag({path:path.join(root,'docs/js/intmed-content-review.js')});
await page.click('#contentReviewRefresh');
await page.waitForSelector('[data-review-id]');
assert.match(await page.textContent('#contentReviewList'),/انسفالیت/);
await page.evaluate(()=>{
  const previous=window.fetch;
  window.__legacyDestination=true;
  window.fetch=async(url,options)=>{
    const response=await previous(url,options);
    if(options&&options.body&&JSON.parse(options.body).action==='detail'&&window.__legacyDestination){
      const value=JSON.parse(await response.text());
      value.draft={...value.draft,target_topic_is_new:true,target_topic_label:'مقصد قدیمی',target_category_id:'id'};
      return {ok:true,status:200,text:async()=>JSON.stringify(value)};
    }
    return response;
  };
});
await page.click('[data-review-id]');
await page.waitForSelector('#contentReviewDialog[open]');
assert.equal(await page.inputValue('#contentReviewTopic'),'','legacy new-topic destinations must not silently select an existing topic');
assert.equal(await page.locator('#contentReviewTopicSearch').isEnabled(),true);
assert.match(await page.textContent('#contentReviewTopicHint'),/مبحث موجود/);
await page.click('[data-review-action="save"]');
assert.match(await page.textContent('#contentReviewActionStatus'),/مباحث موجود/);
assert.equal((await page.evaluate(()=>window.__calls)).some(call=>call.action==='save'),false);
await page.evaluate(()=>{window.__legacyDestination=false;document.getElementById('contentReviewDialog').close();});
await page.click('[data-review-id]');
await page.waitForSelector('#contentReviewDialog[open]');
await page.waitForFunction(()=>document.getElementById('contentReviewTopic').value==='id-cns-meningoencephalitis');
assert.equal(await page.inputValue('#contentReviewTopic'),'id-cns-meningoencephalitis');
assert.equal(await page.inputValue('#contentReviewCategory'),'id');
assert.equal(await page.inputValue('#contentReviewTopicSelect'),'id-cns-meningoencephalitis');
assert.ok((await page.inputValue('#contentReviewSummary')).length>=60);
assert.match(await page.textContent('#contentReviewDraftBody'),/2 از 2 صفحه/);
assert.match(await page.textContent('#contentReviewDraftBody'),/متن کامل درسنامه/);
// A readable preview must not require looking through input fields. Switching
// modes must retain unsaved paragraphs and must not mutate extracted source text.
assert.equal(await page.locator('[data-artifact-kind="lessonDrafts"] .review-artifact-preview').isVisible(),true);
assert.equal(await page.locator('[data-artifact-kind="lessonDrafts"] fieldset').isVisible(),false);
await page.click('[data-artifact-kind="lessonDrafts"] .review-artifact-mode');
assert.equal(await page.locator('[data-artifact-kind="lessonDrafts"] fieldset').isVisible(),true);
assert.match(await page.textContent('.review-findings'),/زمان‌بندی باید با مرجع/);
assert.match(await page.textContent('.review-findings'),/توضیح خطای شناخته‌شده/);
assert.equal(await page.locator('.review-findings img').count(),0,'reviewer notes must remain escaped text');
assert.equal(await page.locator('.review-findings a').count(),1,'unsafe evidence URLs must not become links');
await page.click('#contentReviewPublish');
assert.match(await page.textContent('#contentReviewActionStatus'),/موارد بازبینی علمی/);
assert.equal((await page.evaluate(()=>window.__calls)).filter(call=>call.action==='approve').length,0);
await page.fill('[data-finding-index="0"] .review-finding-note','زمان‌بندی با مرجع تطبیق داده شد و پاسخ اصلاح شد.');
await page.evaluate(()=>{window.__rejectResolution=true;});
await page.click('[data-finding-index="0"] .review-finding-resolve');
await page.waitForFunction(()=>document.getElementById('contentReviewFindingsStatus').textContent.includes('تغییر کرده'));
assert.match(await page.inputValue('[data-finding-index="0"] .review-finding-note'),/پاسخ اصلاح شد/);
await page.evaluate(()=>{window.__rejectResolution=false;});
await page.click('[data-finding-index="0"] .review-finding-resolve');
await page.waitForSelector('[data-finding-index="0"].is-resolved',{state:'attached'});
assert.match(await page.textContent('[data-finding-index="0"]'),/پاسخ اصلاح شد/);
await page.click('[data-artifact-kind="lessonDrafts"] .review-artifact-mode');
await page.fill('[data-artifact-field="paragraphs"]','متن اصلاح‌شدهٔ درسنامه\n\nپاراگراف دوم');
await page.click('[data-artifact-kind="lessonDrafts"] .review-artifact-mode');
assert.match(await page.textContent('[data-artifact-kind="lessonDrafts"] .review-artifact-preview'),/پاراگراف دوم/);
await page.click('[data-artifact-kind="lessonDrafts"] .review-artifact-mode');
assert.equal(await page.inputValue('[data-artifact-field="paragraphs"]'),'متن اصلاح‌شدهٔ درسنامه\n\nپاراگراف دوم');
page.once('dialog',dialog=>dialog.dismiss());
await page.locator('#contentReviewDialog form[method="dialog"] button').click();
assert.equal(await page.locator('#contentReviewDialog').evaluate(node=>node.open),true,'canceling discard must keep the review open');
assert.equal(await page.inputValue('[data-artifact-field="paragraphs"]'),'متن اصلاح‌شدهٔ درسنامه\n\nپاراگراف دوم');
page.once('dialog',dialog=>dialog.dismiss());
await page.keyboard.press('Escape');
assert.equal(await page.locator('#contentReviewDialog').evaluate(node=>node.open),true,'Escape must preserve unsaved edits when discard is canceled');
assert.equal(await page.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),true,'navigation must warn while review edits are unsaved');
assert.deepEqual(await page.locator('[name="contentReviewOutput"]:checked').evaluateAll(nodes=>nodes.map(node=>node.value)),['lesson','flashcards','mcq']);
await page.uncheck('[name="contentReviewOutput"][value="lesson"]');
await page.uncheck('[name="contentReviewOutput"][value="flashcards"]');
await page.click('#contentReviewGenerate');
assert.match(await page.textContent('#contentReviewActionStatus'),/ابتدا اصلاحات/);
assert.equal((await page.evaluate(()=>window.__calls)).filter(call=>call.action==='generate').length,0);
await page.evaluate(()=>{window.__rejectEdit=true;});
await page.click('#contentReviewSaveArtifacts');
await page.waitForFunction(()=>document.getElementById('contentReviewArtifactStatus').textContent.includes('تغییر کرده'));
assert.equal(await page.inputValue('[data-artifact-field="paragraphs"]'),'متن اصلاح‌شدهٔ درسنامه\n\nپاراگراف دوم');
await page.evaluate(()=>{window.__rejectEdit=false;});
await page.click('#contentReviewSaveArtifacts');
await page.waitForFunction(()=>document.getElementById('contentReviewActionStatus').textContent.includes('اصلاحات ذخیره شد'));
assert.equal(await page.inputValue('[data-artifact-field="paragraphs"]'),'متن اصلاح‌شدهٔ درسنامه\n\nپاراگراف دوم');
assert.deepEqual(await page.locator('[name="contentReviewOutput"]:checked').evaluateAll(nodes=>nodes.map(node=>node.value)),['mcq'],'Saving edits preserves the explicitly selected output');
await page.selectOption('#contentReviewSourceMode','question_bank');
await page.click('#contentReviewGenerate');
await page.waitForFunction(()=>window.__calls.some(call=>call.action==='generate'));
assert.equal((await page.evaluate(()=>window.__calls)).find(call=>call.action==='generate').sourceMode,'question_bank');
await page.waitForFunction(()=>document.getElementById('contentReviewGenerationStatus').textContent.includes('می‌توانید صفحه را ببندید'));
assert.match(await page.textContent('#contentReviewGenerationStatus'),/تطبیق سؤال و پاسخنامه/);
assert.doesNotMatch(await page.textContent('#contentReviewGenerationStatus'),/source_questions/);
assert.equal(await page.locator('#contentReviewPublish').isDisabled(),true);
await page.evaluate(()=>document.getElementById('contentReviewDialog').close());
await page.click('[data-review-id]');
await page.waitForSelector('#contentReviewDialog[open]');
await page.waitForFunction(()=>document.getElementById('contentReviewGenerationStatus').textContent.includes('در صف پردازش'));
assert.equal(await page.inputValue('#contentReviewSourceMode'),'auto','opening another review session must not reuse a prior source-mode override');
await page.evaluate(()=>{window.__finishJob=true;});
await page.waitForSelector('[data-artifact-kind="mcqDrafts"]',{timeout:12000});
assert.match(await page.textContent('#contentReviewDraftBody'),/نمونه/);
await page.click('[data-artifact-kind="mcqDrafts"] .review-artifact-delete');
await page.click('#contentReviewSaveArtifacts');
await page.waitForFunction(()=>window.__calls.filter(call=>call.action==='save_artifacts').length===3);
assert.equal((await page.evaluate(()=>window.__calls)).filter(call=>call.action==='save_artifacts').at(-1).artifacts.mcqDrafts.length,0);
await page.fill('#contentReviewTopicSearch','انسفالیت‌های نوپدید');
await page.check('#contentReviewConfirm');
await page.click('#contentReviewPublish');
assert.match(await page.textContent('#contentReviewActionStatus'),/مبحث.*موجود/);
assert.equal((await page.evaluate(()=>window.__calls)).some(call=>call.action==='approve'),false,'unmatched destinations must not create a topic or approve');
await page.fill('#contentReviewTopicSearch','مننژیت');
await page.selectOption('#contentReviewTargetKind','pbs');
await page.check('#contentReviewConfirm');
assert.equal(await page.locator('#contentReviewPublish').isVisible(),true);
assert.match(await page.textContent('#contentReviewPublish'),/تأیید و انتشار/);
page.once('dialog',dialog=>dialog.accept());
await page.click('#contentReviewPublish');
await page.waitForFunction(()=>window.__calls.some(call=>call.action==='approve'));
await page.waitForFunction(()=>window.__calls.some(call=>call.action==='publish'));
const approve=(await page.evaluate(()=>window.__calls)).find(call=>call.action==='approve');
assert.equal(approve.confirmMedicalReview,true);
assert.equal(approve.createTopic,false);
assert.equal(approve.topicId,'id-cns-meningoencephalitis');
assert.equal(approve.newTopicCategoryId,undefined);
assert.equal(approve.newTopicLabel,undefined);
assert.equal(approve.targetKind,'pbs');
assert.equal(approve.sourceClass,undefined,'removed form must not invent authorship');
assert.equal(approve.rightsNote,undefined);
const publish=(await page.evaluate(()=>window.__calls)).find(call=>call.action==='publish');
assert.equal(publish.confirmPublish,true);
assert.equal(publish.targetKind,'pbs');
// Exercise selection through the real browser UI with a PDF parent and a separate
// child response. No parent save/approval is allowed as a side effect of selection.
await page.evaluate(()=>{
  const previous=window.fetch;
  window.__figureSelections=[];
  window.fetch=async(url,options)=>{
    if(String(url).includes('taxonomy.json'))return previous(url,options);
    const payload=JSON.parse(options.body);
    if(payload.action==='extract_figures'){window.__calls.push(payload);if(window.__figureDispatchError)return {ok:false,status:409,text:async()=>JSON.stringify({message:'منبع هم‌زمان تغییر کرده است.'})};window.__figureJob={id:'figures-job',kind:'extract',status:'queued',progress:{figuresOnly:true}};return {ok:true,status:202,text:async()=>JSON.stringify({jobId:'figures-job',status:'queued'})};}
    if(payload.action==='materialize_figure'){window.__calls.push(payload);window.__figureSelections.push(payload);return {ok:true,status:200,text:async()=>JSON.stringify({draftId:'33333333-3333-4333-8333-333333333333'})};}
    if(payload.action==='detail'){
      const child=payload.draftId==='33333333-3333-4333-8333-333333333333';
      const response=await previous(url,options),value=JSON.parse(await response.text());
      value.draft={...value.draft,id:payload.draftId,status:'draft_ready',target_source_class:null,target_rights_note:null,target_content_kind:child?'image':'lesson',target_topic_is_new:false,topic_id:'id-cns-meningoencephalitis',title:child?'شرح اولیه تصویر':'PDF مادر',source_summary:'این یک خلاصه فارسی علمی برای بررسی نکات تصویر و انتخاب مبحث و محل انتشار مناسب توسط مدیر است.',draft_json:{...value.draft.draft_json,reviewFindings:[],...(child?{figureOrigin:{figureId:'44444444-4444-4444-8444-444444444444',ingestId:'22222222-2222-4222-8222-222222222222',page:4,sha256:'a'.repeat(64)}}:{})},intmed_content_ingest:{kind:child?'photo':'pdf',mime_type:child?'image/png':'application/pdf'}};
      value.job=!child&&window.__figureJob?{...window.__figureJob,status:window.__backfillFinished?'completed':'queued'}:null;
      value.figures=child||(window.__backfillMode&&!window.__backfillFinished)?[]:[{id:'44444444-4444-4444-8444-444444444444',page:4,width:640,height:480,caption:'کپشن <img src=x onerror=alert(1)>',previewUrl:'https://example.test/private?token=preview'}];
      if(!child&&window.__backfillMode)value.draft.status='published';
      return {ok:true,status:200,text:async()=>JSON.stringify(value)};
    }
    return previous(url,options);
  };
  document.getElementById('contentReviewDialog').close();
});
await page.click('#contentReviewRefresh');await page.click('[data-review-id]');
await page.locator('.review-original-figures summary').click();
assert.match(await page.textContent('.review-original-figures'),/صفحهٔ 4/);
assert.match(await page.textContent('.review-original-figures'),/640 × 480/);
assert.equal(await page.locator('.review-original-figures img').count(),1,'caption markup must remain escaped');
await page.fill('#contentReviewSummary','اصلاح ذخیره‌نشده');await page.click('[data-prepare-figure]');
assert.equal(await page.evaluate(()=>window.__figureSelections.length),0);assert.match(await page.textContent('#contentReviewActionStatus'),/ابتدا اصلاحات/);
await page.evaluate(()=>document.getElementById('contentReviewDialog').close());await page.click('[data-review-id]');await page.locator('.review-original-figures summary').click();
const beforeSelectionCalls=await page.evaluate(()=>window.__calls.length);
await page.click('[data-prepare-figure]');await page.waitForFunction(()=>document.getElementById('contentReviewTitle').value==='شرح اولیه تصویر');
assert.equal(await page.inputValue('#contentReviewTargetKind'),'image','never infer PBS');
assert.equal(await page.locator('#contentReviewFigureRights,#contentReviewFigureSourceClass,#contentReviewFigureRightsNote').count(),0,'rights section is removed');
assert.equal(await page.isChecked('#contentReviewConfirm'),false);
const selectionCalls=(await page.evaluate(()=>window.__calls)).slice(beforeSelectionCalls);
assert.equal(selectionCalls.filter(call=>['save','save_artifacts','approve','publish'].includes(call.action)).length,0,'selection must not save or approve the parent');
await page.fill('#contentReviewTitle','شرح فارسی ویرایش‌شده');
const publicationCount=await page.evaluate(()=>window.__calls.filter(call=>['approve','publish'].includes(call.action)).length);
await page.click('#contentReviewPublish');assert.match(await page.textContent('#contentReviewActionStatus'),/تأیید نهایی/);
assert.equal(await page.evaluate(()=>window.__calls.filter(call=>['approve','publish'].includes(call.action)).length),publicationCount);
const beforeChildPublications=await page.evaluate(()=>window.__calls.filter(call=>call.action==='publish').length);
page.once('dialog',dialog=>dialog.accept());
await page.check('#contentReviewConfirm');await page.click('#contentReviewPublish');
await page.waitForFunction(count=>window.__calls.filter(call=>call.action==='publish').length>count,beforeChildPublications);
const childApproval=(await page.evaluate(()=>window.__calls)).filter(call=>call.action==='approve').at(-1);
assert.equal(childApproval.title,'شرح فارسی ویرایش‌شده');assert.equal(childApproval.sourceClass,undefined);assert.equal(childApproval.rightsNote,undefined);
assert.equal(await page.locator('#contentReviewExtractFigures').count(),0,'only PDF sources offer figure extraction');
await page.evaluate(()=>{window.__backfillMode=true;document.getElementById('contentReviewDialog').close();});
await page.click('[data-review-id]');await page.waitForSelector('#contentReviewExtractFigures');
assert.equal(await page.locator('.review-original-figures').count(),0,'old PDFs may have no stored originals');
await page.fill('#contentReviewSummary','ویرایش ذخیره‌نشده');await page.click('#contentReviewExtractFigures');
assert.equal(await page.evaluate(()=>window.__calls.filter(call=>call.action==='extract_figures').length),0,'backfill must preserve unsaved edits');
await page.evaluate(()=>document.getElementById('contentReviewDialog').close());await page.click('[data-review-id]');
const originalTitle=await page.inputValue('#contentReviewTitle'),originalSummary=await page.inputValue('#contentReviewSummary');
await page.evaluate(()=>{window.__figureDispatchError=true;});await page.click('#contentReviewExtractFigures');
await page.waitForFunction(()=>document.getElementById('contentReviewActionStatus').textContent.includes('هم‌زمان'));
assert.equal(await page.isDisabled('#contentReviewTitle'),false);assert.equal(await page.inputValue('#contentReviewTitle'),originalTitle);
await page.evaluate(()=>{window.__figureDispatchError=false;});
const beforeBackfillCalls=await page.evaluate(()=>window.__calls.length);
await page.click('#contentReviewExtractFigures');
assert.equal(await page.isDisabled('#contentReviewTitle'),true);assert.equal(await page.isDisabled('#contentReviewSummary'),true);assert.equal(await page.isDisabled('#contentReviewTopicSelect'),true);
assert.match(await page.textContent('#contentReviewGenerationStatus'),/استخراج تصاویر بدون بازسازی متن/);
await page.evaluate(()=>{window.__backfillFinished=true;});
await page.waitForSelector('.review-original-figures',{timeout:12000});
assert.equal(await page.isDisabled('#contentReviewTitle'),false);assert.equal(await page.isDisabled('#contentReviewSummary'),false);
assert.equal(await page.inputValue('#contentReviewTitle'),originalTitle);assert.equal(await page.inputValue('#contentReviewSummary'),originalSummary);
assert.match(await page.textContent('#contentReviewActionStatus'),/استخراج تصاویر کامل شد/);
const backfillCalls=(await page.evaluate(()=>window.__calls)).slice(beforeBackfillCalls);
assert.equal(backfillCalls.filter(call=>call.action==='extract_figures').length,1);
assert.equal(backfillCalls.filter(call=>['reanalyze','save','save_artifacts','approve','publish','reopen'].includes(call.action)).length,0,'published PDF backfill does not change approval, text, or source publication');
await page.evaluate(()=>{window.__backfillFinished=false;});await page.click('#contentReviewExtractFigures');
await page.evaluate(()=>{document.getElementById('contentReviewTitle').value='ویرایش هم‌زمان محفوظ';window.__backfillFinished=true;});
await page.waitForFunction(()=>document.getElementById('contentReviewActionStatus').textContent.includes('ویرایش‌های شما محفوظ‌اند'),{timeout:12000});
assert.equal(await page.inputValue('#contentReviewTitle'),'ویرایش هم‌زمان محفوظ','completion never replaces unsaved form values');
await page.evaluate(()=>{
  const previous=window.fetch;
  window.fetch=async(url,options)=>{
    const response=await previous(url,options);
    if(!String(url).includes('taxonomy.json')&&JSON.parse(options.body).action==='detail'){
      const value=JSON.parse(await response.text());value.job=null;value.figures=[];
      value.draft.intmed_content_ingest={kind:'text',mime_type:'text/plain',content_text:'متن اصلی پیام'};
      value.draft.draft_json.documentExtraction={pageCount:1,pages:[{page:1,text:'متن اصلی پیام'}],quality:{countBasis:'plain_text',actualPageCountVerified:false}};
      return {ok:true,status:200,text:async()=>JSON.stringify(value)};
    }
    return response;
  };
  document.getElementById('contentReviewDialog').close();
});
await page.click('[data-review-id]');await page.waitForSelector('.content-review-extraction');
assert.equal(await page.textContent('.content-review-extraction'),'متن اصلی پیام بدون بازنویسی ذخیره شده است؛ شمارش صفحات PDF مطرح نیست.');
assert.doesNotMatch(await page.textContent('#contentReviewDraftBody'),/پوشش گزارش‌شده توسط مدل|استخراج صفحه‌به‌صفحه/);
// Source questions remain separate, read-only evidence. An absent answer or an
// incomplete option list must never silently select option one for publication.
await page.evaluate(()=>{
  const previous=window.fetch;
  window.fetch=async(url,options)=>{
    const response=await previous(url,options);
    if(!String(url).includes('taxonomy.json')&&JSON.parse(options.body).action==='detail'){
      const value=JSON.parse(await response.text());value.draft.status='draft_ready';
      value.draft.draft_json.questionBank={version:1,mode:'question_bank',complete:!window.__incompleteBank,updatedAt:'2026-11-05T08:00:00Z',questions:[
        {id:'source-1',sourceNumber:'۳',stem:'سؤال اصلی از PDF <img src=x onerror=alert(1)>',options:['الف','ب','ج','د'],correctIndex:2,explanation:'توضیح پاسخنامهٔ اصلی',sourcePages:[4],answerSourcePages:[9],answerEvidence:'گزینه ج در پاسخنامه',status:'ready',issues:[]},
        {id:'source-2',sourceNumber:'۴',stem:'سؤال مبهم بدون کلید',options:['الف','ب'],correctIndex:null,explanation:'',sourcePages:[5],answerSourcePages:[],answerEvidence:'',status:'needs_review',issues:['دو گزینه ناخواناست <script>alert(1)</script>']},
      ]};
      if(window.__emptyBank)value.draft.draft_json.questionBank.questions=[];
      value.draft.draft_json.mcqDrafts=[{stem:'آزمون از سؤال اصلی',options:['a','b','c','d'],correctIndex:2,explanation:'source answer',sourceQuestionId:'source-1',origin:'source'},
        {stem:'آزمون تألیفی تازه',options:['a','b','c','d'],correctIndex:1,explanation:'authored answer',origin:'authored'}];
      value.sourceUrl='https://example.test/source.pdf?token=private';
      return {ok:true,status:200,text:async()=>JSON.stringify(value)};
    }return response;
  };document.getElementById('contentReviewDialog').close();
});
await page.click('[data-review-id]');await page.waitForSelector('.review-question-bank');
assert.equal(await page.locator('.review-source-question').count(),2);
assert.match(await page.textContent('[data-source-question-id="source-1"]'),/توضیح پاسخنامهٔ اصلی/);
assert.match(await page.textContent('[data-source-question-id="source-1"]'),/صفحات پاسخنامه: 9/);
assert.equal(await page.locator('[data-source-question-id="source-1"] .is-correct').count(),1);
assert.match(await page.textContent('[data-source-question-id="source-1"] .is-correct'),/ج/);
assert.equal(await page.locator('[data-source-question-id="source-2"] .is-correct').count(),0);
assert.match(await page.textContent('[data-source-question-id="source-2"]'),/نیازمند بررسی/);
assert.match(await page.textContent('[data-source-question-id="source-2"]'),/کلید.*مشخص نیست/);
assert.equal(await page.locator('.review-question-bank img,.review-question-bank script,.review-question-bank textarea').count(),0);
assert.equal(await page.locator('.review-question-bank [data-artifact-field]').count(),0);
await page.selectOption('#contentReviewQuestionFilter','needs_review');
assert.equal(await page.locator('[data-source-question-id="source-1"]').isVisible(),false);
assert.equal(await page.locator('[data-source-question-id="source-2"]').isVisible(),true);
assert.match(await page.textContent('[data-artifact-kind="mcqDrafts"][data-artifact-index="0"] header'),/از سؤال اصلی/);
assert.match(await page.textContent('[data-artifact-kind="mcqDrafts"][data-artifact-index="1"] header'),/تألیفی/);
await page.evaluate(()=>{window.__incompleteBank=true;document.getElementById('contentReviewDialog').close();});
await page.click('[data-review-id]');await page.waitForSelector('.review-question-bank');
assert.match(await page.textContent('.review-question-bank'),/استخراج.*هنوز کامل نشده/);
assert.equal(await page.locator('.review-question-bank .is-correct').count(),0,'a staged source inventory must not claim its answer keys are ready');
await page.evaluate(()=>{window.__emptyBank=true;document.getElementById('contentReviewDialog').close();});
await page.click('[data-review-id]');
await page.waitForFunction(()=>document.getElementById('contentReviewTitle').value.length>0);
assert.equal(await page.locator('.review-question-bank').count(),1,'an empty staged bank still needs a visible processing state');
await page.click('[data-artifact-kind="lessonDrafts"] .review-artifact-mode');
await page.fill('[data-artifact-field="paragraphs"]','ویرایش موقت برای آزمون انصراف');
page.once('dialog',dialog=>dialog.accept());
await page.locator('#contentReviewDialog form[method="dialog"] button').click();
assert.equal(await page.locator('#contentReviewDialog').evaluate(node=>node.open),false,'accepting discard must close the native dialog');
assert.equal(await page.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),false,'an explicitly discarded closed review must not warn on navigation');
await page.click('[data-review-id]');await page.waitForSelector('#contentReviewDialog[open]');
assert.doesNotMatch(await page.inputValue('[data-artifact-field="paragraphs"]'),/ویرایش موقت/,'discard must not send unsaved content to the backend');
assert.equal(await page.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),false,'clean review must not block navigation');
await page.fill('#contentReviewTitle','عنوان اصلاح‌شده و ذخیره‌نشده');
assert.equal(await page.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),true,'unsaved routing/title edits must receive the same navigation protection');
page.once('dialog',dialog=>dialog.dismiss());await page.keyboard.press('Escape');
assert.equal(await page.locator('#contentReviewDialog').evaluate(node=>node.open),true);
assert.equal(await page.inputValue('#contentReviewTitle'),'عنوان اصلاح‌شده و ذخیره‌نشده');
await page.click('[data-review-action="save"]');
await page.waitForSelector('#contentReviewDialog:not([open])',{state:'attached'});
assert.equal(await page.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),false,'successful controlled save-and-close must clear navigation protection');
// Publishing is a background queue action. Its accepted response must release
// the dialog, and subsequent list refreshes must not replace another draft's edits.
const queuePage=await browser.newPage();
await queuePage.clock.install();
const queueMarkup=`<!doctype html><html lang="fa" dir="rtl"><body><details id="contentReviewPanel" open><span id="contentReviewBadge"></span><select id="contentReviewFilter"><option value="open">open</option><option value="all">all</option></select><button id="contentReviewRefresh">refresh</button><p id="contentReviewStatus"></p><div id="contentReviewList"></div></details>${reviewMarkup.slice(reviewMarkup.indexOf('<dialog id="contentReviewDialog"'),reviewMarkup.indexOf('</dialog>',reviewMarkup.indexOf('<dialog id="contentReviewDialog"'))+9)}</body></html>`;
await queuePage.setContent(queueMarkup);
await queuePage.evaluate(()=>{
  window.__queueCalls=[];window.__queueFetchCount=0;window.__enqueueFails=false;window.__queueListResolves=[];
  window.INTMED_CONFIG={supabaseUrl:'https://example.supabase.co',supabaseAnonKey:'public'};
  window.IntMedBackend={session:()=>({access_token:'admin'}),refreshSession:async()=>({access_token:'admin'})};
  const source={kind:'text',mime_type:'text/plain',content_text:'متن اصلی'};
  window.__queueDrafts=[['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','اول','draft_ready'],['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','بعدی','draft_ready'],['cccccccc-cccc-4ccc-8ccc-cccccccccccc','از قبل در صف','publishing']].map(([id,title,status])=>({id,title,status,review_revision:0,topic_id:'id-cns',topic_confidence:1,source_summary:'این خلاصهٔ فارسی برای بازبینی علمی محتوا و انتخاب مبحث درست و انتشار آن در مجموعهٔ آموزشی ثبت شده است.',draft_json:{lessonDrafts:[{heading:title,paragraphs:['متن '+title],keyPoints:[]}]},intmed_content_ingest:source}));
  window.fetch=async(url,options)=>{
    if(String(url).includes('taxonomy.json'))return {ok:true,json:async()=>({categories:[{id:'id',label:'عفونی',topics:[{id:'id-cns',label:'مننژیت'}]}]})};
    const body=JSON.parse(options.body);window.__queueCalls.push(body);
    const respond=(value,status=200)=>({ok:status<400,status,text:async()=>JSON.stringify(value)});
    if(body.action==='list'){
      window.__queueFetchCount++;
      if(window.__holdQueueList)await new Promise(resolve=>window.__queueListResolves.push(resolve));
      const counts={};window.__queueDrafts.forEach(row=>{counts[row.status]=(counts[row.status]||0)+1;});
      const items=window.__queueDrafts.filter(row=>body.status==='all'||body.status==='open'?body.status==='all'||['draft_ready','error','publish_error'].includes(row.status):row.status===body.status);
      return respond({items:body.status==='all'?items.slice(0,1):items,counts});
    }
    const draft=window.__queueDrafts.find(row=>row.id===body.draftId);
    if(body.action==='detail')return respond({draft,sourceUrl:null,job:null});
    if(body.action==='approve'){draft.status='approved';draft.review_revision++;return respond({draft});}
    if(body.action==='publish'){
      if(window.__enqueueFails)return respond({message:'ناشر درخواست را نپذیرفت'},503);
      draft.status='publish_requested';draft.review_revision++;return respond({draft,message:'درخواست در صف ثبت شد'},202);
    }
    throw new Error('Unexpected queue operation '+body.action);
  };
});
await queuePage.addScriptTag({path:path.join(root,'docs/js/intmed-content-review.js')});
await queuePage.click('#contentReviewRefresh');
assert.equal(await queuePage.locator('[data-review-id="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]').count(),1,'open drafts must not disappear behind the all-status list limit');
await queuePage.click('[data-review-id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"]');
await queuePage.check('#contentReviewConfirm');queuePage.once('dialog',dialog=>dialog.accept());
await queuePage.click('#contentReviewPublish');
await queuePage.waitForFunction(()=>window.__queueCalls.some(call=>call.action==='publish'));
assert.equal(await queuePage.locator('#contentReviewDialog').evaluate(node=>node.open),false,'accepted publication must close the modal immediately');
assert.match(await queuePage.textContent('#contentReviewPublicationQueue'),/در صف انتشار/);
await queuePage.click('[data-review-id="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]');
await queuePage.waitForFunction(()=>document.getElementById('contentReviewTitle').value==='بعدی');
await queuePage.fill('#contentReviewTitle','ویرایش ذخیره‌نشدهٔ مبحث بعدی');
await queuePage.evaluate(()=>{window.__queueDrafts[0].status='publish_error';window.__queueDrafts[0].publish_error='خطای واقعی ناشر';});
await queuePage.clock.fastForward(8500);
await queuePage.waitForFunction(()=>document.getElementById('contentReviewPublicationQueue').textContent.includes('خطای واقعی ناشر'));
assert.equal(await queuePage.inputValue('#contentReviewTitle'),'ویرایش ذخیره‌نشدهٔ مبحث بعدی');
assert.equal(await queuePage.locator('#contentReviewDialog').evaluate(node=>node.open),true);
const firstDetailCount=await queuePage.evaluate(()=>window.__queueCalls.filter(call=>call.action==='detail'&&call.draftId==='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa').length);
assert.equal(firstDetailCount,1,'background publication must not poll into the active draft dialog');
await queuePage.evaluate(()=>{document.getElementById('contentReviewDialog').close();});
await queuePage.click('[data-review-id="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]');
await queuePage.waitForFunction(()=>document.getElementById('contentReviewTitle').value==='بعدی');
await queuePage.evaluate(()=>{window.__enqueueFails=true;});
await queuePage.check('#contentReviewConfirm');queuePage.once('dialog',dialog=>dialog.accept());
await queuePage.click('#contentReviewPublish');
await queuePage.waitForFunction(()=>document.getElementById('contentReviewActionStatus').textContent.includes('ناشر درخواست را نپذیرفت'));
assert.equal(await queuePage.locator('#contentReviewDialog').evaluate(node=>node.open),true,'failed enqueue must leave the review open with the server error');
await queuePage.evaluate(()=>{document.getElementById('contentReviewDialog').close();});
// Reload the document, retaining only the fake server data. No old listeners,
// local queue map or publication timer may supply the recovered pending state.
const queueServer=await queuePage.evaluate(()=>({drafts:window.__queueDrafts,fetch:window.fetch.toString()}));
await queuePage.reload();await queuePage.setContent(queueMarkup);
await queuePage.evaluate(server=>{
  window.__queueDrafts=server.drafts;window.__queueCalls=[];window.__queueFetchCount=0;window.__queueListResolves=[];
  window.INTMED_CONFIG={supabaseUrl:'https://example.supabase.co',supabaseAnonKey:'public'};window.IntMedBackend={session:()=>({access_token:'admin'}),refreshSession:async()=>({access_token:'admin'})};
  window.fetch=(0,eval)('('+server.fetch+')');
},queueServer);
await queuePage.addScriptTag({path:path.join(root,'docs/js/intmed-content-review.js')});
await queuePage.click('#contentReviewRefresh');
await queuePage.waitForFunction(()=>document.getElementById('contentReviewPublicationQueue').textContent.includes('از قبل در صف'));
assert.match(await queuePage.textContent('#contentReviewPublicationQueue'),/در حال انتشار/);
await queuePage.evaluate(()=>{window.__holdQueueList=true;});
await queuePage.clock.fastForward(8500);await queuePage.waitForFunction(()=>window.__queueListResolves.length===1);
const queueCallsWhileWaiting=await queuePage.evaluate(()=>window.__queueFetchCount);
await queuePage.clock.fastForward(32000);
assert.equal(await queuePage.evaluate(()=>window.__queueFetchCount),queueCallsWhileWaiting,'a slow status refresh must not spawn overlapping requests');
await queuePage.evaluate(()=>{window.__holdQueueList=false;window.__queueListResolves.splice(0).forEach(resolve=>resolve());});
await queuePage.waitForFunction(()=>!document.getElementById('contentReviewRefresh').disabled);
await queuePage.locator('#contentReviewPanel').evaluate(panel=>{panel.open=false;});
const callsWhenCollapsed=await queuePage.evaluate(()=>window.__queueFetchCount);await queuePage.clock.fastForward(24000);
assert.equal(await queuePage.evaluate(()=>window.__queueFetchCount),callsWhenCollapsed,'collapsed management must pause publication polling');
await queuePage.locator('#contentReviewPanel').evaluate(panel=>{panel.open=true;});
await queuePage.waitForFunction(count=>window.__queueFetchCount>count,callsWhenCollapsed);
await queuePage.waitForFunction(()=>!document.getElementById('contentReviewRefresh').disabled);
await queuePage.evaluate(()=>{window.__queueDrafts[2].status='published';});
await queuePage.clock.fastForward(8500);
await queuePage.waitForFunction(()=>document.querySelector('#contentReviewPublicationQueue [data-review-id="cccccccc-cccc-4ccc-8ccc-cccccccccccc"] .review-status').textContent==='منتشرشده');
const callsWhenFinished=await queuePage.evaluate(()=>window.__queueFetchCount);await queuePage.clock.fastForward(24000);
assert.equal(await queuePage.evaluate(()=>window.__queueFetchCount),callsWhenFinished,'terminal server statuses must stop publication polling');
await queuePage.close();
await browser.close();
console.log('Content review browser test passed.');
