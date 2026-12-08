-- Phase 1, sync engine (PROMPT.md §6 "endgültig entfernen nach 30 Tagen").
-- The iPhone calls purge_deleted() at most once a day. It removes the caller's rows that were
-- soft-deleted more than 30 days ago, in every public table with user_id and deleted_at – tables of
-- later migrations are included automatically. Runs with the caller's rights: RLS limits it to
-- the caller's own rows.

create or replace function public.purge_deleted()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target text;
begin
  for target in
    select c.table_name
    from information_schema.columns c
    join information_schema.columns u
      on u.table_schema = c.table_schema and u.table_name = c.table_name and u.column_name = 'user_id'
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'deleted_at'
    order by c.table_name
  loop
    execute format(
      'delete from public.%I where user_id = (select auth.uid()) and deleted_at < now() - interval ''30 days''',
      target
    );
  end loop;
end;
$$;

revoke all on function public.purge_deleted() from public;
revoke all on function public.purge_deleted() from anon;
grant execute on function public.purge_deleted() to authenticated;
