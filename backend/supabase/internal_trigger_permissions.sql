-- Restrict only the four inspected internal trigger entry points. This changes
-- no function body, owner, trigger, policy or user row. Apply as postgres.
-- PostgreSQL checks trigger-function EXECUTE when a trigger is created; the
-- existing signup/email/event triggers continue to fire after this revocation.
do $internal_trigger_permissions$
declare
  target record;
  actual record;
  inspected jsonb := '[]'::jsonb;
  item jsonb;
begin
  if to_regrole('anon') is null or to_regrole('authenticated') is null
     or to_regrole('service_role') is null then
    raise exception 'Internal trigger permissions: required application roles are missing';
  end if;

  -- Inspect every exact zero-argument signature before changing any ACL. Owner,
  -- kind or result-type drift requires review, never an expanded grant scope.
  for target in select * from (values
    ('handle_intmed_user', 'trigger'),
    ('queue_intmed_signup_notification', 'trigger'),
    ('sync_intmed_auth_email', 'trigger'),
    ('rls_auto_enable', 'event_trigger')
  ) as targets(name, result_type)
  loop
    select p.oid, p.prokind, p.pronargs, p.prosecdef,
           pg_get_userbyid(p.proowner) as owner,
           p.prorettype::regtype::text as result_type,
           md5(pg_get_functiondef(p.oid)) as definition_digest
      into actual
      from pg_proc p
     where p.oid = to_regprocedure(format('public.%I()', target.name));
    if not found then
      raise exception 'Internal trigger permissions: missing public.%()', target.name;
    end if;
    if actual.owner <> 'postgres' or actual.prokind <> 'f'
       or actual.pronargs <> 0 or not actual.prosecdef
       or actual.result_type <> target.result_type then
      raise exception 'Internal trigger permissions: review required for public.%()', target.name;
    end if;
    inspected := inspected || jsonb_build_array(jsonb_build_object(
      'name', target.name, 'oid', actual.oid,
      'definition_digest', actual.definition_digest
    ));
  end loop;

  for item in select value from jsonb_array_elements(inspected)
  loop
    execute format('revoke execute on function public.%I() from public, anon, authenticated', item->>'name');
    execute format('grant execute on function public.%I() to service_role', item->>'name');
    select p.oid, pg_get_userbyid(p.proowner) as owner,
           md5(pg_get_functiondef(p.oid)) as definition_digest
      into actual
      from pg_proc p
     where p.oid = to_regprocedure(format('public.%I()', item->>'name'));
    if not found or actual.oid <> (item->>'oid')::oid
       or actual.owner <> 'postgres'
       or actual.definition_digest <> item->>'definition_digest' then
      raise exception 'Internal trigger permissions: definition changed during review';
    end if;
    if has_function_privilege('anon', actual.oid, 'execute')
       or has_function_privilege('authenticated', actual.oid, 'execute')
       or not has_function_privilege('service_role', actual.oid, 'execute') then
      raise exception 'Internal trigger permissions: unexpected inherited execute grant';
    end if;
  end loop;
end;
$internal_trigger_permissions$;
