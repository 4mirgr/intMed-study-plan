-- Small, owner-bound study mutations. Authored lessons remain in the existing row.
-- Receipt deduplication makes a retry safe even when the previous response was lost.
begin;
create table if not exists public.intmed_study_operations (
 user_id uuid not null references auth.users(id) on delete cascade,
 operation_id uuid not null,
 applied_at timestamptz not null default now(),
 primary key(user_id,operation_id)
);
alter table public.intmed_study_operations enable row level security;
revoke all on public.intmed_study_operations from public,anon,authenticated;

create or replace function public.merge_intmed_study_delta(
 p_operation_id uuid,p_changes jsonb,p_login_log jsonb default '[]'::jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 owner_id uuid:=auth.uid();
 current_state jsonb; change jsonb; section_name text; item_key text; highlight_id text;
 next_value jsonb; prior_value jsonb; remote_value jsonb; field_name text;
 container jsonb; topic_items jsonb; delta numeric; next_time timestamptz; applied_time timestamptz;
begin
 if owner_id is null or not exists(select 1 from public.profiles where id=owner_id and approved=true and rejected=false) then
  raise exception 'approved study owner required' using errcode='42501';
 end if;
 if p_operation_id is null or p_changes is null or jsonb_typeof(p_changes)<>'array'
  or jsonb_array_length(p_changes)>2000 or p_login_log is null or jsonb_typeof(p_login_log)<>'array'
  or jsonb_array_length(p_login_log)>500 or octet_length(p_changes::text)+octet_length(p_login_log::text)>1048576 then
  raise exception 'invalid study delta' using errcode='22023';
 end if;
 insert into public.study_state(user_id) values(owner_id) on conflict(user_id) do nothing;
 select state into current_state from public.study_state where user_id=owner_id for update;
 select applied_at into applied_time from public.intmed_study_operations where user_id=owner_id and operation_id=p_operation_id;
 if found then return jsonb_build_object('applied',true,'duplicate',true,'updated_at',applied_time); end if;
 for change in select value from jsonb_array_elements(p_changes) loop
  section_name:=change->>'section';item_key:=change->>'key';highlight_id:=change->>'id';
  if jsonb_typeof(change) is distinct from 'object' or section_name is null or section_name not in ('itemState','meta','highlights')
   or item_key is null or length(item_key) not between 1 and 512 or item_key in ('__proto__','constructor','prototype')
   or jsonb_typeof(change->'deleted') is distinct from 'boolean'
   or ((change->>'deleted')::boolean=false and not change?'value') then
   raise exception 'invalid study delta entry' using errcode='22023';
  end if;
  if jsonb_typeof(current_state->section_name)='object' then container:=current_state->section_name;else container:='{}'::jsonb;end if;
  if section_name='highlights' then
   if highlight_id is null or length(highlight_id) not between 1 and 512 or highlight_id in ('__proto__','constructor','prototype') then
    raise exception 'invalid highlight delta' using errcode='22023';
   end if;
   if jsonb_typeof(container->item_key)='array' then topic_items:=container->item_key;else topic_items:='[]'::jsonb;end if;
   select coalesce(jsonb_agg(value),'[]'::jsonb) into topic_items from jsonb_array_elements(topic_items) where value->>'id' is distinct from highlight_id;
   if (change->>'deleted')::boolean=false then
    if jsonb_typeof(change->'value')<>'object' or change->'value'->>'id' is distinct from highlight_id then
     raise exception 'invalid highlight value' using errcode='22023';
    end if;
    topic_items:=topic_items||jsonb_build_array(change->'value');
   end if;
   container:=jsonb_set(container,array[item_key],topic_items,true);
  elsif (change->>'deleted')::boolean then
   container:=container-item_key;
  else
   next_value:=change->'value';prior_value:=coalesce(change->'before','{}'::jsonb);remote_value:=coalesce(container->item_key,'{}'::jsonb);
   if section_name='itemState' and item_key ~ '^activity:.+:[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    if jsonb_typeof(next_value)<>'object' or jsonb_typeof(prior_value)<>'object' or jsonb_typeof(remote_value)<>'object' then
     raise exception 'invalid activity delta' using errcode='22023';
    end if;
    for field_name in select unnest(array['opens','seconds']) loop
     delta:=greatest(0,coalesce((next_value->>field_name)::numeric,0)-coalesce((prior_value->>field_name)::numeric,0));
     remote_value:=jsonb_set(remote_value,array[field_name],to_jsonb(coalesce((remote_value->>field_name)::numeric,0)+delta),true);
    end loop;
    if jsonb_typeof(remote_value->'types') is distinct from 'object' then remote_value:=jsonb_set(remote_value,'{types}','{}'::jsonb,true);end if;
    if jsonb_typeof(next_value->'types')='object' then
     for field_name in select jsonb_object_keys(next_value->'types') loop
      if field_name in ('__proto__','constructor','prototype') then continue;end if;
      delta:=greatest(0,coalesce((next_value->'types'->>field_name)::numeric,0)-coalesce((prior_value->'types'->>field_name)::numeric,0));
      remote_value:=jsonb_set(remote_value,array['types',field_name],to_jsonb(coalesce((remote_value->'types'->>field_name)::numeric,0)+delta),true);
     end loop;
    end if;
    remote_value:=jsonb_set(remote_value,'{lastOpenedAt}',to_jsonb(greatest(coalesce(remote_value->>'lastOpenedAt',''),coalesce(next_value->>'lastOpenedAt',''))),true);
    next_value:=remote_value;
   elsif section_name='itemState' and (item_key like 'exam-answer:%' or item_key like 'classroom-answer:%' or item_key like 'quiz:%')
    and remote_value->>'answeredAt' is not null and next_value->>'answeredAt' is not null
    and remote_value->>'answeredAt'<=next_value->>'answeredAt' then next_value:=remote_value;
   elsif section_name='itemState' and item_key like 'exam-grade:%' and remote_value->>'gradedAt' is not null
    and next_value->>'gradedAt' is not null and remote_value->>'gradedAt'<=next_value->>'gradedAt' then next_value:=remote_value;
   elsif section_name='itemState' and (item_key like 'classroom-note:%' or item_key like 'exam-draft:%')
    and remote_value->>'updatedAt' is not null and next_value->>'updatedAt' is not null
    and remote_value->>'updatedAt'>next_value->>'updatedAt' then next_value:=remote_value;
   end if;
   container:=jsonb_set(container,array[item_key],next_value,true);
  end if;
  current_state:=jsonb_set(current_state,array[section_name],container,true);
 end loop;
 if jsonb_array_length(p_login_log)>0 then
  select coalesce(jsonb_agg(entry order by at),'[]'::jsonb) into container from (
   select distinct on (entry->>'at') entry,entry->>'at' as at from jsonb_array_elements(
    (case when jsonb_typeof(current_state->'loginLog')='array' then current_state->'loginLog' else '[]'::jsonb end)||p_login_log
   ) as logs(entry) where jsonb_typeof(entry)='object' and entry->>'at' is not null
   order by entry->>'at' desc
   limit 500
  ) recent;
  current_state:=jsonb_set(current_state,'{loginLog}',container,true);
 end if;
 next_time:=clock_timestamp();
 update public.study_state set state=current_state,updated_at=next_time where user_id=owner_id;
 insert into public.intmed_study_operations(user_id,operation_id,applied_at) values(owner_id,p_operation_id,next_time);
 -- Keep receipts long enough for an offline tab to retry an ambiguous request.
 delete from public.intmed_study_operations where user_id=owner_id and applied_at<next_time-interval '30 days';
 return jsonb_build_object('applied',true,'duplicate',false,'updated_at',next_time);
end;$$;
revoke all on function public.merge_intmed_study_delta(uuid,jsonb,jsonb) from public,anon;
grant execute on function public.merge_intmed_study_delta(uuid,jsonb,jsonb) to authenticated;
commit;
