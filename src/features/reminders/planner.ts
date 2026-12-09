/**
 * Which local notifications to schedule (PROMPT.md §7.3, §7.6). iOS keeps at most 64 pending local
 * notifications; event and habit reminders share EVENT_NOTIFICATION_BUDGET of them, the rest is reserved
 * (check-in, Smart-Wake fallback, morning/evening – they have priority). Always the next due ones;
 * the plan is recomputed on app start, foreground, after every sync and every change.
 */
import type { CalendarItem } from '@/features/calendar/items';
import { formatTime } from '@/features/calendar/items';
import { parseExternalKey } from '@/features/ical/externalKey';
import { habitRules, type Habit } from '@/features/habits/repository';
import { computeStreak, isDueDay, weeklyProgress, type LogMap } from '@/features/habits/streaks';
import { addDays, atLocalTime, dayOf, startOfWeek, today, type Day } from '@/shared/utils/wallTime';

import type { Reminder } from './repository';

export const IOS_NOTIFICATION_LIMIT = 64;
/** Kept free for Phase 2–4 notifications (Smart Wake, check-in, morning/evening). */
export const RESERVED_NOTIFICATIONS = 14;
export const EVENT_NOTIFICATION_BUDGET = IOS_NOTIFICATION_LIMIT - RESERVED_NOTIFICATIONS;
/** How far ahead occurrences are looked at (covers "1 Tag vorher" and long custom offsets). */
export const PLANNING_HORIZON_DAYS = 60;
/** Identifier prefix of event notifications. */
export const EVENT_NOTIFICATION_PREFIX = 'event|';
/** Identifier prefix of habit reminders: `habit|<habitId>|<day>`. */
export const HABIT_NOTIFICATION_PREFIX = 'habit|';
/** Identifier prefix of the evening check-in: `checkin-YYYY-MM-DD` (PROMPT.md §7.5). */
export const CHECKIN_NOTIFICATION_PREFIX = 'checkin-';
/** Check-ins are planned for today and tomorrow; they use the reserved slots, not the event budget. */
export const CHECKIN_DAYS = 2;
/** Notifications this planner owns; others (later phases) are never touched. */
export const PLANNED_PREFIXES = [
  EVENT_NOTIFICATION_PREFIX,
  HABIT_NOTIFICATION_PREFIX,
  CHECKIN_NOTIFICATION_PREFIX,
] as const;
/**
 * Habit reminders are planned for today and the next two days only, so a handful of habits cannot crowd
 * out event reminders. Opening the app (foreground) plans the following days.
 */
export const HABIT_HORIZON_DAYS = 3;

export function isPlannedIdentifier(identifier: string): boolean {
  return PLANNED_PREFIXES.some((p) => identifier.startsWith(p));
}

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

function habitBody(habit: Habit, logs: LogMap, day: Day): string {
  const streak = computeStreak(habitRules(habit), logs, day);
  if (streak.current === 0) return 'Heute abhaken';
  const unit =
    streak.unit === 'days'
      ? streak.current === 1
        ? 'Tag'
        : 'Tage'
      : streak.current === 1
        ? 'Woche'
        : 'Wochen';
  return `Serie: ${streak.current} ${unit} · heute abhaken`;
}

/**
 * Reminders for active habits with a reminder time, on due days not logged yet (any status) within
 * HABIT_HORIZON_DAYS. "X-mal pro Woche" habits stop reminding once the week's target is reached.
 */
export function planHabitNotifications(
  habits: Habit[],
  logsByHabit: ReadonlyMap<string, LogMap>,
  now: Date,
): PlannedNotification[] {
  const planned: PlannedNotification[] = [];
  const first = today(now);
  for (const habit of habits) {
    if (!habit.active || habit.deleted_at !== null || habit.reminder_time === null) continue;
    const rules = habitRules(habit);
    const logs = logsByHabit.get(habit.id) ?? new Map<Day, never>();
    const [h, m] = habit.reminder_time.split(':').map(Number);
    for (let i = 0; i < HABIT_HORIZON_DAYS; i += 1) {
      const day = addDays(first, i);
      if (day < rules.startDay || !isDueDay(rules, day) || logs.has(day)) continue;
      if (habit.schedule_type === 'times_per_week') {
        const { done, target } = weeklyProgress(rules, logs, day);
        if (done >= target && startOfWeek(day) === startOfWeek(first)) continue;
      }
      const fireAt = atLocalTime(day, h ?? 0, m ?? 0);
      if (fireAt.getTime() <= now.getTime()) continue;
      planned.push({
        identifier: `${HABIT_NOTIFICATION_PREFIX}${habit.id}|${day}`,
        fireAt,
        title: habit.title,
        body: habitBody(habit, logs, day),
        url: `/habit/${encodeURIComponent(habit.id)}`,
      });
    }
  }
  return planned;
}

export type CheckinPlan = { day: Day; fireAt: Date; done: boolean; openHabits: number };

export function checkinBody(openHabits: number): string {
  if (openHabits === 0) return 'Wie war dein Tag? Kurz bewerten und fertig.';
  return openHabits === 1
    ? 'Wie war dein Tag? 1 Habit ist noch offen.'
    : `Wie war dein Tag? ${openHabits} Habits sind noch offen.`;
}

/** The evening check-in for each planned day that is not done yet and still ahead. */
export function planCheckinNotifications(plans: CheckinPlan[], now: Date): PlannedNotification[] {
  return plans
    .filter((p) => !p.done && p.fireAt.getTime() > now.getTime())
    .map((p) => ({
      identifier: `${CHECKIN_NOTIFICATION_PREFIX}${p.day}`,
      fireAt: p.fireAt,
      title: 'Abend-Check-in',
      body: checkinBody(p.openHabits),
      url: `/checkin?day=${p.day}`,
    }));
}

/** Event and habit notifications together, the next `budget` by time. */
export function mergePlans(
  plans: PlannedNotification[][],
  budget = EVENT_NOTIFICATION_BUDGET,
): PlannedNotification[] {
  return plans
    .flat()
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime() || a.identifier.localeCompare(b.identifier))
    .slice(0, budget);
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
  return mergePlans([planned], budget);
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
  const ours = scheduled.filter((s) => isPlannedIdentifier(s.identifier));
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
