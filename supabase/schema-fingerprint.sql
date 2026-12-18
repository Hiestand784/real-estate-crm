-- Schema fingerprint: run on two projects (e.g. dev and prod) and compare.
-- Same hashes = same columns, constraints, indexes, policies and grants.
-- Different hash = run that part's inner query on both and compare the rows.
-- Names of constraints and primary-key indexes are left out on purpose:
-- tables renamed in 002 kept their old names on dev (cases_pkey...).

select
  -- Columns: name, type, not-null, default
  (select md5(string_agg(format('%s.%s %s %s %s', c.relname, a.attname,
            format_type(a.atttypid, a.atttypmod), a.attnotnull,
            coalesce(pg_get_expr(d.adbin, d.adrelid), '')), ',' order by c.relname, a.attname))
     from pg_attribute a
     join pg_class c on c.oid = a.attrelid
     join pg_namespace n on n.oid = c.relnamespace
     left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where n.nspname = 'public' and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
  ) as columns,

  -- Constraints: checks, keys, foreign keys (definition only)
  (select md5(string_agg(t, ',' order by t)) from (
     select conrelid::regclass || ' ' || pg_get_constraintdef(oid) as t
       from pg_constraint where connamespace = 'public'::regnamespace) x
  ) as constraints,

  -- Indexes not created by a constraint, name stripped
  (select md5(string_agg(t, ',' order by t)) from (
     select regexp_replace(indexdef, 'INDEX \S+ ON', 'INDEX ON') as t
       from pg_indexes i
      where schemaname = 'public'
        and not exists (select 1 from pg_constraint k
                         where k.conindid = (quote_ident(i.schemaname) || '.' || quote_ident(i.indexname))::regclass)) x
  ) as indexes,

  -- RLS policies
  (select md5(string_agg(format('%s %s %s %s %s %s %s', tablename, policyname, permissive,
            roles, cmd, qual, with_check), ',' order by tablename, policyname))
     from pg_policies where schemaname = 'public'
  ) as policies,

  -- Table grants to the app's roles
  (select md5(string_agg(format('%s %s %s', table_name, grantee, privilege_type), ','
            order by table_name, grantee, privilege_type))
     from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon', 'authenticated', 'PUBLIC')
  ) as grants,

  -- Function bodies and settings
  (select md5(string_agg(pg_get_functiondef(p.oid), ',' order by p.proname))
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('create_transaction', 'update_transaction')
  ) as functions;