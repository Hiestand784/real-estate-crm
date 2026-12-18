-- 000: production baseline (Dec 2026)
-- Builds the whole database from nothing, as dev stands after migrations 002-012
-- plus the Dec 18 grant clean-up. Run it ONCE, on an EMPTY project.
--
-- The SQL Editor runs a file as one transaction: if any statement fails,
-- nothing is applied, so a failed run can be fixed and re-run as is.
--
-- What's deliberately the same as dev:
--   * Every column, type, default and check, including unused ones
--     (acceptance_date, clients.kind/notes, key_dates.notes, documents, notes).
--     Clean-ups get their own migrations later, so this file only reproduces.
--   * Check-constraint names: the auto-generated ones match dev's.
-- What differs, harmlessly: tables renamed in 002 kept their old constraint
-- names on dev (cases_pkey, key_dates_case_id_fkey...). Here they get the
-- current names (transactions_pkey, key_dates_transaction_id_fkey...).

-- ---------------------------------------------------------------------------
-- 1. Tables, in dependency order
-- Every owner_id references auth.users ON DELETE CASCADE: deleting her auth
-- user deletes ALL her data. To fix a lost phone, remove her MFA factor;
-- never delete the user.
-- ---------------------------------------------------------------------------

create table public.clients (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  full_name  text not null,
  email      text,
  phone      text,
  kind       text not null default 'buyer' check (kind in ('buyer', 'seller', 'both')),
  notes      text,
  created_at timestamptz not null default now()
);

create table public.transactions (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- RESTRICT: Postgres refuses to delete a client who still has deals
  client_id        uuid not null references public.clients (id) on delete restrict,
  property_address text not null,
  acceptance_date  date,
  created_at       timestamptz not null default now(),
  side             text not null check (side in ('buyer', 'seller')),
  status           text not null default 'active' check (status in ('active', 'closed')),
  color            text check (color in ('blue', 'teal', 'green', 'purple', 'pink', 'orange', 'brown', 'gray')),
  general_notes    text,

  -- Property
  city              text,
  township          text,
  county            text,
  zip_code          text,
  parcel_id         text,
  legal_description text,
  mls_number        text,
  blc_number        text,
  year_built        integer check (year_built between 1600 and 2100),
  square_feet       integer check (square_feet > 0),
  annual_tax        numeric(12, 2) check (annual_tax >= 0),
  lockbox_type      text check (lockbox_type in ('sentrilock', 'combination_lock')),
  lockbox_code      text, -- text, not integer: codes can start with 0
  has_hoa           boolean,
  hoa_amount        text, -- free text: "$150/mo", "$600/yr"
  sale_type         text not null default 'traditional' check (sale_type in (
                      'auction', 'estate', 'lease', 'private_seller', 'reo',
                      'short', 'trade_exchange', 'traditional')),

  -- Pricing and commission
  list_price               numeric(12, 2) check (list_price >= 0),
  sale_price               numeric(12, 2) check (sale_price >= 0),
  earnest_money_amount     numeric(12, 2) check (earnest_money_amount >= 0),
  earnest_money_holder     text check (earnest_money_holder in ('listing_broker', 'selling_broker', 'title_company')),
  seller_concessions_type  text check (seller_concessions_type in ('percent', 'amount')),
  seller_concessions_value numeric(12, 2) check (seller_concessions_value >= 0),
  seller_concessions_for   text,
  seller_commission_rate   numeric(5, 3) check (seller_commission_rate between 0 and 100),
  buyer_commission_rate    numeric(5, 3) check (buyer_commission_rate between 0 and 100),
  commission_payer         text,
  referral                 boolean,
  referral_company         text,
  referral_company_address text,
  referral_fee             text, -- free text: "25%", "$1,500"

  -- Contract terms
  payment_method      text check (payment_method in (
                        'cash', 'new_mortgage', 'assumption', 'conditional_sales_contract', 'other')),
  loan_type           text check (loan_type in (
                        'conventional', 'insured_conventional', 'fha', 'va', 'usda')),
  home_warranty       boolean,
  home_warranty_payer text,
  sold_as_is          boolean,
  possession          text check (possession in ('pre', 'at', 'post')),
  survey_waived       boolean,

  -- Items included: null unless checked. check (x) rejects false.
  incl_refrigerator    boolean check (incl_refrigerator),
  incl_dishwasher      boolean check (incl_dishwasher),
  incl_microwave       boolean check (incl_microwave),
  incl_oven            text check (incl_oven in ('included', 'gas', 'electric')),
  incl_water_heater    text check (incl_water_heater in ('included', 'gas', 'electric')),
  incl_furnace         text check (incl_furnace in ('included', 'gas', 'electric')),
  incl_water_softener  text check (incl_water_softener in ('included', 'owned', 'rented')),
  items_included_other text,
  items_excluded       text,

  -- Other parties
  other_agent_name        text,
  other_agent_license     text,
  other_agent_company     text,
  other_agent_email       text,
  other_party_name        text, -- the seller when her client buys, the buyer when she sells
  other_party_phone       text,
  other_party_email       text,
  lender_name             text,
  lender_email            text,
  lender_phone            text,
  title_company           text,
  title_company_chosen_by text check (title_company_chosen_by in ('buyer', 'seller')),

  -- Document tracker: true-or-null checkboxes
  home_insurance_in                   boolean,
  hoa_bylaws_on_hand                  boolean,
  doc_sellers_disclosure_on_file      boolean check (doc_sellers_disclosure_on_file),
  doc_lead_paint_on_file              boolean check (doc_lead_paint_on_file),
  doc_disclosure_of_interests_on_file boolean check (doc_disclosure_of_interests_on_file),

  -- Rules that span columns
  constraint concessions_type_and_value_together
    check ((seller_concessions_type is null) = (seller_concessions_value is null)),
  constraint loan_type_needs_new_mortgage
    check (loan_type is null or payment_method = 'new_mortgage'),
  constraint lender_only_for_buyer_side
    check (side = 'buyer' or (lender_name is null and lender_email is null and lender_phone is null)),
  constraint seller_commission_only_for_seller_side
    check (side = 'seller' or seller_commission_rate is null),
  constraint home_insurance_true_or_null
    check (home_insurance_in),
  constraint buyer_docs_only_for_buyer_side
    check (side = 'buyer' or home_insurance_in is null),
  constraint seller_docs_only_for_seller_side
    check (side = 'seller' or (
      doc_sellers_disclosure_on_file is null
      and doc_lead_paint_on_file is null
      and doc_disclosure_of_interests_on_file is null
    )),
  constraint hoa_amount_only_for_seller_side
    check (side = 'seller' or hoa_amount is null),
  constraint lockbox_code_only_for_combination_lock
    check (lockbox_code is null or lockbox_type = 'combination_lock')
);

