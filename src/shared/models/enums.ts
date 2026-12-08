/**
 * Allowed values of enum-like text columns. Shared by the zod models and the Drizzle schema;
 * the Postgres check constraints in supabase/migrations use the same lists.
 */

export const AREA_SCOPES = ['work', 'private'] as const;
export const OCCASIONS = ['casual', 'smart', 'set', 'sport'] as const;
export const FILM_STATUSES = ['fix', 'option_1', 'option_2', 'cancelled'] as const;
export const EVENT_TARGET_TYPES = ['event', 'external_event'] as const;
export const REMINDER_KINDS = ['notification', 'alarm'] as const;
export const LIST_KINDS = ['checklist', 'list'] as const;
export const NOTE_TARGET_TYPES = ['event', 'external_event', 'person'] as const;
export const ATTACHMENT_OWNER_TYPES = ['event', 'external_event', 'area', 'note', 'list'] as const;
export const HABIT_SCHEDULE_TYPES = ['daily', 'weekdays', 'times_per_week'] as const;
export const STREAK_MODES = ['strict', 'freeze', 'weekly_target'] as const;
export const HABIT_LOG_STATUSES = ['done', 'skipped', 'freeze'] as const;
export const WARDROBE_CATEGORIES = ['top', 'bottom', 'outer', 'shoes', 'accessory', 'onepiece'] as const;
export const OUTFIT_SOURCES = ['rule', 'ai', 'manual'] as const;
export const BRIEFING_KINDS = ['morning', 'evening'] as const;
export const TRAVEL_MODES = ['car', 'transit', 'bike', 'walk'] as const;
export const INBOX_SOURCES = ['app', 'shortcut', 'web'] as const;
