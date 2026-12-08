/**
 * Local SQLite schema (iOS, offline-first). Mirrors supabase/migrations column by column,
 * plus the local-only `_dirty` flag. Property names equal the column names (snake_case) so
 * rows map 1:1 to the zod models in src/shared/models – checked by schema-parity.test.ts.
 *
 * SQLite storage conventions (PROMPT.md §5):
 * - timestamps: ISO 8601 text in UTC
 * - booleans: integer 0/1 (Drizzle mode "boolean")
 * - arrays and JSON: JSON text (Drizzle mode "json")
 */
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import {
  AREA_SCOPES,
  ATTACHMENT_OWNER_TYPES,
  BRIEFING_KINDS,
  EVENT_TARGET_TYPES,
  FILM_STATUSES,
  HABIT_LOG_STATUSES,
  HABIT_SCHEDULE_TYPES,
  INBOX_SOURCES,
  LIST_KINDS,
  NOTE_TARGET_TYPES,
  OCCASIONS,
  OUTFIT_SOURCES,
  REMINDER_KINDS,
  STREAK_MODES,
  TRAVEL_MODES,
  WARDROBE_CATEGORIES,
} from '../shared/models/enums'; // relative: drizzle-kit does not resolve the "@/" alias

/** Fresh column builders for the shared sync columns (builders must not be shared between tables). */
function syncedColumns() {
  return {
    id: text('id').primaryKey(),
    user_id: text('user_id').notNull(),
    created_at: text('created_at').notNull(),
    updated_at: text('updated_at').notNull(),
    // null until the row has been pushed once
    server_updated_at: text('server_updated_at'),
    deleted_at: text('deleted_at'),
    _dirty: integer('_dirty').notNull().default(0),
  };
}

function bool(name: string) {
  return integer(name, { mode: 'boolean' });
}

function stringArray(name: string) {
  return text(name, { mode: 'json' }).$type<string[]>();
}

function filmColumns() {
  return {
    travel_minutes: integer('travel_minutes'),
    prep_minutes: integer('prep_minutes'),
    smart_wake: bool('smart_wake').notNull().default(true),
    film_status: text('film_status', { enum: FILM_STATUSES }),
    call_at: text('call_at'),
    wrap_at: text('wrap_at'),
    shoot_day_no: integer('shoot_day_no'),
    shoot_day_total: integer('shoot_day_total'),
    travel_mode: text('travel_mode', { enum: TRAVEL_MODES }),
    template_id: text('template_id'),
  };
}

export const areas = sqliteTable(
  'areas',
  {
    ...syncedColumns(),
    name: text('name').notNull(),
    color: text('color').notNull(),
    icon: text('icon').notNull(),
    scope: text('scope', { enum: AREA_SCOPES }).notNull(),
    film_enabled: bool('film_enabled').notNull().default(false),
    default_occasion: text('default_occasion', { enum: OCCASIONS }).notNull().default('casual'),
    sort_order: integer('sort_order').notNull().default(0),
    archived: bool('archived').notNull().default(false),
  },
  (t) => [index('areas_dirty_idx').on(t._dirty)],
);

export const events = sqliteTable(
  'events',
  {
    ...syncedColumns(),
    area_id: text('area_id').notNull(),
    title: text('title').notNull(),
    start_at: text('start_at').notNull(),
    end_at: text('end_at').notNull(),
    all_day: bool('all_day').notNull().default(false),
    rrule: text('rrule'),
    exdates: stringArray('exdates').notNull().default([]),
    location_text: text('location_text'),
    notes: text('notes'),
    ...filmColumns(),
    pending_ical_export: bool('pending_ical_export').notNull().default(false),
  },
  (t) => [index('events_start_idx').on(t.start_at), index('events_dirty_idx').on(t._dirty)],
);

export const external_event_meta = sqliteTable(
  'external_event_meta',
  {
    ...syncedColumns(),
    external_key: text('external_key').notNull(),
    area_id: text('area_id'),
    ...filmColumns(),
  },
  (t) => [
    uniqueIndex('external_event_meta_key_idx').on(t.user_id, t.external_key),
    index('external_event_meta_dirty_idx').on(t._dirty),
  ],
);

export const external_event_mirror = sqliteTable(
  'external_event_mirror',
  {
    ...syncedColumns(),
    external_key: text('external_key').notNull(),
    calendar_title: text('calendar_title').notNull(),
    title: text('title').notNull(),
    start_at: text('start_at').notNull(),
    end_at: text('end_at').notNull(),
    all_day: bool('all_day').notNull().default(false),
    location_text: text('location_text'),
    last_seen_at: text('last_seen_at').notNull(),
  },
  (t) => [
    uniqueIndex('external_event_mirror_key_idx').on(t.user_id, t.external_key),
    index('external_event_mirror_dirty_idx').on(t._dirty),
  ],
);

