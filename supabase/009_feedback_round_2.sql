-- 009: client feedback round 2 (Nov 30)
-- Run in the Supabase SQL Editor of the DEV project, after 008 has run.
-- create_transaction() and update_transaction() don't change:
-- jsonb_populate_record() picks up new columns automatically.

alter table transactions
  add column hoa_amount       text,  -- free text: "$150/mo", "$600/yr"
  add column referral_company text,
  add column referral_fee     text,  -- free text: "25%", "$1,500"
  add column lockbox_code     text,  -- text, not integer: codes can start with 0
  add constraint hoa_amount_only_for_seller_side
    check (side = 'seller' or hoa_amount is null),
  add constraint lockbox_code_only_for_combination_lock
    check (lockbox_code is null or lockbox_type = 'combination_lock');