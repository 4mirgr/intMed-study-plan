import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const largeLesson={id:'stable',lesson:'immutable private lesson '.repeat(145000)};
let remote={state:{itemState:{'classroom:session:stable':largeLesson,'activity:cardio-ecg:2026-12-08':{opens:1,seconds:10,types:{lesson:1}},old:{note:'keep'}},meta:{},highlights:{},loginLog:[]},updated_at:'2026-12-08T10:00:00Z'};
const calls=[],receipts=new Set(),store=new Map([['intmed_supabase_session',JSON.stringify({access_token:'fake-test',user:{id:owner}})]]),tabStore=new Map();
let loseNextResponse=false,failNextProfile=false,malformedReceipt=false;
const response=(body,status=200)=>Promise.resolve({ok:status>=200&&status<300,status,text:()=>Promise.resolve(body==null?'':JSON.stringify(body))});
function fetchMock(url,options={}){
 const pathname=new URL(url).pathname;calls.push({pathname,url,options});
 if(pathname.endsWith('/profiles')){
  if(options.method==='PATCH'){if(failNextProfile){failNextProfile=false;return response({message:'Temporary profile failure'},400);}return response(null,204);}
  return response([{id:owner,role:'admin',approved:true,full_name:'Admin'},{id:other,role:'user',approved:true,full_name:'Other'}]);
 }
 if(pathname.endsWith('/tickets'))return response([]);
 if(pathname.endsWith('/study_state')){
  assert.ok(!options.method||options.method==='GET','Routine mutations must not resend a complete study snapshot');
  return response([{user_id:owner,...remote},{user_id:other,state:{itemState:{privateOther:{note:'untouched'}}},updated_at:remote.updated_at}]);
 }
 if(pathname.endsWith('/rpc/merge_intmed_study_delta')){
  const payload=JSON.parse(options.body);assert.deepEqual(Object.keys(payload).sort(),['p_changes','p_login_log','p_operation_id']);
  assert.match(payload.p_operation_id,/^[a-f0-9-]{36}$/);assert.equal(options.method,'POST');
  assert.ok(Buffer.byteLength(options.body)<20000,'Saving one small edit must not include the multi-megabyte authored lesson');
  if(malformedReceipt){malformedReceipt=false;return response({ok:true});}
  // Minimal wire fixture. The real PostgreSQL integration checks all merge/RLS rules.
  const duplicate=receipts.has(payload.p_operation_id);
  if(!duplicate){
   receipts.add(payload.p_operation_id);
   for(const change of payload.p_changes){
    const section=remote.state[change.section]??={};
    if(change.section==='highlights'){
     section[change.key]=(section[change.key]||[]).filter(row=>row.id!==change.id);
     if(!change.deleted)section[change.key].push(change.value);
    }else if(change.deleted)delete section[change.key];
    else if(change.before&&change.key.startsWith('activity:')){
     const old=section[change.key]||{},next=change.value,prior=change.before;
     const merged={...old,types:{...old.types}};
     for(const field of ['opens','seconds'])merged[field]=(old[field]||0)+Math.max(0,(next[field]||0)-(prior[field]||0));
     for(const type of Object.keys(next.types||{}))merged.types[type]=(old.types?.[type]||0)+Math.max(0,(next.types[type]||0)-(prior.types?.[type]||0));
     section[change.key]=merged;
    }else section[change.key]=change.value;
   }
   if(payload.p_login_log.length)remote.state.loginLog=payload.p_login_log;
  }
  if(loseNextResponse){loseNextResponse=false;return Promise.reject(new Error('response lost after atomic commit'));}
  return response({applied:true,duplicate,updated_at:'2026-12-08T10:05:00Z'});
 }
 throw Error('Unexpected endpoint '+url);
}
const window={INTMED_CONFIG:{supabaseUrl:'https://test.supabase.co',supabaseAnonKey:'public-test'}};
const context=vm.createContext({window,fetch:fetchMock,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},sessionStorage:{getItem:k=>tabStore.get(k)||null,setItem:(k,v)=>tabStore.set(k,v),removeItem:k=>tabStore.delete(k)},JSON,Promise,Set,Date,Uint8Array,Math,URLSearchParams,encodeURIComponent,setTimeout,clearTimeout,AbortController,console});
vm.runInContext(fs.readFileSync(new URL('../docs/js/intmed-backend.js',import.meta.url),'utf8'),context);
const backend=window.IntMedBackend,state=await backend.loadLegacyState();
remote.state.itemState['classroom:session:another-device']={id:'new',lesson:'independent remote delivery'};
state.users[owner].itemState.newNote={note:'my update'};
state.users[owner].itemState['activity:cardio-ecg:2026-12-08']={opens:2,seconds:15,types:{lesson:2}};
state.users[other].itemState.privateOther={note:'must not write another account'};
await backend.saveLegacyState(state);
const first=JSON.parse(calls.find(c=>c.pathname.endsWith('/rpc/merge_intmed_study_delta')).options.body);
assert.equal(first.p_changes.length,2);assert.equal(first.p_changes.some(row=>row.key==='classroom:session:stable'),false);
assert.equal(first.p_changes.some(row=>row.key==='privateOther'),false,'Admin-visible accounts are not mutated');
assert.equal(remote.state.itemState.newNote.note,'my update');
assert.equal(remote.state.itemState['classroom:session:another-device'].id,'new');
assert.deepEqual(remote.state.itemState['classroom:session:stable'],largeLesson);
const count=calls.length;await backend.saveLegacyState(state);assert.equal(calls.length,count,'unchanged save has no network traffic');
assert.equal(calls.filter(c=>c.pathname.endsWith('/study_state')).length,1,'tiny edits do not reread the large state');
// A committed mutation may lose its response. Retry the same operation before
// sending a newer local edit, rather than applying additive activity twice.
state.users[owner].itemState['activity:cardio-ecg:2026-12-08'].opens=3;
loseNextResponse=true;await assert.rejects(()=>backend.saveLegacyState(state),/response lost/);
const lostBody=calls.at(-1).options.body;
state.users[owner].itemState.afterLostResponse={note:'new edit while waiting'};
await backend.saveLegacyState(state);
const rpcs=calls.filter(c=>c.pathname.endsWith('/rpc/merge_intmed_study_delta'));
assert.equal(rpcs.at(-2).options.body,lostBody,'ambiguous save retry uses exactly the same id and payload');
assert.equal(remote.state.itemState['activity:cardio-ecg:2026-12-08'].opens,3,'retry did not duplicate the counter delta');
assert.equal(remote.state.itemState.afterLostResponse.note,'new edit while waiting');
// Separate profile failure must not make successful study counters repeat.
state.users[owner].itemState['activity:cardio-ecg:2026-12-08'].opens=4;
state.users[owner].profile.fullName='Updated Admin';failNextProfile=true;
await assert.rejects(()=>backend.saveLegacyState(state),/Temporary profile failure/);
await backend.saveLegacyState(state);
assert.equal(remote.state.itemState['activity:cardio-ecg:2026-12-08'].opens,4);
state.users[owner].itemState.noteAfterMalformedReceipt={note:'pending'};malformedReceipt=true;
await assert.rejects(()=>backend.saveLegacyState(state),/invalid study save receipt/);
await backend.saveLegacyState(state);assert.equal(remote.state.itemState.noteAfterMalformedReceipt.note,'pending');
// Explicit deletion and highlight per-id deltas do not erase unrelated entries.
delete state.users[owner].itemState.newNote;
state.users[owner].highlights['cardio-ecg']=[{id:'hl-local',text:'highlight'}];
remote.state.highlights['cardio-ecg']=[{id:'hl-other-device',text:'keep'}];
await backend.saveLegacyState(state);
assert.equal(Object.hasOwn(remote.state.itemState,'newNote'),false);assert.equal(remote.state.highlights['cardio-ecg'].length,2);
console.log('Study persistence passed: small owner-only mutations, no repeated 3MB transfers, unchanged-save silence, lost-response receipt retry, preserved remote lessons/highlights and successful baseline after unrelated profile failure.');
