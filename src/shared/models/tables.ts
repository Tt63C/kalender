/**
 * zod models for every synced table – the reference shape of a row as it travels between
 * Supabase (JSON) and the app. Keys are the Postgres column names (snake_case) so that rows
 * can be pushed and pulled without renaming. The sync engine validates every pulled row.
 */
import { z } from 'zod';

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
} from './enums';

/** ISO 8601 timestamp with offset, e.g. Supabase's "2026-12-07T12:00:00.123456+00:00". */
export const timestamp = z.iso.datetime({ offset: true });
/** Local calendar day "YYYY-MM-DD". */
export const day = z.iso.date();
export const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
/** "HH:MM", 24h. */
export const clockTime = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/);

const nonNegativeInt = z.int().min(0);

/** Columns shared by every synced table (PROMPT.md §5). */
export const syncedColumns = {
  id: z.uuid(),
  user_id: z.uuid(),
  created_at: timestamp,
  updated_at: timestamp,
  server_updated_at: timestamp,
  deleted_at: timestamp.nullable(),
};

const filmFields = {
  travel_minutes: nonNegativeInt.nullable(),
  prep_minutes: nonNegativeInt.nullable(),
  smart_wake: z.boolean(),
  film_status: z.enum(FILM_STATUSES).nullable(),
  call_at: timestamp.nullable(),
  wrap_at: timestamp.nullable(),
  shoot_day_no: z.int().min(1).nullable(),
  shoot_day_total: z.int().min(1).nullable(),
  travel_mode: z.enum(TRAVEL_MODES).nullable(),
  /** Template the event was made from (§13.4); kept for "Als Vorlage speichern" and habit links. */
  template_id: z.uuid().nullable(),
};

export const areaSchema = z.strictObject({
  ...syncedColumns,
  name: z.string().min(1).max(100),
  color: hexColor,
  icon: z.string().min(1),
  scope: z.enum(AREA_SCOPES),
  film_enabled: z.boolean(),
  default_occasion: z.enum(OCCASIONS),
  sort_order: z.int(),
  archived: z.boolean(),
});

export const eventSchema = z
  .strictObject({
    ...syncedColumns,
    area_id: z.uuid(),
    title: z.string(),
    start_at: timestamp,
    end_at: timestamp,
    all_day: z.boolean(),
    rrule: z.string().nullable(),
    exdates: z.array(z.string()),
    location_text: z.string().nullable(),
    notes: z.string().nullable(),
    ...filmFields,
    pending_ical_export: z.boolean(),
  })
  .refine((e) => Date.parse(e.end_at) >= Date.parse(e.start_at), {
    message: 'end_at must not be before start_at',
    path: ['end_at'],
  });

export const externalEventMetaSchema = z.strictObject({
  ...syncedColumns,
  external_key: z.string().min(1),
  area_id: z.uuid().nullable(),
  ...filmFields,
});

export const externalEventMirrorSchema = z.strictObject({
  ...syncedColumns,
  external_key: z.string().min(1),
  calendar_title: z.string(),
  title: z.string(),
  start_at: timestamp,
  end_at: timestamp,
  all_day: z.boolean(),
  location_text: z.string().nullable(),
  last_seen_at: timestamp,
});

export const calendarMappingSchema = z.strictObject({
  ...syncedColumns,
  ical_calendar_id: z.string().min(1),
  calendar_title: z.string(),
  area_id: z.uuid().nullable(),
  include: z.boolean(),
  is_write_target: z.boolean(),
});

export const reminderSchema = z.strictObject({
  ...syncedColumns,
  target_type: z.enum(EVENT_TARGET_TYPES),
  target_ref: z.string().min(1),
  offset_minutes: nonNegativeInt,
  kind: z.enum(REMINDER_KINDS),
});

export const personSchema = z.strictObject({
  ...syncedColumns,
  name: z.string().min(1),
  emails: z.array(z.string()),
  phones: z.array(z.string()),
  role: z.string().nullable(),
  device_contact_id: z.string().nullable(),
  notes: z.string().nullable(),
});

