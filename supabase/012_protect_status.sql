-- 012: update_transaction() never changes status
-- Run in the Supabase SQL Editor of the DEV project, after 011 has run.
--
-- Closing and reopening a deal sets status on its own (deal page buttons).
-- The edit form never sends status, but until now only the form's code kept
-- that promise. Adding 'status' to the stripped keys makes the database keep it.
--
-- Postgres can't patch one line of a function: "create or replace" sends the
-- whole body again. Only the v_fields line differs from 007.

create or replace function public.update_transaction(p_id uuid, payload jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  -- Keys the form may never change. side is locked after creation;
  -- status changes only through Mark closed / Reopen.
  v_fields jsonb := coalesce(payload->'transaction', '{}'::jsonb)
                    - array['id', 'owner_id', 'client_id', 'created_at', 'side', 'status'];
  v_dates  jsonb := coalesce(payload->'key_dates', '[]'::jsonb);
  v_set    text;
  v_count  integer;
begin
  select string_agg(format('%I = r.%I', k, k), ', ')
    into v_set
    from jsonb_object_keys(v_fields) as k;

  if v_set is null then
    raise exception 'update_transaction: no fields sent';
  end if;

  execute format(
    'update transactions t set %s
       from jsonb_populate_record(null::transactions, $1) r
      where t.id = $2',
    v_set
  ) using v_fields, p_id;

  -- EXECUTE does not set FOUND, so check the row count instead. Zero rows means
  -- the id doesn't exist or row-level security hid it (not hers): stop here,
  -- before any key dates get attached to it.
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'update_transaction: transaction not found';
  end if;

  -- Dates the form left blank are removed. 'other' rows aren't on the form,
  -- so they're left alone. The "is not null" guard matters: NOT IN against a
  -- list containing a null matches nothing, which would silently skip deletes.
  delete from key_dates
   where transaction_id = p_id
     and kind <> 'other'
     and kind not in (
       select d->>'kind' from jsonb_array_elements(v_dates) d
        where d->>'kind' is not null
     );

  -- Add new dates; update existing ones in place, which keeps their id.
  -- If a date moves, its "done" check is cleared, since it's a new deadline.
  insert into key_dates (transaction_id, kind, due_date, due_time)
  select p_id, d->>'kind', (d->>'due_date')::date, (d->>'due_time')::time
    from jsonb_array_elements(v_dates) d
  on conflict (transaction_id, kind) where kind <> 'other'
  do update set
    due_date     = excluded.due_date,
    due_time     = excluded.due_time,
    completed_at = case
                     when key_dates.due_date is distinct from excluded.due_date then null
                     else key_dates.completed_at
                   end;
end;
$$;

revoke all on function public.update_transaction(uuid, jsonb) from public, anon;
grant execute on function public.update_transaction(uuid, jsonb) to authenticated;