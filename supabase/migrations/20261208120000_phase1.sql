-- Phase 1 additions (PROMPT.md §13.2, §13.6, §13.12).
-- New columns and tables only via new migrations; 20261207120000_init.sql stays unchanged.

-- ---------------------------------------------------------------------------
-- Means of travel per appointment (§13.12). null = use the default from settings.
-- ---------------------------------------------------------------------------

alter table public.events
  add column travel_mode text check (travel_mode in ('car', 'transit', 'bike', 'walk'));

alter table public.external_event_meta
  add column travel_mode text check (travel_mode in ('car', 'transit', 'bike', 'walk'));

-- ---------------------------------------------------------------------------
-- Inbox (§13.2). area_id is set by "swipe right → assign area".
-- ---------------------------------------------------------------------------

create table public.inbox_items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  text text not null check (length(text) between 1 and 2000),
  source text not null default 'app' check (source in ('app', 'shortcut', 'web')),
  area_id uuid,
  processed_at timestamptz
);
select private.setup_synced_table('public.inbox_items');

-- ---------------------------------------------------------------------------
-- Snapshots of deleted iCloud events (§13.6): EventKit deletes are final, so the iPhone
-- stores everything needed to recreate the event before deleting it.
-- ---------------------------------------------------------------------------

create table public.trash_external (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object')
);
select private.setup_synced_table('public.trash_external');

-- ---------------------------------------------------------------------------
-- Last-write-wins on the server (PROMPT.md §6).
-- The iPhone pushes dirty rows with a plain upsert. Without this guard a stale offline edit would
-- overwrite a newer edit made on the PC. An update whose updated_at is older than the stored row is
-- skipped silently (BEFORE trigger returns null); the client then receives the newer row on pull.
-- Trigger name sorts before "set_server_updated_at", so a skipped update does not bump the cursor.
-- Every synced table gets the guard; later migrations call private.add_lww_guard for new tables.
-- ---------------------------------------------------------------------------

create or replace function private.keep_newer_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.updated_at < old.updated_at then
    return null;
  end if;
  return new;
end;
$$;

create or replace function private.add_lww_guard(target regclass)
returns void
language plpgsql
set search_path = ''
as $$
begin
  execute format(
    'create trigger keep_newer_row before update on %s for each row execute function private.keep_newer_row()',
    target);
end;
$$;

do $$
declare
  t record;
begin
  for t in
    select c.oid::regclass as rel
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
  loop
    perform private.add_lww_guard(t.rel);
  end loop;
end;
$$;
