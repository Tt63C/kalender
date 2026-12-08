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
