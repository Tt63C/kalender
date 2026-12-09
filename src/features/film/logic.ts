/**
 * Film module rules (PROMPT.md §7.14). Call and wrap are stored as instants of the event's first
 * occurrence; every other occurrence keeps the same distance to its own start.
 */
import type { FILM_STATUSES } from '@/shared/models/enums';
import { addDays, atLocalTime, dayOf, today, type Day } from '@/shared/utils/wallTime';

export type FilmStatus = (typeof FILM_STATUSES)[number];

export type FilmColumns = {
  film_status: FilmStatus | null;
  call_at: string | null;
  wrap_at: string | null;
  shoot_day_no: number | null;
  shoot_day_total: number | null;
};

export type FilmInfo = {
  status: FilmStatus | null;
  callAt: Date | null;
  wrapAt: Date | null;
  shootDayNo: number | null;
  shootDayTotal: number | null;
};

export const FILM_STATUS_LABELS: Record<FilmStatus, string> = {
  fix: 'Fix',
  option_1: '1. Option',
  option_2: '2. Option',
  cancelled: 'Abgesagt',
};

/** Short label on the hatched calendar chips. */
export function optionBadge(status: FilmStatus | null): string | null {
  if (status === 'option_1') return '1. Opt.';
  if (status === 'option_2') return '2. Opt.';
  return null;
}

export function isOption(status: FilmStatus | null): boolean {
  return status === 'option_1' || status === 'option_2';
}

/** "nur Fix": options and cancelled appointments are hidden, everything else stays. */
export function passesOnlyFix(status: FilmStatus | null, onlyFix: boolean): boolean {
  return !onlyFix || status === null || status === 'fix';
}

function shifted(iso: string | null, baseStart: string, occStart: Date): Date | null {
  if (iso === null) return null;
  return new Date(occStart.getTime() + Date.parse(iso) - Date.parse(baseStart));
}

/** Film data of one occurrence, or null when the event has none. */
export function filmInfo(row: FilmColumns, baseStart: string, occStart: Date): FilmInfo | null {
  if (
    row.film_status === null &&
    row.call_at === null &&
    row.wrap_at === null &&
    row.shoot_day_no === null &&
    row.shoot_day_total === null
  ) {
    return null;
  }
  return {
    status: row.film_status,
    callAt: shifted(row.call_at, baseStart, occStart),
    wrapAt: shifted(row.wrap_at, baseStart, occStart),
    shootDayNo: row.shoot_day_no,
    shootDayTotal: row.shoot_day_total,
  };
}

/** Keeps call and wrap at the same distance when the start moves from `oldStart` to `newStart`. */
export function rebaseFilm<T extends Partial<FilmColumns>>(fields: T, oldStart: string, newStart: string): T {
  const delta = Date.parse(newStart) - Date.parse(oldStart);
  if (delta === 0) return fields;
  const move = (iso: string | null | undefined) =>
    iso === null || iso === undefined ? iso : new Date(Date.parse(iso) + delta).toISOString();
  return { ...fields, call_at: move(fields.call_at), wrap_at: move(fields.wrap_at) };
}

export function shootDayLabel(no: number | null, total: number | null): string | null {
  if (no === null) return null;
  return total === null ? `Drehtag ${no}` : `Drehtag ${no}/${total}`;
}

/** Instant of a "HH:MM" call time on the start day. */
export function callInstant(startDay: Day, hours: number, minutes: number): Date {
  return atLocalTime(startDay, hours, minutes);
}

/** Wrap on the end day; a wrap before the call means after midnight (night shoot). */
export function wrapInstant(endDay: Day, hours: number, minutes: number, call: Date | null): Date {
  const wrap = atLocalTime(endDay, hours, minutes);
  return call !== null && wrap.getTime() <= call.getTime()
    ? atLocalTime(addDays(endDay, 1), hours, minutes)
    : wrap;
}

type SlateCandidate = { start: Date; end: Date; film: FilmInfo | null; filmStatus: FilmStatus | null };

/**
 * The shoot day for the slate card on "Heute": today's or tomorrow's first film appointment that is
 * not cancelled and not over (wrap or end in the future); fix before options.
 */
export function slateItem<T extends SlateCandidate>(items: T[], now: Date): T | null {
  const day = today(now);
  const tomorrow = addDays(day, 1);
  const rank = (s: FilmStatus | null) => (s === 'fix' || s === null ? 0 : s === 'option_1' ? 1 : 2);
  const candidates = items.filter((i) => {
    if (i.film === null || i.filmStatus === 'cancelled') return false;
    const d = dayOf(i.film.callAt ?? i.start);
    if (d !== day && d !== tomorrow) return false;
    return (i.film.wrapAt ?? i.end).getTime() > now.getTime();
  });
  candidates.sort(
    (a, b) =>
      dayOf(a.film?.callAt ?? a.start).localeCompare(dayOf(b.film?.callAt ?? b.start)) ||
      rank(a.filmStatus) - rank(b.filmStatus) ||
      (a.film?.callAt ?? a.start).getTime() - (b.film?.callAt ?? b.start).getTime(),
  );
  return candidates[0] ?? null;
}
