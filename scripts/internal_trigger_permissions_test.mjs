import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const migration=fs.readFileSync('backend/supabase/internal_trigger_permissions.sql','utf8');
const names=['handle_intmed_user','queue_intmed_signup_notification','sync_intmed_auth_email','rls_auto_enable'];
const fixture=`
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create role auth_writer nologin;
create role drift_owner nologin;
create schema auth;
create schema acl_fixture;
grant usage on schema public,auth to anon,authenticated,service_role,auth_writer;
grant usage,create on schema acl_fixture to auth_writer;
create table auth.users(id text primary key,email text not null);
create table public.fixture_profiles(id text primary key,email text not null);
create table public.fixture_notifications(user_id text not null);
create table public.fixture_ddl(tag text not null);
grant insert,update,select on auth.users to auth_writer;

create function public.handle_intmed_user() returns trigger language plpgsql
security definer set search_path=public as $$begin
  insert into public.fixture_profiles values(new.id,new.email);return new;
end;$$;
create function public.queue_intmed_signup_notification() returns trigger language plpgsql
security definer set search_path=public as $$begin
  insert into public.fixture_notifications values(new.id);return new;
end;$$;
create function public.sync_intmed_auth_email() returns trigger language plpgsql
security definer set search_path=public as $$begin
  update public.fixture_profiles set email=new.email where id=new.id;return new;
end;$$;
create function public.rls_auto_enable() returns event_trigger language plpgsql
security definer set search_path=pg_catalog as $$declare command record;begin
  for command in select * from pg_event_trigger_ddl_commands() loop
    if command.schema_name='acl_fixture' and command.object_type='table' then
      execute format('alter table %s enable row level security',command.object_identity);
      insert into public.fixture_ddl values(command.command_tag);
    end if;
  end loop;
end;$$;
create trigger signup after insert on auth.users for each row execute function public.handle_intmed_user();
create trigger signup_notify after insert on public.fixture_profiles for each row execute function public.queue_intmed_signup_notification();
create trigger auth_email after update of email on auth.users for each row execute function public.sync_intmed_auth_email();
create event trigger fixture_auto_rls on ddl_command_end when tag in ('CREATE TABLE') execute function public.rls_auto_enable();

create function public.handle_lili_user() returns trigger language plpgsql security definer as $$begin return new;end;$$;
create function public.is_intmed_approved() returns boolean language sql security definer as $$select false$$;
create function public.handle_intmed_user(integer) returns integer language sql as $$select $1$$;
grant execute on function public.handle_intmed_user(),public.queue_intmed_signup_notification(),public.sync_intmed_auth_email(),public.rls_auto_enable() to anon,authenticated,service_role;
`;

async function database(){
  const db=new PGlite();
  assert.equal((await db.query('select current_user as name')).rows[0].name,'postgres','fixture and inspected production functions use postgres ownership');
  await db.exec(fixture);return db;
}
const snapshot=async db=>(await db.query(`
select p.oid::text as oid,p.proname,pg_get_function_identity_arguments(p.oid) as args,
       pg_get_userbyid(p.proowner) as owner,p.prorettype::regtype::text as result,
       md5(pg_get_functiondef(p.oid)) as definition_digest,p.proconfig,
       p.proacl::text as acl
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in
 ('handle_intmed_user','queue_intmed_signup_notification','sync_intmed_auth_email','rls_auto_enable','handle_lili_user','is_intmed_approved')
order by p.proname,pg_get_function_identity_arguments(p.oid)
`)).rows;
const bindings=async db=>(await db.query(`
select tgname,tgfoid::text as function_oid,tgrelid::text as table_oid,tgtype,tgenabled
from pg_trigger where not tgisinternal order by tgname
`)).rows;
const eventBindings=async db=>(await db.query(`select evtname,evtevent,evtenabled,evtfoid::text as function_oid,evttags from pg_event_trigger order by evtname`)).rows;
const privileges=async db=>(await db.query(`
select p.proname,
 has_function_privilege('anon',p.oid,'execute') as anon,
 has_function_privilege('authenticated',p.oid,'execute') as authenticated,
 has_function_privilege('service_role',p.oid,'execute') as service,
 has_function_privilege('postgres',p.oid,'execute') as owner
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.pronargs=0 and p.proname=any($1::text[])
order by p.proname`,[names])).rows;

