-- Apply in the Supabase SQL Editor after validating Express with SUPABASE_SECRET_KEY.
-- These KKF tables are accessed through Express. The Data API role service_role
-- keeps the explicit table permissions needed by the backend.
begin;

do $$
declare
  target_table text;
  column_names text;
  owned_sequence text;
begin
  foreach target_table in array array[
    'data_user', 'data_penawaran', 'data_penawaran_layanan', 'data_pengeluaran',
    'data_layanan', 'hasil_penawaran', 'master_aktivasi'
  ] loop
    execute format('alter table public.%I enable row level security', target_table);
    execute format('revoke all privileges on table public.%I from public, anon, authenticated', target_table);

    select string_agg(quote_ident(column_name), ', ')
      into column_names
      from information_schema.columns
     where table_schema = 'public' and table_name = target_table;

    execute format(
      'revoke select (%1$s), insert (%1$s), update (%1$s), references (%1$s) on table public.%2$I from public, anon, authenticated',
      column_names, target_table
    );
    execute format('grant select, insert, update, delete on table public.%I to service_role', target_table);

    for owned_sequence in
      select pg_get_serial_sequence(format('public.%I', target_table), column_name)
        from information_schema.columns
       where table_schema = 'public' and table_name = target_table
    loop
      if owned_sequence is not null then
        execute format('grant usage, select on sequence %s to service_role', owned_sequence);
      end if;
    end loop;
  end loop;
end;
$$;

commit;
