/**
 * Which local notifications to schedule (PROMPT.md §7.3). iOS keeps at most 64 pending local
 * notifications; events get EVENT_NOTIFICATION_BUDGET of them, the rest is reserved for later phases
 * (Smart-Wake fallback, check-in, morning/evening – they have priority). Always the next due ones;
 * the plan is recomputed on app start, after every sync and every change.
 */
import type { CalendarItem } from '@/features/calendar/items';
import { formatTime } from '@/features/calendar/items';
import { parseExternalKey } from '@/features/ical/externalKey';
import { dayOf, today } from '@/shared/utils/wallTime';

import type { Reminder } from './repository';

export const IOS_NOTIFICATION_LIMIT = 64;
/** Kept free for Phase 2–4 notifications (Smart Wake, check-in, morning/evening). */
export const RESERVED_NOTIFICATIONS = 14;
export const EVENT_NOTIFICATION_BUDGET = IOS_NOTIFICATION_LIMIT - RESERVED_NOTIFICATIONS;
/** How far ahead occurrences are looked at (covers "1 Tag vorher" and long custom offsets). */
export const PLANNING_HORIZON_DAYS = 60;
/** Identifier prefix of event notifications – others (later phases) are never touched. */
export const EVENT_NOTIFICATION_PREFIX = 'event|';

export type PlannedNotification = {
  identifier: string;
  fireAt: Date;
  title: string;
  body: string;
  /** Deep link (expo-router path) opened when the notification is tapped. */
  url: string;
};

/** Reminders of an item: app events by event id, iCloud events by external id (whole series). */
function remindersOf(item: CalendarItem, byTarget: Map<string, number[]>): number[] {
  if (item.source === 'app') return byTarget.get(`event|${item.ref}`) ?? [];
  return byTarget.get(`external_event|${parseExternalKey(item.ref).externalId}`) ?? [];
}

export function itemUrl(item: CalendarItem): string {
  if (item.source === 'app') {
    return `/event/${encodeURIComponent(item.ref)}?start=${encodeURIComponent(item.originalStart)}`;
  }
  return `/external/${encodeURIComponent(item.ref)}`;
}

function leadText(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'Jetzt';
  if (offsetMinutes < 60) return `In ${offsetMinutes} Minuten`;
  if (offsetMinutes % 1440 === 0) {
    const days = offsetMinutes / 1440;
    return days === 1 ? 'Morgen' : `In ${days} Tagen`;
  }
  if (offsetMinutes % 60 === 0) {
    const hours = offsetMinutes / 60;
    return hours === 1 ? 'In 1 Stunde' : `In ${hours} Stunden`;
  }
  const hours = Math.floor(offsetMinutes / 60);
  return `In ${hours} Std. ${offsetMinutes % 60} Min.`;
}

const dateLabel = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'Europe/Berlin',
});

export function notificationBody(item: CalendarItem, offsetMinutes: number, fireAt: Date): string {
  const when = item.allDay ? 'ganztägig' : `${formatTime(item.start)}–${formatTime(item.end)}`;
  // Name the day when the event is not on the day the notification shows up.
  const day = dayOf(item.start) === today(fireAt) ? '' : `${dateLabel.format(item.start)}, `;
  const place = item.locationText !== null && item.locationText !== '' ? ` · ${item.locationText}` : '';
  return `${leadText(offsetMinutes)} · ${day}${when}${place}`;
}

export function planNotifications(
  items: CalendarItem[],
  reminders: Reminder[],
  now: Date,
  budget = EVENT_NOTIFICATION_BUDGET,
): PlannedNotification[] {
  const byTarget = new Map<string, number[]>();
  for (const r of reminders) {
    if (r.kind !== 'notification' || r.deleted_at !== null) continue;
    const key = `${r.target_type}|${r.target_ref}`;
    byTarget.set(key, [...(byTarget.get(key) ?? []), r.offset_minutes]);
  }

  const planned: PlannedNotification[] = [];
  for (const item of items) {
    if (item.filmStatus === 'cancelled') continue;
    for (const offset of new Set(remindersOf(item, byTarget))) {
      const fireAt = new Date(item.start.getTime() - offset * 60_000);
      if (fireAt.getTime() <= now.getTime()) continue;
      planned.push({
        identifier: `${EVENT_NOTIFICATION_PREFIX}${item.key}|${offset}`,
        fireAt,
        title: item.title === '' ? 'Termin' : item.title,
        body: notificationBody(item, offset, fireAt),
        url: itemUrl(item),
      });
    }
  }
  return planned
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime() || a.identifier.localeCompare(b.identifier))
    .slice(0, budget);
}

/** A scheduled notification as read back from iOS (identifier + what we stored in data). */
export type ScheduledNotification = { identifier: string; signature: string | null };

export function signatureOf(n: PlannedNotification): string {
  return `${n.fireAt.toISOString()}|${n.title}|${n.body}|${n.url}`;
}

/** Minimal changes: cancel what is gone or changed, schedule what is new or changed. */
export function diffSchedule(
  scheduled: ScheduledNotification[],
  planned: PlannedNotification[],
): { cancel: string[]; schedule: PlannedNotification[] } {
  const ours = scheduled.filter((s) => s.identifier.startsWith(EVENT_NOTIFICATION_PREFIX));
  const current = new Map(ours.map((s) => [s.identifier, s.signature]));
  const wanted = new Map(planned.map((p) => [p.identifier, p]));
  const cancel = ours
    .filter((s) => {
      const p = wanted.get(s.identifier);
      return p === undefined || signatureOf(p) !== s.signature;
    })
    .map((s) => s.identifier);
  const schedule = planned.filter((p) => current.get(p.identifier) !== signatureOf(p));
  return { cancel, schedule };
}