{
 const db=await database();
 try{
  await db.exec(`insert into auth.users values('existing-synthetic-user','existing@example.invalid')`);
  const existingUsers=(await db.query('select * from auth.users order by id')).rows;
  const existingProfiles=(await db.query('select * from public.fixture_profiles order by id')).rows;
  const existingNotifications=(await db.query('select * from public.fixture_notifications order by user_id')).rows;
  const before=await snapshot(db),beforeBindings=await bindings(db),beforeEvents=await eventBindings(db);
  assert.ok((await privileges(db)).every(row=>row.anon&&row.authenticated),'fixture reproduces the overbroad original ACL');
  await db.exec(migration);
  for(const row of await privileges(db))assert.deepEqual(row,{proname:row.proname,anon:false,authenticated:false,service:true,owner:true});
  const after=await snapshot(db);
  assert.deepEqual(after.map(({acl,...row})=>row),before.map(({acl,...row})=>row),'function body/identity/owner/config must remain exact');
  assert.deepEqual(after.filter(row=>!names.includes(row.proname)||row.args),before.filter(row=>!names.includes(row.proname)||row.args),'other app functions, RLS helper and overload ACLs remain exact');
  assert.deepEqual(await bindings(db),beforeBindings);assert.deepEqual(await eventBindings(db),beforeEvents);
  await db.exec(migration);assert.deepEqual(await snapshot(db),after,'repeat migration is idempotent');
  assert.deepEqual((await db.query('select * from auth.users order by id')).rows,existingUsers);
  assert.deepEqual((await db.query('select * from public.fixture_profiles order by id')).rows,existingProfiles);
  assert.deepEqual((await db.query('select * from public.fixture_notifications order by user_id')).rows,existingNotifications);

  for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);
   await assert.rejects(()=>db.query('select public.handle_intmed_user()'),error=>error.code==='42501','direct entry must fail on EXECUTE permission, not merely trigger-only invocation');
   await db.exec('reset role');
  }
  await db.exec(`set role auth_writer;
    insert into auth.users values('synthetic-user','first@example.invalid');
    update auth.users set email='second@example.invalid' where id='synthetic-user';
    create table acl_fixture.synthetic_table(id integer);
    reset role;`);
  assert.deepEqual((await db.query("select * from public.fixture_profiles where id='synthetic-user'")).rows,[{id:'synthetic-user',email:'second@example.invalid'}],'signup and email sync triggers still run for a nonowner writer');
  assert.deepEqual((await db.query("select * from public.fixture_notifications where user_id='synthetic-user'")).rows,[{user_id:'synthetic-user'}],'the nested signup notification trigger remains active');
  assert.equal((await db.query(`select relrowsecurity from pg_class where oid='acl_fixture.synthetic_table'::regclass`)).rows[0].relrowsecurity,true,'event trigger still enforces RLS on the fixture DDL');
  assert.deepEqual((await db.query('select * from public.fixture_ddl')).rows,[{tag:'CREATE TABLE'}]);
  await db.exec('set role auth_writer');
  await assert.rejects(()=>db.query(`insert into public.fixture_profiles values('not-allowed','x@example.invalid')`),error=>error.code==='42501','writer has no direct private profile write privilege');
  await db.exec('reset role');
 }finally{await db.close();}
}

for(const [label,change] of [
 ['result type',`drop trigger auth_email on auth.users;drop function public.sync_intmed_auth_email();create function public.sync_intmed_auth_email() returns text language sql security definer as $$select 'unexpected'$$;`],
 ['owner',`alter function public.sync_intmed_auth_email() owner to drift_owner;`],
 ['security mode',`alter function public.sync_intmed_auth_email() security invoker;`],
 ['missing entry',`drop trigger auth_email on auth.users;drop function public.sync_intmed_auth_email();`],
 ['inherited grant',`grant service_role to authenticated;`]
]){
 const db=await database();
 try{
  await db.exec(change);const before=await snapshot(db),beforeBindings=await bindings(db),beforeEvents=await eventBindings(db);
  await assert.rejects(()=>db.exec(migration),/Internal trigger permissions:/,label+' drift must require review');
  assert.deepEqual(await snapshot(db),before,label+' failure must leave all ACLs/definitions unchanged');
  assert.deepEqual(await bindings(db),beforeBindings);assert.deepEqual(await eventBindings(db),beforeEvents);
 }finally{await db.close();}
}
console.log('Internal trigger permissions passed: scoped ACLs, unchanged definitions/owners/bindings, idempotence, nonowner signup/email/notification/event triggers, and fail-closed drift rollback.');
