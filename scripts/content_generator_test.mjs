import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code=fs.readFileSync('backend/supabase/functions/intmed-content-generator/index.ts','utf8');
const id='11111111-1111-4111-8111-111111111111';
const lesson={lessonDrafts:[{heading:'تشخیص',paragraphs:['درگیری پارانشیم مغز نیازمند بررسی فوری است.'],keyPoints:['MRI و CSF'],sourcePages:[1]}]};
const mcq={mcqDrafts:[{stem:'بررسی مناسب چیست؟',options:['MRI','ECG','اسپیرومتری','کولونوسکوپی'],correctIndex:0,explanation:'با توجه به درگیری عصبی MRI مناسب است.',optionExplanations:['بررسی مغز','بررسی قلب','بررسی ریه','بررسی کولون'],sourcePages:[1]}]};
const extraction={pageCount:1,pages:[{page:1,heading:'انسفالیت',text:'درگیری پارانشیم مغز؛ بررسی MRI و CSF',unreadable:false}],quality:{canReuseText:true}};

async function run({outputs=['mcq'],draftJson={documentExtraction:extraction},conflict=false,finishReason='STOP',responses=[lesson,mcq],kind='pdf',providerStatus=200,failOnCall=0,requests=[{}]}={}){
  let handler,modelCalls=[],storageCalls=0,writes=[],row={id,ingest_id:id,status:'draft_ready',title:'انسفالیت',review_revision:2,draft_json:structuredClone(draftJson)};
  const env={SUPABASE_URL:'https://project.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'service',GEMINI_API_KEY:'test',INTMED_LESSON_MODEL:'lesson-model',INTMED_ASSESSMENT_MODEL:'assessment-model'};
  const fetchMock=async(url,options={})=>{
    if(url.includes('/rest/v1/intmed_content_drafts?')){
      if(options.method==='PATCH'){
        assert.match(url,/review_revision=eq\.\d+/);
        assert.match(url,/status=in\.\(draft_ready,approved,publish_error\)/);
        assert.equal(options.headers.Prefer,'return=representation');
        if(conflict)return Response.json([]);
        const patch=JSON.parse(options.body);writes.push(patch);row={...row,...patch};return Response.json([row]);
      }
      return Response.json([row]);
    }
    if(url.includes('/rest/v1/intmed_content_ingest?'))return Response.json([{id,kind,mime_type:kind==='text'?'text/plain':'application/pdf',content_text:'متن منبع',storage_path:'private/file.pdf',byte_size:30}]);
    if(url.includes('/storage/')){storageCalls++;return new Response('PDF bytes');}
    if(url.includes('generativelanguage.googleapis.com')){
      const body=JSON.parse(options.body);modelCalls.push({url,body});
      if(providerStatus!==200||modelCalls.length===failOnCall)return Response.json({error:{message:'rate limit'}},{status:providerStatus!==200?providerStatus:429});
      const response=responses[modelCalls.length-1]||mcq;
      return Response.json({candidates:[{finishReason,content:{parts:[{text:JSON.stringify(response)}]}}],usageMetadata:{totalTokenCount:100}});
    }
    throw Error('unexpected '+url);
  };
  const context=vm.createContext({Deno:{serve:fn=>handler=fn,env:{get:key=>env[key]}},fetch:fetchMock,Request,Response,TextEncoder,Uint8Array,btoa,console});
  vm.runInContext(code,context);
  const history=[];
  for(const request of requests){
    const response=await handler(new Request('https://project.supabase.co/generate',{method:'POST',headers:{authorization:'Bearer service'},body:JSON.stringify({draftId:id,outputs,...request})}));
    history.push({status:response.status,result:await response.json()});
  }
  return {...history.at(-1),history,modelCalls,storageCalls,writes,context};
}

let value=await run();
assert.equal(value.status,200);assert.equal(value.storageCalls,0,'complete reusable extraction must avoid downloading PDF');
assert.equal(value.modelCalls.length,2,'assessment-only request should create missing lesson first');
assert.match(value.modelCalls[0].url,/lesson-model/);assert.match(value.modelCalls[1].url,/assessment-model/);
assert.ok(!JSON.stringify(value.modelCalls).includes('inlineData'),'cached extraction should use text only');
assert.match(value.modelCalls[1].body.contents[0].parts[0].text,/درگیری پارانشیم مغز نیازمند بررسی فوری/);
assert.equal(value.writes[0].draft_json.generation.phase,'lesson_ready');
assert.equal(value.writes[1].review_revision,4);assert.equal(value.writes[1].status,'draft_ready');
assert.deepEqual(value.writes[1].draft_json.mcqDrafts[0].sourcePages,[1]);
assert.equal(value.writes[1].draft_json.generation.clinicalReview,'pending_teacher');
assert.equal(value.writes[1].draft_json.generation.contentHome,'workshop');
assert.equal(value.writes[1].draft_json.generation.educationBasis,'prepared_workshop_content');

for(const prose of ['طبق سؤال ۱۲ این درمان انتخاب می‌شود.','پرسش‌های۲۷ و ۲۸ مطرح شده‌اند.','در متن فایل آمده است.','According to question 12, use this treatment.','در پاراگراف ۳ این فایل درمان توضیح داده شده است.','MRI در سؤال منبع پاسخ صحیح است.','The PDF states the treatment.','در همین پاراگراف توضیح داده شده است.','مطابق کلید پاسخ درمان انتخاب می‌شود.','صفحه ۱۲ درمان را بیان می‌کند.','پاراگراف دوم گفته شده است.','منبع می‌گوید درمان مناسب است.']){
  const previous={...lesson,lessonDrafts:[{...lesson.lessonDrafts[0],paragraphs:['متن قبلی محفوظ است.']}]};
  const rejected=await run({outputs:['lesson'],draftJson:{documentExtraction:extraction,...previous},responses:Array.from({length:2},()=>({lessonDrafts:[{...lesson.lessonDrafts[0],paragraphs:[prose]}]}))});
  assert.equal(rejected.result.code,'lesson_source_narration');
  assert.equal(rejected.status,422);assert.equal(rejected.modelCalls.length,2,'retain the live bounded prose-correction retry');
  assert.equal(rejected.writes.length,0,'source narration must not overwrite the saved lesson');
  assert.deepEqual(rejected.result.draft,undefined);
}
const independent=await run({outputs:['lesson'],responses:[{lessonDrafts:[{...lesson.lessonDrafts[0],paragraphs:['در بیمار دارای علائم عصبی، ارزیابی فوری و تصویربرداری مناسب انجام می‌شود.']}]}]});
assert.equal(independent.status,200,'independent clinical prose with structured page refs remains valid');
assert.deepEqual(independent.writes[0].draft_json.lessonDrafts[0].sourcePages,[1]);

for(const artifact of [
  {outputs:['flashcards'],result:{flashcardDrafts:[{front:'آزمون مناسب چیست؟',back:'در پاراگراف ۳ پاسخ آمده است.',tags:[],sourcePages:[1]}]}},
  {outputs:['mcq'],result:{mcqDrafts:[{...mcq.mcqDrafts[0],optionExplanations:['طبق سؤال ۱۲ این گزینه صحیح است.',...mcq.mcqDrafts[0].optionExplanations.slice(1)]}]}},
  {outputs:['kf'],result:{kfDrafts:[{prompt:'اقدام بعدی برای بیمار ناپایدار چیست؟',expectedAnswer:'The PDF states this treatment.',sourcePages:[1]}]}}
]){
  const rejected=await run({outputs:artifact.outputs,draftJson:{documentExtraction:extraction,...lesson},responses:[artifact.result,artifact.result]});
  assert.equal(rejected.result.code,'assessment_source_narration');
  assert.equal(rejected.status,422);assert.equal(rejected.modelCalls.length,2);
  assert.equal(rejected.writes.length,0,'source narration must not overwrite previously prepared artifacts');
}
const correctedOnRetry=await run({outputs:['lesson'],responses:[{lessonDrafts:[{...lesson.lessonDrafts[0],paragraphs:['در همین فایل پاسخ نوشته شده است.']}]},lesson]});
assert.equal(correctedOnRetry.status,200);assert.equal(correctedOnRetry.modelCalls.length,2);
assert.equal(correctedOnRetry.writes.length,1,'only the independent retry result may be persisted');
assert.deepEqual(correctedOnRetry.writes[0].draft_json.lessonDrafts,lesson.lessonDrafts);
assert.equal(correctedOnRetry.modelCalls[1].body.contents[0].parts.length,3,'retry adds the live evidence-preserving correction instruction');
const clinicalContext=await run({outputs:['lesson'],responses:[{lessonDrafts:[{...lesson.lessonDrafts[0],paragraphs:['بر اساس راهنمای KDIGO 2024، تصمیم درمان به وضعیت بالینی بیمار وابسته است.']}]}]});
assert.equal(clinicalContext.status,200,'a named guideline and year are valid clinical context, not file narration');

value=await run({failOnCall:2});
assert.equal(value.status,429);assert.equal(value.writes.length,1,'a failed assessment must preserve the completed lesson checkpoint');
assert.equal(value.writes[0].draft_json.lessonDrafts.length,1);assert.match(value.result.message,/درسنامهٔ ذخیره‌شده محفوظ/);

value=await run({draftJson:{documentExtraction:extraction,...lesson},responses:[mcq]});
assert.equal(value.modelCalls.length,1,'an existing lesson should be reused for assessments');
assert.equal(value.status,200);

value=await run({outputs:['lesson'],draftJson:{documentExtraction:{...extraction,quality:{canReuseText:false}}},responses:[lesson]});
assert.equal(value.storageCalls,1,'uncertain extraction must fall back to original source');
assert.ok(value.modelCalls[0].body.contents[0].parts.some(part=>part.inlineData));

value=await run({conflict:true});
assert.equal(value.status,409);assert.equal(value.result.code,'stale_revision');assert.equal(value.modelCalls.length,1);assert.equal(value.writes.length,0);
value=await run({finishReason:'MAX_TOKENS'});
assert.equal(value.status,503);assert.equal(value.result.code,'incomplete_model_response');assert.equal(value.writes.length,0);
value=await run({outputs:['mcq'],draftJson:{documentExtraction:extraction,...lesson},responses:[{mcqDrafts:[{...mcq.mcqDrafts[0],sourcePages:[2]}]}]});
assert.equal(value.result.code,'invalid_artifact_schema');assert.equal(value.writes.length,0,'invented page citations must not be saved');
value=await run({outputs:['lesson'],draftJson:{documentExtraction:extraction,...mcq},responses:[lesson]});
assert.deepEqual(value.writes[0].draft_json.mcqDrafts,[],'regenerated lesson invalidates assessments from the old lesson');
value=await run({outputs:['mcq'],draftJson:{documentExtraction:extraction,...lesson},responses:[{mcqDrafts:[{...mcq.mcqDrafts[0],options:['الف','الف','ب','ج']}]}]});
assert.equal(value.result.code,'duplicate_mcq_options');
value=await run({draftJson:{},outputs:['lesson']});
assert.equal(value.status,409);assert.equal(value.result.code,'source_page_map_required');assert.equal(value.modelCalls.length,0);

const native={pageCount:5,pages:Array.from({length:5},(_,index)=>({page:index+1,heading:'بخش '+(index+1),text:String(index+1).repeat(3000),unreadable:false})),quality:{canReuseText:true,actualPageCountVerified:true}};
const lessonOne={lessonDrafts:[{...lesson.lessonDrafts[0],heading:'بخش اول',sourcePages:[1,2,3,4]}]};
const lessonTwo={lessonDrafts:[{...lesson.lessonDrafts[0],heading:'بخش دوم',sourcePages:[5]}]};
const chunkRequest={chunkIndex:0,runId:'job-11111111',outputs:['lesson']};
value=await run({draftJson:{documentExtraction:native,...mcq},outputs:['lesson'],responses:[lessonOne,lessonTwo],requests:[chunkRequest,{...chunkRequest,chunkIndex:1},{...chunkRequest,chunkIndex:1}]});
assert.equal(value.status,200);assert.equal(value.history[0].result.complete,false);assert.equal(value.history[0].result.nextChunkIndex,1);
assert.equal(value.result.complete,true);assert.equal(value.result.reused,true,'replaying saved chunk must avoid another model request');
assert.equal(value.modelCalls.length,2);assert.equal(value.writes.length,2);
assert.equal(value.result.draft.draft_json.lessonDrafts.length,2,'later chunks must retain earlier lesson sections');
assert.equal(value.result.draft.draft_json.lessonDrafts[0].heading,'بخش اول');
assert.equal(value.result.draft.draft_json.lessonDrafts[1].heading,'بخش دوم');
assert.deepEqual(value.writes[0].draft_json.mcqDrafts,[],'first new lesson chunk must invalidate old assessments');
const sources=value.modelCalls.map(call=>JSON.parse(call.body.contents[0].parts[1].text.split('\n').slice(1).join('\n')));
assert.deepEqual(sources.map(rows=>rows.map(row=>row.page)),[[1,2,3,4],[5]]);
assert.equal(value.modelCalls[0].body.generationConfig.maxOutputTokens,8192);
assert.equal(value.result.draft.draft_json.generation.chunkProgress.lesson.complete,true);

value=await run({draftJson:{documentExtraction:native},requests:[{...chunkRequest,chunkIndex:1}]});
assert.equal(value.status,409);assert.equal(value.result.code,'previous_chunk_incomplete');assert.equal(value.modelCalls.length,0);
value=await run({draftJson:{documentExtraction:native},requests:[{...chunkRequest,chunkIndex:9}]});
assert.equal(value.status,400);assert.equal(value.result.code,'invalid_chunk_index');assert.equal(value.modelCalls.length,0);
value=await run({draftJson:{documentExtraction:{...native,quality:{canReuseText:false}}},requests:[chunkRequest]});
assert.equal(value.status,409);assert.equal(value.result.code,'source_ocr_required');assert.equal(value.modelCalls.length,0);
const longText='پ'.repeat(28001),split=value.context.sourceChunks([{page:7,heading:'صفحه طولانی',text:longText}]);
assert.equal(split.length,3);assert.equal(split.flat().map(part=>part.text).join(''),longText,'long pages must preserve every character');
assert.equal(split[2][0].page,7);assert.equal(split[2][0].startOffset,24000);
const withBlank={pageCount:2,pages:[{...extraction.pages[0],method:'native_text'},{page:2,text:'',heading:'',method:'blank_page',unreadable:false}],quality:{canReuseText:true}};
value=await run({draftJson:{documentExtraction:withBlank},outputs:['lesson'],responses:[lesson],requests:[chunkRequest]});
assert.equal(value.status,200);assert.equal(value.storageCalls,0);assert.equal(value.result.totalChunks,1,'confirmed blank pages should not become model tasks');
console.log('Content generator passed: lesson-first checkpoint, role-specific models, evidence-linked assessments, cached source reuse, stale edit protection and incomplete/invalid output rejection.');