export const calendar_mappings = sqliteTable(
  'calendar_mappings',
  {
    ...syncedColumns(),
    ical_calendar_id: text('ical_calendar_id').notNull(),
    calendar_title: text('calendar_title').notNull(),
    area_id: text('area_id'),
    include: bool('include').notNull().default(true),
    is_write_target: bool('is_write_target').notNull().default(false),
  },
  (t) => [
    uniqueIndex('calendar_mappings_calendar_idx').on(t.user_id, t.ical_calendar_id),
    index('calendar_mappings_dirty_idx').on(t._dirty),
  ],
);

export const reminders = sqliteTable(
  'reminders',
  {
    ...syncedColumns(),
    target_type: text('target_type', { enum: EVENT_TARGET_TYPES }).notNull(),
    target_ref: text('target_ref').notNull(),
    offset_minutes: integer('offset_minutes').notNull(),
    kind: text('kind', { enum: REMINDER_KINDS }).notNull(),
  },
  (t) => [index('reminders_target_idx').on(t.target_ref), index('reminders_dirty_idx').on(t._dirty)],
);

export const people = sqliteTable(
  'people',
  {
    ...syncedColumns(),
    name: text('name').notNull(),
    emails: stringArray('emails').notNull().default([]),
    phones: stringArray('phones').notNull().default([]),
    role: text('role'),
    device_contact_id: text('device_contact_id'),
    notes: text('notes'),
  },
  (t) => [index('people_dirty_idx').on(t._dirty)],
);

export const event_people = sqliteTable(
  'event_people',
  {
    ...syncedColumns(),
    target_type: text('target_type', { enum: EVENT_TARGET_TYPES }).notNull(),
    target_ref: text('target_ref').notNull(),
    person_id: text('person_id').notNull(),
  },
  (t) => [
    index('event_people_target_idx').on(t.target_ref),
    index('event_people_person_idx').on(t.person_id),
    index('event_people_dirty_idx').on(t._dirty),
  ],
);

export const lists = sqliteTable(
  'lists',
  {
    ...syncedColumns(),
    area_id: text('area_id').notNull(),
    title: text('title').notNull(),
    kind: text('kind', { enum: LIST_KINDS }).notNull(),
    sort_order: integer('sort_order').notNull().default(0),
    target_type: text('target_type', { enum: EVENT_TARGET_TYPES }),
    target_ref: text('target_ref'),
  },
  (t) => [index('lists_target_idx').on(t.target_ref), index('lists_dirty_idx').on(t._dirty)],
);

export const list_items = sqliteTable(
  'list_items',
  {
    ...syncedColumns(),
    list_id: text('list_id').notNull(),
    text: text('text').notNull(),
    done: bool('done').notNull().default(false),
    sort_order: integer('sort_order').notNull().default(0),
    due_date: text('due_date'),
  },
  (t) => [index('list_items_list_idx').on(t.list_id), index('list_items_dirty_idx').on(t._dirty)],
);

export const notes = sqliteTable(
  'notes',
  {
    ...syncedColumns(),
    area_id: text('area_id'),
    title: text('title').notNull().default(''),
    body_md: text('body_md').notNull().default(''),
    target_type: text('target_type', { enum: NOTE_TARGET_TYPES }),
    target_ref: text('target_ref'),
  },
  (t) => [index('notes_dirty_idx').on(t._dirty)],
);

export const attachments = sqliteTable(
  'attachments',
  {
    ...syncedColumns(),
    owner_type: text('owner_type', { enum: ATTACHMENT_OWNER_TYPES }).notNull(),
    owner_ref: text('owner_ref').notNull(),
    storage_path: text('storage_path').notNull(),
    file_name: text('file_name').notNull(),
    mime_type: text('mime_type').notNull(),
    size_bytes: integer('size_bytes').notNull(),
    pinned_offline: bool('pinned_offline').notNull().default(false),
  },
  (t) => [index('attachments_owner_idx').on(t.owner_ref), index('attachments_dirty_idx').on(t._dirty)],
);

export const habits = sqliteTable(
  'habits',
  {
    ...syncedColumns(),
    area_id: text('area_id'),
    title: text('title').notNull(),
    icon: text('icon').notNull(),
    color: text('color').notNull(),
    schedule_type: text('schedule_type', { enum: HABIT_SCHEDULE_TYPES }).notNull(),
    weekdays: text('weekdays', { mode: 'json' }).$type<number[]>().notNull().default([]),
    target_per_week: integer('target_per_week'),
    streak_mode: text('streak_mode', { enum: STREAK_MODES }).notNull(),
    freezes_per_week: integer('freezes_per_week').notNull().default(1),
    reminder_time: text('reminder_time'),
    active: bool('active').notNull().default(true),
  },
  (t) => [index('habits_dirty_idx').on(t._dirty)],
);

export const habit_logs = sqliteTable(
  'habit_logs',
  {
    ...syncedColumns(),
    habit_id: text('habit_id').notNull(),
    day: text('day').notNull(),
    status: text('status', { enum: HABIT_LOG_STATUSES }).notNull(),
  },
  (t) => [
    uniqueIndex('habit_logs_habit_day_idx').on(t.habit_id, t.day),
    index('habit_logs_dirty_idx').on(t._dirty),
  ],
);

