import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const db=new PGlite();
await db.exec(`create schema auth;
create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
create table public.profiles(id uuid primary key,username text,email text,full_name text,degree text,id_number text,phone text,specialty text,province text,approved boolean,rejected boolean);
create table public.study_state(user_id uuid primary key);
create role service_role;
create function public.handle_intmed_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.raw_user_meta_data->>'app'='intmed' then
  if coalesce(new.raw_user_meta_data->>'username','') !~ '^[a-z0-9_.-]{3,64}$'
   or length(trim(coalesce(new.raw_user_meta_data->>'fullName','')))=0
   or coalesce(new.raw_user_meta_data->>'degree','') not in
    ('دانشجوی پزشکی','اینترن','پزشکی عمومی','رزیدنت','متخصص','فلوشیپ','فوق تخصص','سایر') then
   raise exception 'Invalid IntMed signup profile';
  end if;
 end if;
 insert into public.profiles(id,username,email,full_name,degree,id_number,phone,specialty,province,approved,rejected)
 values(new.id,new.raw_user_meta_data->>'username',new.email,new.raw_user_meta_data->>'fullName',new.raw_user_meta_data->>'degree',null,null,new.raw_user_meta_data->>'specialty',null,false,true);
 insert into public.study_state(user_id) values(new.id);
 return new;
end;$$;
revoke all on function public.handle_intmed_user() from public;
grant execute on function public.handle_intmed_user() to service_role;
create trigger native_signup after insert on auth.users for each row execute function public.handle_intmed_user();`);
let n=0;
function insert(degree,specialty='',app='intmed'){
 const id='11111111-1111-4111-8111-'+String(++n).padStart(12,'0');
 return db.query('insert into auth.users values($1,$2,$3::jsonb)',[id,`test${n}@example.com`,JSON.stringify({app,username:'test_'+n,fullName:'Test',degree,specialty})]);
}
const meta=async()=>JSON.stringify((await db.query(`select p.oid,p.proowner,p.prosecdef,p.proacl,p.proconfig,t.oid trigger_oid,pg_get_triggerdef(t.oid) binding from pg_proc p join pg_trigger t on t.tgfoid=p.oid where p.oid='public.handle_intmed_user()'::regprocedure`)).rows);
await insert('رزیدنت');
const before=(await db.query('select * from profiles')).rows;
const beforeMeta=await meta();
const migration=fs.readFileSync('backend/supabase/education_profile_upgrade.sql','utf8');
await db.exec(migration);await db.exec(migration);
assert.equal(await meta(),beforeMeta,'owner, SECDEF, ACL, configuration, OID and trigger bindings retained');
assert.deepEqual((await db.query('select * from profiles')).rows,before,'legacy profile untouched');
await insert('پرستار','پرستاری');
for(const year of ['۱','۲','۳','۴'])await insert('رزیدنت سال '+year);
await insert('سایر','بهداشت حرفه‌ای');
await insert('سایر','Biomedical engineering');
for(const [degree,specialty] of [['رزیدنت',''],['unknown',''],['سایر',''],['سایر','سایر'],['سایر','Other'],['سایر','12345'],['سایر','به\u0007داشت'],['سایر','a'.repeat(121)]]){
 const count=(await db.query('select count(*)::int n from auth.users')).rows[0].n;
 await assert.rejects(()=>insert(degree,specialty),/Invalid IntMed/);
 assert.equal((await db.query('select count(*)::int n from auth.users')).rows[0].n,count,'invalid enrollment transaction rolled back');
}
await insert(undefined,'','gerami');
assert.equal((await db.query("select count(*)::int n from profiles where approved is not false or rejected is not true")).rows[0].n,0,'approval semantics retained');
const validBody=(await db.query("select pg_get_functiondef('public.handle_intmed_user()'::regprocedure) body")).rows[0].body;
await db.exec(validBody.replace('Invalid IntMed field of study','unexpected drift'));
await assert.rejects(()=>db.exec(migration),/Unexpected upgraded IntMed education validation/);
await db.exec('rollback');
await db.exec(validBody);
await db.close();
console.log('Education signup SQL passed: new roles, Other validation, legacy/shared signup, ACL/owner/bindings, unchanged approvals and drift guard.');