export const eventPersonSchema = z.strictObject({
  ...syncedColumns,
  target_type: z.enum(EVENT_TARGET_TYPES),
  target_ref: z.string().min(1),
  person_id: z.uuid(),
});

export const listSchema = z
  .strictObject({
    ...syncedColumns,
    area_id: z.uuid(),
    title: z.string(),
    kind: z.enum(LIST_KINDS),
    sort_order: z.int(),
    /** Packing list of one event or iCloud event (§13.5); null for area lists. */
    target_type: z.enum(EVENT_TARGET_TYPES).nullable(),
    target_ref: z.string().min(1).nullable(),
  })
  .refine((l) => (l.target_type === null) === (l.target_ref === null), {
    message: 'target_type and target_ref must be set together',
    path: ['target_ref'],
  });

export const listItemSchema = z.strictObject({
  ...syncedColumns,
  list_id: z.uuid(),
  text: z.string(),
  done: z.boolean(),
  sort_order: z.int(),
  due_date: day.nullable(),
});

export const noteSchema = z
  .strictObject({
    ...syncedColumns,
    area_id: z.uuid().nullable(),
    title: z.string(),
    body_md: z.string(),
    target_type: z.enum(NOTE_TARGET_TYPES).nullable(),
    target_ref: z.string().nullable(),
  })
  .refine((n) => (n.target_type === null) === (n.target_ref === null), {
    message: 'target_type and target_ref must be set together',
    path: ['target_ref'],
  });

export const attachmentSchema = z.strictObject({
  ...syncedColumns,
  owner_type: z.enum(ATTACHMENT_OWNER_TYPES),
  owner_ref: z.string().min(1),
  storage_path: z.string().min(1),
  file_name: z.string().min(1),
  mime_type: z.string().min(1),
  size_bytes: nonNegativeInt,
  pinned_offline: z.boolean(),
});

export const habitSchema = z.strictObject({
  ...syncedColumns,
  area_id: z.uuid().nullable(),
  title: z.string().min(1),
  icon: z.string().min(1),
  color: hexColor,
  schedule_type: z.enum(HABIT_SCHEDULE_TYPES),
  weekdays: z.array(z.int().min(1).max(7)),
  target_per_week: z.int().min(1).max(7).nullable(),
  streak_mode: z.enum(STREAK_MODES),
  freezes_per_week: z.int().min(0).max(7),
  reminder_time: clockTime.nullable(),
  active: z.boolean(),
});

export const habitLogSchema = z.strictObject({
  ...syncedColumns,
  habit_id: z.uuid(),
  day,
  status: z.enum(HABIT_LOG_STATUSES),
});

export const checkinSchema = z.strictObject({
  ...syncedColumns,
  day,
  rating: z.int().min(1).max(5).nullable(),
  text: z.string().nullable(),
});

export const wardrobeItemSchema = z.strictObject({
  ...syncedColumns,
  name: z.string().min(1),
  category: z.enum(WARDROBE_CATEGORIES),
  colors: z.array(z.string()),
  warmth: z.int().min(1).max(5),
  rain_ok: z.boolean(),
  occasions: z.array(z.enum(OCCASIONS)),
  photo_path: z.string().nullable(),
  last_worn_at: timestamp.nullable(),
});

export const outfitLogSchema = z.strictObject({
  ...syncedColumns,
  day,
  item_ids: z.array(z.uuid()),
  source: z.enum(OUTFIT_SOURCES),
});

export const briefingSchema = z.strictObject({
  ...syncedColumns,
  day,
  kind: z.enum(BRIEFING_KINDS),
  body_md: z.string(),
  ai_body_md: z.string().nullable(),
});

export const settingSchema = z.strictObject({
  ...syncedColumns,
  key: z.string().min(1),
  // Any JSON except null: the column is `jsonb not null`.
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.json()), z.record(z.string(), z.json())]),
});

