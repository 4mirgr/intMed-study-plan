import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const db=new PGlite();
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',pending='33333333-3333-4333-8333-333333333333';
await db.exec(`create role anon;create role authenticated;
create schema auth;grant usage on schema auth to authenticated;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant execute on function auth.uid() to authenticated;
create table public.profiles(id uuid primary key,approved boolean,rejected boolean);
create table public.study_state(user_id uuid primary key references auth.users(id),state jsonb not null default '{}',updated_at timestamptz not null default now());
alter table public.study_state enable row level security;
grant select,insert,update on public.study_state to authenticated;
create policy self on public.study_state to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
insert into auth.users values('${owner}'),('${other}'),('${pending}');
insert into profiles values('${owner}',true,false),('${other}',true,false),('${pending}',false,false);`);
const initial={itemState:{'classroom:session:stable':{id:'stable',lesson:'existing content'.repeat(250000)},'activity:nephro-aki:2026-12-08':{opens:3,seconds:30,types:{lesson:3}},'classroom-answer:a:q':{selectedIndex:0,answeredAt:'2026-12-08T10:00:01Z'},'classroom-note:n':{text:'newer note',updatedAt:'2026-12-08T10:00:03Z'}},meta:{preserve:'yes'},highlights:{'nephro-aki':[{id:'remote',text:'independent highlight'}]},loginLog:[]};
await db.query('insert into study_state(user_id,state) values($1,$2),($3,$4)',[owner,JSON.stringify(initial),other,JSON.stringify({itemState:{private:'other'}})]);
const migration=fs.readFileSync('backend/supabase/study_state_delta.sql','utf8');
await db.exec(migration);await db.exec(migration);
let index=0;
const operation=()=>`aaaaaaaa-aaaa-4aaa-8aaa-${String(++index).padStart(12,'0')}`;
async function mutate(changes,logs=[],id=operation(),subject=owner){
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[subject]);
 await db.exec('set role authenticated');
 try{return (await db.query('select public.merge_intmed_study_delta($1,$2,$3) as receipt',[id,JSON.stringify(changes),JSON.stringify(logs)])).rows[0].receipt;}
 finally{await db.exec('reset role');}
}
const change=(key,value,before)=>({section:'itemState',key,deleted:false,value,...(before?{before}:{})});
const id=operation();
const changes=[change('activity:nephro-aki:2026-12-08',{opens:2,seconds:15,types:{lesson:2}},{opens:1,seconds:10,types:{lesson:1}}),change('classroom-answer:a:q',{selectedIndex:2,answeredAt:'2026-12-08T10:00:02Z'}),change('classroom-note:n',{text:'older local',updatedAt:'2026-12-08T10:00:00Z'}),change('newNote',{text:'saved'}),{section:'highlights',key:'nephro-aki',id:'local',deleted:false,value:{id:'local',text:'new highlight'}}];
assert.equal((await mutate(changes,[{at:'2026-12-08T09:00:00Z'}],id)).duplicate,false);
assert.equal((await mutate(changes,[{at:'2026-12-08T09:00:00Z'}],id)).duplicate,true);
let saved=(await db.query('select state from study_state where user_id=$1',[owner])).rows[0].state;
assert.equal(saved.itemState['activity:nephro-aki:2026-12-08'].opens,4,'lost-response retry applies counters once');
assert.equal(saved.itemState['activity:nephro-aki:2026-12-08'].seconds,35);
assert.equal(saved.itemState['activity:nephro-aki:2026-12-08'].types.lesson,4);
assert.equal(saved.itemState['classroom-answer:a:q'].selectedIndex,0,'first locked answer retained');
assert.equal(saved.itemState['classroom-note:n'].text,'newer note','newer device note retained');
assert.deepEqual(saved.itemState['classroom:session:stable'],initial.itemState['classroom:session:stable'],'large omitted authored content preserved byte for byte');
assert.equal(saved.highlights['nephro-aki'].length,2,'independent highlight retained');
assert.equal(saved.loginLog.length,1);
assert.deepEqual((await db.query('select state from study_state where user_id=$1',[other])).rows[0].state,{itemState:{private:'other'}},'other owner untouched');
await mutate([{section:'itemState',key:'newNote',deleted:true},{section:'highlights',key:'nephro-aki',id:'local',deleted:true}]);
saved=(await db.query('select state from study_state where user_id=$1',[owner])).rows[0].state;
assert.equal(Object.hasOwn(saved.itemState,'newNote'),false);assert.equal(saved.highlights['nephro-aki'].length,1);
await mutate([change('firstAnswer',{correct:true})],[],operation(),other);
assert.equal((await db.query('select state->\'itemState\'->\'firstAnswer\' as value from study_state where user_id=$1',[owner])).rows[0].value,null,'RPC has no target-account argument and cannot address another owner');
await assert.rejects(()=>mutate([],[],operation(),pending),/approved study owner/);
await assert.rejects(()=>mutate([],[],operation(),''),/approved study owner/);
await assert.rejects(()=>mutate([{section:'itemState',key:'__proto__',deleted:true}]),/invalid study delta/);
await assert.rejects(()=>mutate([change('tooBig',{text:'x'.repeat(1048576)})]),/invalid study delta/);
// Every malformed shape must reject explicitly and roll back the whole call,
// including a preceding valid entry and its idempotency receipt.
for(const invalid of [
 {key:'missing-section',deleted:true},
 {section:null,key:'null-section',deleted:true},
 null,
 {section:'itemState',key:'missing-deleted',value:{text:'invalid'}},
 {section:'itemState',key:'null-deleted',deleted:null,value:{text:'invalid'}},
 {section:'itemState',key:'string-deleted',deleted:'false',value:{text:'invalid'}},
 {section:'itemState',key:'missing-value',deleted:false},
 change('activity:nephro-aki:2026-12-08','invalid activity',{}),
 change('activity:nephro-aki:2026-12-08',{opens:1},'invalid baseline'),
 change('activity:nephro-aki:2026-12-08',{opens:'not a number'},{}),
]){
 const negativeId=operation();
 const beforeState=(await db.query('select state from study_state where user_id=$1',[owner])).rows[0].state;
 const beforeReceipts=(await db.query('select count(*)::int as n from intmed_study_operations where user_id=$1',[owner])).rows[0].n;
 await assert.rejects(()=>mutate([change('must-rollback',{text:'preceding valid mutation'}),invalid],[],negativeId),/invalid study delta|invalid activity delta|invalid input syntax/);
 assert.deepEqual((await db.query('select state from study_state where user_id=$1',[owner])).rows[0].state,beforeState,'an invalid entry rolls back every earlier mutation');
 assert.equal((await db.query('select count(*)::int as n from intmed_study_operations where user_id=$1',[owner])).rows[0].n,beforeReceipts,'a rejected request leaves no receipt');
 assert.equal((await db.query('select count(*)::int as n from intmed_study_operations where user_id=$1 and operation_id=$2',[owner,negativeId])).rows[0].n,0,'the rejected operation ID remains unused');
}
await db.exec('set role anon');
await assert.rejects(()=>db.query('select public.merge_intmed_study_delta($1,$2,$3)',[operation(),'[]','[]']),/permission denied/);
await db.exec('reset role');
await db.close();
console.log('Study delta PostgreSQL passed: owner/approval isolation, locked answers, concurrent notes/highlights, 3MB omitted content, atomic deletion and idempotent retry.');
