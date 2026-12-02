-- 011: township is back, alongside city (Dec 2)
-- Run in the Supabase SQL Editor of the DEV project, after 010 has run.
-- Existing deals keep their city; township starts empty.
alter table transactions add column township text;