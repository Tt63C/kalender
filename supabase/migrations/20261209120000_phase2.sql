-- Phase 2 additions (PROMPT.md §13.4 templates, §13.5 packing lists).
-- New columns and tables only via new migrations; earlier files stay unchanged.

-- ---------------------------------------------------------------------------
-- Templates (§13.4). No templates are shipped; the user creates them.
-- reminders: [{"offset_minutes": 15, "kind": "notification"}, …]
-- film_defaults: {"film_status": "option_1", "call_offset_minutes": 60, …} (shape in src/features/templates)
-- checklist_items: packing list texts, copied into a fresh list for every event made from the template.
-- ---------------------------------------------------------------------------

create table public.templates (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  server_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  area_id uuid not null,
  title text not null check (length(title) between 1 and 200),
  duration_min integer not null check (duration_min between 1 and 10080),
  default_start text check (default_start ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  reminders jsonb not null default '[]' check (jsonb_typeof(reminders) = 'array'),
  travel_mode text check (travel_mode in ('car', 'transit', 'bike', 'walk')),
  prep_minutes integer check (prep_minutes >= 0),
  film_defaults jsonb check (film_defaults is null or jsonb_typeof(film_defaults) = 'object'),
  checklist_items jsonb not null default '[]' check (jsonb_typeof(checklist_items) = 'array'),
  habit_id uuid
);
select private.setup_synced_table('public.templates');
select private.add_lww_guard('public.templates');

alter table public.events add column template_id uuid;
alter table public.external_event_meta add column template_id uuid;

-- ---------------------------------------------------------------------------
-- Packing lists (§13.5): a list can belong to one event or iCloud event.
-- ---------------------------------------------------------------------------

alter table public.lists
  add column target_type text check (target_type in ('event', 'external_event'));

alter table public.lists add column target_ref text;

alter table public.lists
  add constraint lists_target_pair check ((target_type is null) = (target_ref is null));