export const checkins = sqliteTable(
  'checkins',
  {
    ...syncedColumns(),
    day: text('day').notNull(),
    rating: integer('rating'),
    text: text('text'),
  },
  (t) => [uniqueIndex('checkins_day_idx').on(t.user_id, t.day), index('checkins_dirty_idx').on(t._dirty)],
);

export const wardrobe_items = sqliteTable(
  'wardrobe_items',
  {
    ...syncedColumns(),
    name: text('name').notNull(),
    category: text('category', { enum: WARDROBE_CATEGORIES }).notNull(),
    colors: stringArray('colors').notNull().default([]),
    warmth: integer('warmth').notNull(),
    rain_ok: bool('rain_ok').notNull().default(false),
    occasions: text('occasions', { mode: 'json' })
      .$type<(typeof OCCASIONS)[number][]>()
      .notNull()
      .default([]),
    photo_path: text('photo_path'),
    last_worn_at: text('last_worn_at'),
  },
  (t) => [index('wardrobe_items_dirty_idx').on(t._dirty)],
);

export const outfit_logs = sqliteTable(
  'outfit_logs',
  {
    ...syncedColumns(),
    day: text('day').notNull(),
    item_ids: stringArray('item_ids').notNull().default([]),
    source: text('source', { enum: OUTFIT_SOURCES }).notNull(),
  },
  (t) => [index('outfit_logs_dirty_idx').on(t._dirty)],
);

export const briefings = sqliteTable(
  'briefings',
  {
    ...syncedColumns(),
    day: text('day').notNull(),
    kind: text('kind', { enum: BRIEFING_KINDS }).notNull(),
    body_md: text('body_md').notNull(),
    ai_body_md: text('ai_body_md'),
  },
  (t) => [
    uniqueIndex('briefings_day_kind_idx').on(t.user_id, t.day, t.kind),
    index('briefings_dirty_idx').on(t._dirty),
  ],
);

export const settings = sqliteTable(
  'settings',
  {
    ...syncedColumns(),
    key: text('key').notNull(),
    value: text('value', { mode: 'json' }).$type<unknown>().notNull(),
  },
  (t) => [uniqueIndex('settings_key_idx').on(t.user_id, t.key), index('settings_dirty_idx').on(t._dirty)],
);

export const inbox_items = sqliteTable(
  'inbox_items',
  {
    ...syncedColumns(),
    text: text('text').notNull(),
    source: text('source', { enum: INBOX_SOURCES }).notNull().default('app'),
    area_id: text('area_id'),
    processed_at: text('processed_at'),
  },
  (t) => [index('inbox_items_dirty_idx').on(t._dirty)],
);

export const trash_external = sqliteTable(
  'trash_external',
  {
    ...syncedColumns(),
    snapshot: text('snapshot', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
  },
  (t) => [index('trash_external_dirty_idx').on(t._dirty)],
);

export const templates = sqliteTable(
  'templates',
  {
    ...syncedColumns(),
    area_id: text('area_id').notNull(),
    title: text('title').notNull(),
    duration_min: integer('duration_min').notNull(),
    default_start: text('default_start'),
    reminders: text('reminders', { mode: 'json' })
      .$type<{ offset_minutes: number; kind: (typeof REMINDER_KINDS)[number] }[]>()
      .notNull()
      .default([]),
    travel_mode: text('travel_mode', { enum: TRAVEL_MODES }),
    prep_minutes: integer('prep_minutes'),
    film_defaults: text('film_defaults', { mode: 'json' }).$type<Record<string, unknown>>(),
    checklist_items: stringArray('checklist_items').notNull().default([]),
    habit_id: text('habit_id'),
  },
  (t) => [index('templates_dirty_idx').on(t._dirty)],
);

/** All synced tables, keyed by table name (same keys as tableSchemas in src/shared/models). */
export const syncedTables = {
  areas,
  events,
  external_event_meta,
  external_event_mirror,
  calendar_mappings,
  reminders,
  people,
  event_people,
  lists,
  list_items,
  notes,
  attachments,
  habits,
  habit_logs,
  checkins,
  wardrobe_items,
  outfit_logs,
  briefings,
  settings,
  inbox_items,
  trash_external,
  templates,
} as const;

// ---------------------------------------------------------------------------
// Local-only tables (never pushed to Supabase)
// ---------------------------------------------------------------------------

/**
 * Pull cursor per synced table: keyset (server_updated_at, id) of the last pulled row.
 * server_updated_at is kept as the exact server string (microseconds, see docs/DECISIONS.md).
 */
export const sync_state = sqliteTable('sync_state', {
  table_name: text('table_name').primaryKey(),
  cursor_server_updated_at: text('cursor_server_updated_at'),
  cursor_id: text('cursor_id'),
  last_pulled_at: text('last_pulled_at'),
});