create table public.key_dates (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- CASCADE: deleting a deal also deletes its dates
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  kind           text not null,
  label          text, -- custom name, mainly for kind = 'other'
  due_date       date not null,
  due_time       time, -- e.g. offer expiration at 5:00 PM
  completed_at   timestamptz, -- null = open; a timestamp = done, and when
  notes          text,
  created_at     timestamptz not null default now(),
  constraint key_dates_kind_check check (kind in (
    'buyer_agency_start',
    'buyer_agency_end',
    'listing_contract_start',
    'listing_contract_expires',
    'list_date',
    'purchase_agreement_created',
    'pending_date',
    'emd_deadline',
    'inspection_deadline',
    'financing_deadline',
    'appraisal_deadline',
    'offer_expiration',
    'walkthrough',
    'closing',
    'hoa_due',
    'buying_anniversary',
    'other'
  ))
);

-- Not used yet: file storage comes after V1. Kept so the schema matches dev.
create table public.documents (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- RESTRICT: don't orphan stored files by deleting the deal
  transaction_id   uuid not null references public.transactions (id) on delete restrict,
  storage_path     text not null,
  file_name        text not null,
  doc_type         text not null default 'other'
                   check (doc_type in ('purchase_agreement', 'inspection_report', 'disclosure', 'other')),
  summary          text,
  summary_source   text check (summary_source in ('manual', 'ai')),
  summary_reviewed boolean not null default false,
  uploaded_at      timestamptz not null default now()
);