export const inboxItemSchema = z.strictObject({
  ...syncedColumns,
  text: z.string().min(1).max(2000),
  source: z.enum(INBOX_SOURCES),
  area_id: z.uuid().nullable(),
  processed_at: timestamp.nullable(),
});

/** Snapshot of a deleted iCloud event (PROMPT.md §13.6); shape defined in src/features/trash. */
export const trashExternalSchema = z.strictObject({
  ...syncedColumns,
  snapshot: z.record(z.string(), z.json()),
});

export const templateReminderSchema = z.strictObject({
  offset_minutes: nonNegativeInt,
  kind: z.enum(REMINDER_KINDS),
});

/** Film defaults of a template (§13.4); offsets are relative to the event start. */
export const templateFilmDefaultsSchema = z.strictObject({
  film_status: z.enum(FILM_STATUSES).nullable(),
  call_before_minutes: nonNegativeInt.nullable(),
  wrap_after_minutes: nonNegativeInt.nullable(),
});

export const templateSchema = z.strictObject({
  ...syncedColumns,
  area_id: z.uuid(),
  title: z.string().min(1).max(200),
  duration_min: z.int().min(1).max(10080),
  default_start: clockTime.nullable(),
  reminders: z.array(templateReminderSchema),
  travel_mode: z.enum(TRAVEL_MODES).nullable(),
  prep_minutes: nonNegativeInt.nullable(),
  film_defaults: templateFilmDefaultsSchema.nullable(),
  checklist_items: z.array(z.string().min(1)),
  habit_id: z.uuid().nullable(),
});

/** Every synced table with its zod model, keyed by the Postgres table name. */
export const tableSchemas = {
  areas: areaSchema,
  events: eventSchema,
  external_event_meta: externalEventMetaSchema,
  external_event_mirror: externalEventMirrorSchema,
  calendar_mappings: calendarMappingSchema,
  reminders: reminderSchema,
  people: personSchema,
  event_people: eventPersonSchema,
  lists: listSchema,
  list_items: listItemSchema,
  notes: noteSchema,
  attachments: attachmentSchema,
  habits: habitSchema,
  habit_logs: habitLogSchema,
  checkins: checkinSchema,
  wardrobe_items: wardrobeItemSchema,
  outfit_logs: outfitLogSchema,
  briefings: briefingSchema,
  settings: settingSchema,
  inbox_items: inboxItemSchema,
  trash_external: trashExternalSchema,
  templates: templateSchema,
} as const;

export type TableName = keyof typeof tableSchemas;
export const TABLE_NAMES = Object.keys(tableSchemas) as TableName[];

export type Area = z.infer<typeof areaSchema>;
export type Event = z.infer<typeof eventSchema>;
export type ExternalEventMeta = z.infer<typeof externalEventMetaSchema>;
export type ExternalEventMirror = z.infer<typeof externalEventMirrorSchema>;
export type CalendarMapping = z.infer<typeof calendarMappingSchema>;
export type Reminder = z.infer<typeof reminderSchema>;
export type Person = z.infer<typeof personSchema>;
export type EventPerson = z.infer<typeof eventPersonSchema>;
export type List = z.infer<typeof listSchema>;
export type ListItem = z.infer<typeof listItemSchema>;
export type Note = z.infer<typeof noteSchema>;
export type Attachment = z.infer<typeof attachmentSchema>;
export type Habit = z.infer<typeof habitSchema>;
export type HabitLog = z.infer<typeof habitLogSchema>;
export type Checkin = z.infer<typeof checkinSchema>;
export type WardrobeItem = z.infer<typeof wardrobeItemSchema>;
export type OutfitLog = z.infer<typeof outfitLogSchema>;
export type Briefing = z.infer<typeof briefingSchema>;
export type Setting = z.infer<typeof settingSchema>;
export type InboxItem = z.infer<typeof inboxItemSchema>;
export type TrashExternal = z.infer<typeof trashExternalSchema>;
export type Template = z.infer<typeof templateSchema>;
