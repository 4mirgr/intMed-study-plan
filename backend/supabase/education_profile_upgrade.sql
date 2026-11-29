-- Narrowly patch the inspected native-signup validation. No user rows, grants,
-- trigger bindings, shared Gerami signup behavior or access roles are changed.
-- Abort on definition drift instead of reinstalling a stale trigger body.
begin;
do $upgrade$
declare
 target regprocedure := to_regprocedure('public.handle_intmed_user()');
 definition text;
 before_meta jsonb;
 after_meta jsonb;
 old_degrees constant text := $degrees$('دانشجوی پزشکی','اینترن','پزشکی عمومی','رزیدنت','متخصص','فلوشیپ','فوق تخصص','سایر')$degrees$;
 new_degrees constant text := $degrees$('دانشجوی پزشکی','اینترن','پزشکی عمومی','رزیدنت سال ۱','رزیدنت سال ۲','رزیدنت سال ۳','رزیدنت سال ۴','پرستار','متخصص','فلوشیپ','فوق تخصص','سایر')$degrees$;
 boundary constant text := E'  end if;\n end if;\n insert into public.profiles';
 replacement constant text := $patch$  end if;
  -- education-profile-v1: validate only new native IntMed enrollments.
  if new.raw_user_meta_data->>'degree'='سایر' and (
    length(trim(coalesce(new.raw_user_meta_data->>'specialty',''))) not between 2 and 120
    or trim(coalesce(new.raw_user_meta_data->>'specialty',''))='سایر'
    or lower(trim(coalesce(new.raw_user_meta_data->>'specialty','')))='other'
    or coalesce(new.raw_user_meta_data->>'specialty','') ~ '[[:cntrl:]]'
    or coalesce(new.raw_user_meta_data->>'specialty','') !~ '[[:alpha:]]'
  ) then
   raise exception 'Invalid IntMed field of study';
  end if;
 end if;
 insert into public.profiles$patch$;
begin
 if target is null then raise exception 'IntMed signup trigger function is not installed'; end if;
 select jsonb_build_object('oid',p.oid,'owner',p.proowner,'security_definer',p.prosecdef,
  'config',p.proconfig,'acl',p.proacl,'bindings',coalesce((select jsonb_agg(jsonb_build_object('oid',t.oid,'definition',pg_get_triggerdef(t.oid)) order by t.oid) from pg_trigger t where t.tgfoid=p.oid),'[]'::jsonb))
 into before_meta from pg_proc p where p.oid=target;
 if (before_meta->>'security_definer')::boolean is not true
  or (select pg_get_userbyid(proowner) from pg_proc where oid=target)<>'postgres'
  or (select prorettype from pg_proc where oid=target)<>'trigger'::regtype then
  raise exception 'Unexpected IntMed trigger security metadata; inspect before upgrading';
 end if;
 definition := pg_get_functiondef(target);
 if position('-- education-profile-v1:' in definition)>0 then
  if length(definition)-length(replace(definition,new_degrees,''))<>length(new_degrees)
   or position(old_degrees in definition)>0 or position(replacement in definition)=0 then
   raise exception 'Unexpected upgraded IntMed education validation; inspect before upgrading';
  end if;
  return;
 end if;
 if length(definition)-length(replace(definition,old_degrees,''))<>length(old_degrees)
  or position(new_degrees in definition)>0
  or length(definition)-length(replace(definition,boundary,''))<>length(boundary)
  or position($guard$if new.raw_user_meta_data->>'app'='intmed' then$guard$ in definition)=0 then
  raise exception 'Unexpected IntMed education validation; inspect installed function before upgrading';
 end if;
 execute replace(replace(definition,old_degrees,new_degrees),boundary,replacement);
 select jsonb_build_object('oid',p.oid,'owner',p.proowner,'security_definer',p.prosecdef,
  'config',p.proconfig,'acl',p.proacl,'bindings',coalesce((select jsonb_agg(jsonb_build_object('oid',t.oid,'definition',pg_get_triggerdef(t.oid)) order by t.oid) from pg_trigger t where t.tgfoid=p.oid),'[]'::jsonb))
 into after_meta from pg_proc p where p.oid=target;
 if after_meta is distinct from before_meta then
  raise exception 'IntMed trigger metadata changed; education upgrade rolled back';
 end if;
end;
$upgrade$;
commit;