-- Not used yet. Kept so the schema matches dev.
create table public.notes (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id      uuid not null references public.clients (id) on delete cascade,
  transaction_id uuid references public.transactions (id) on delete cascade,
  body           text not null,
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. Indexes
-- ---------------------------------------------------------------------------
create index key_dates_owner_due_idx on public.key_dates (owner_id, due_date) where completed_at is null;
create index key_dates_transaction_idx on public.key_dates (transaction_id);
create index transactions_client_idx on public.transactions (client_id);
create index documents_transaction_idx on public.documents (transaction_id);
create index notes_client_idx on public.notes (client_id, created_at desc);

-- One date per kind per deal ('other' may repeat). update_transaction()'s
-- ON CONFLICT depends on this index.
create unique index key_dates_one_per_kind
  on public.key_dates (transaction_id, kind)
  where kind <> 'other';

-- ---------------------------------------------------------------------------
-- 3. Row-level security
-- A row gets through only if a PERMISSIVE policy passes AND every RESTRICTIVE
-- policy passes. So: her rows only, and only after MFA (aal2).
-- No policy for anon at all, so logged-out requests see zero rows.
-- (select auth.uid()) is evaluated once per query, not once per row.
-- ---------------------------------------------------------------------------
alter table public.clients      enable row level security;
alter table public.transactions enable row level security;
alter table public.key_dates    enable row level security;
alter table public.documents    enable row level security;
alter table public.notes        enable row level security;

create policy "owner full access" on public.clients for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner full access" on public.transactions for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner full access" on public.key_dates for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner full access" on public.documents for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner full access" on public.notes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- No WITH CHECK: Postgres reuses USING, so writes need aal2 too
create policy "require mfa" on public.clients as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2');
create policy "require mfa" on public.transactions as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2');
create policy "require mfa" on public.key_dates as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2');
create policy "require mfa" on public.documents as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2');
create policy "require mfa" on public.notes as restrictive for all to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2');

-- ---------------------------------------------------------------------------
-- 4. Grants: least privilege
-- Wipe whatever the project's defaults handed out, then grant exactly what
-- the app uses. TRUNCATE ignores RLS, so nobody but the owner gets it.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;

grant select, insert, update, delete on
  public.clients, public.transactions, public.key_dates, public.documents, public.notes
  to authenticated;

-- Future tables, sequences and functions start with no rights for the app's
-- roles. Every later migration must grant what it needs, as 002-012 did.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Functions (current versions: create_transaction from 007,
--    update_transaction from 012)
-- security invoker: runs as HER, so RLS and the MFA rule still apply.
-- A function is one database transaction: any error and nothing is saved.
-- ---------------------------------------------------------------------------

-- Payload: { client_id | new_client: {full_name, email, phone},
--            transaction: { side, property_address, ...any column },
--            key_dates: [ {kind, due_date, due_time?} ] }
-- With ||, the right side wins: defaults, then the form's data, then the
-- server-controlled values the form must never override.
-- jsonb_populate_record() ignores column defaults, hence status here.
create function public.create_transaction(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_client_id uuid;
  v_transaction_id uuid := gen_random_uuid();
  v_date jsonb;
begin
  if payload->>'client_id' is not null then
    v_client_id := (payload->>'client_id')::uuid;
  else
    insert into clients (full_name, email, phone, kind)
    values (
      payload->'new_client'->>'full_name',
      nullif(payload->'new_client'->>'email', ''),
      nullif(payload->'new_client'->>'phone', ''),
      payload->'transaction'->>'side'
    )
    returning id into v_client_id;
  end if;

  insert into transactions
  select * from jsonb_populate_record(
    null::transactions,
    jsonb_build_object('status', 'active')
      || (payload->'transaction')
      || jsonb_build_object(
           'id', v_transaction_id,
           'owner_id', auth.uid(),
           'client_id', v_client_id,
           'created_at', now()
         )
  );

  for v_date in
    select value from jsonb_array_elements(coalesce(payload->'key_dates', '[]'::jsonb))
  loop
    insert into key_dates (transaction_id, kind, due_date, due_time)
    values (
      v_transaction_id,
      v_date->>'kind',
      (v_date->>'due_date')::date,
      (v_date->>'due_time')::time
    );
  end loop;

  return v_transaction_id;
end;
$$;

-- Payload: { transaction: { column: value, ... }, key_dates: [ {kind, due_date, due_time?} ] }
-- Only the columns sent are changed. %I quotes each key as a column name, so
-- a key can't inject SQL; an unknown key fails and nothing is saved.
create function public.update_transaction(p_id uuid, payload jsonb)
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

-- Functions are executable by PUBLIC by default: logged-in users only
revoke all on function public.create_transaction(jsonb) from public, anon;
revoke all on function public.update_transaction(uuid, jsonb) from public, anon;
grant execute on function public.create_transaction(jsonb) to authenticated;
grant execute on function public.update_transaction(uuid, jsonb) to authenticated;