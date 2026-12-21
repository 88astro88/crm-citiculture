set search_path to prova;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'prova' loop
    execute format('alter function %s set search_path = prova, public', f.sig);
  end loop; end $$;
grant usage on schema prova to authenticated; grant select, insert, update, delete on all tables in schema prova to authenticated;
grant usage, select on all sequences in schema prova to authenticated; grant execute on all functions in schema prova to authenticated;
revoke execute on function crm_api_accesso(text) from authenticated;
