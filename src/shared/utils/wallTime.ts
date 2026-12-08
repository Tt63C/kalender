/**
 * Wall-clock helpers for the display time zone (Europe/Berlin).
 *
 * Storage is always UTC. Calendar logic (days, weeks, recurrence) works in *wall time*: a Date
 * whose UTC fields equal the Berlin clock reading. That keeps "every Monday 07:00" at 07:00 across
 * daylight saving changes and lets plain UTC arithmetic (Date.UTC, +days) work on local days.
 */
import { TZDate } from '@date-fns/tz';

import { DISPLAY_TIME_ZONE } from './date';

/** Local calendar day "YYYY-MM-DD" in the display time zone. */
export type Day = string;

const DAY_MS = 24 * 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;

/** Real instant → wall time (UTC fields = Berlin clock). */
export function toWall(instant: Date): Date {
  const t = new TZDate(instant.getTime(), DISPLAY_TIME_ZONE);
  return new Date(
    Date.UTC(
      t.getFullYear(),
      t.getMonth(),
      t.getDate(),
      t.getHours(),
      t.getMinutes(),
      t.getSeconds(),
      t.getMilliseconds(),
    ),
  );
}

/**
 * Wall time → real instant. A wall time inside the spring-forward gap (02:00–03:00) does not exist
 * and is resolved by @date-fns/tz; a wall time in the autumn fold resolves to one of the two instants.
 */
export function fromWall(wall: Date): Date {
  const t = new TZDate(
    wall.getUTCFullYear(),
    wall.getUTCMonth(),
    wall.getUTCDate(),
    wall.getUTCHours(),
    wall.getUTCMinutes(),
    wall.getUTCSeconds(),
    wall.getUTCMilliseconds(),
    DISPLAY_TIME_ZONE,
  );
  return new Date(t.getTime());
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

/** Wall-time Date at 00:00 of a day. */
export function wallMidnight(day: Day): Date {
  const [y, m, d] = parseDay(day);
  return new Date(Date.UTC(y, m - 1, d));
}

function parseDay(day: Day): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (match === null) throw new Error(`Invalid day "${day}"`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Day of a wall-time Date. */
export function wallDay(wall: Date): Day {
  return `${wall.getUTCFullYear()}-${pad(wall.getUTCMonth() + 1)}-${pad(wall.getUTCDate())}`;
}

/** Local day of a real instant. */
export function dayOf(instant: Date): Day {
  return wallDay(toWall(instant));
}

/** Real instant at which a local day starts. */
export function startOfDay(day: Day): Date {
  return fromWall(wallMidnight(day));
}

export function addDays(day: Day, amount: number): Day {
  return wallDay(new Date(wallMidnight(day).getTime() + amount * DAY_MS));
}

/** Same day of month `amount` months later, clamped to the last day of the target month. */
export function addMonths(day: Day, amount: number): Day {
  const [y, m, d] = parseDay(day);
  const target = new Date(Date.UTC(y, m - 1 + amount, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return wallDay(target);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(day: Day): number {
  const js = wallMidnight(day).getUTCDay();
  return js === 0 ? 7 : js;
}

export function startOfWeek(day: Day): Day {
  return addDays(day, 1 - isoWeekday(day));
}

/** "HH:MM" of an instant in the display time zone. */
export function timeOf(instant: Date): string {
  const wall = toWall(instant);
  return `${String(wall.getUTCHours()).padStart(2, '0')}:${String(wall.getUTCMinutes()).padStart(2, '0')}`;
}

/** ISO 8601 week number (weeks start Monday; week 1 holds the year's first Thursday). */
export function isoWeek(day: Day): number {
  const thursday = addDays(day, 4 - isoWeekday(day));
  return Math.floor(diffDays(`${thursday.slice(0, 4)}-01-01`, thursday) / 7) + 1;
}

const WEEKDAY_SHORT = ['MO', 'DI', 'MI', 'DO', 'FR', 'SA', 'SO'] as const;

/** Timecode-style date label, e.g. "DI · 08.12.2026 · KW 50". */
export function timecodeDate(day: Day): string {
  const [y, m, d] = day.split('-');
  return `${WEEKDAY_SHORT[isoWeekday(day) - 1]} · ${d}.${m}.${y} · KW ${isoWeek(day)}`;
}

export function startOfMonth(day: Day): Day {
  return `${day.slice(0, 7)}-01`;
}

/** Whole days from `a` to `b` (positive when b is later). */
export function diffDays(a: Day, b: Day): number {
  return Math.round((wallMidnight(b).getTime() - wallMidnight(a).getTime()) / DAY_MS);
}

export function today(now: Date = new Date()): Day {
  return dayOf(now);
}

/** Minutes since local midnight of `day` (wall clock), may be < 0 or > 1440 outside the day. */
export function wallMinutesInDay(instant: Date, day: Day): number {
  return (toWall(instant).getTime() - wallMidnight(day).getTime()) / MINUTE_MS;
}

/** Real instant for a local day plus "HH:MM". */
export function atLocalTime(day: Day, hours: number, minutes: number): Date {
  return fromWall(new Date(wallMidnight(day).getTime() + (hours * 60 + minutes) * MINUTE_MS));
}
