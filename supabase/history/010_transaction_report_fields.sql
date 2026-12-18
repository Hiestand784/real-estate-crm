-- 010: fields for the transaction report (Dec 1)
-- Run in the Supabase SQL Editor of the DEV project, after 009 has run.
-- Ship together with the matching code: the deployed app still sends
-- "township" and no "sale_type" until the new code is live.

-- 1. Township was really being used as the city. Existing values carry over.
alter table transactions rename column township to city;

-- 2. New fields
alter table transactions
  add column seller_concessions_for   text,  -- what the concessions are for
  add column referral_company_address text,
  -- The default fills existing rows. New rows get 'traditional' from the form,
  -- because jsonb_populate_record() ignores column defaults (see 007).
  add column sale_type text not null default 'traditional'
    check (sale_type in ('auction', 'estate', 'lease', 'private_seller', 'reo',
    'short', 'trade_exchange', 'traditional'));