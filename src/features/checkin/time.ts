/**
 * When the evening check-in comes (PROMPT.md §7.5):
 * max(window start, end of today's last appointment + buffer), at most "latest". All values in settings.
 * All-day and cancelled appointments do not count. An appointment that runs past midnight pushes the
 * check-in to "latest".
 */
import { addDays, atLocalTime, startOfDay, type Day } from '@/shared/utils/wallTime';

export type CheckinSettings = {
  enabled: boolean;
  /** 'HH:MM', standard 20:00. */
  window_start: string;
  /** 'HH:MM', standard 23:00. */
  latest: string;
  /** Minutes after the last appointment, standard 30. */
  buffer_minutes: number;
};

export const DEFAULT_CHECKIN_SETTINGS: CheckinSettings = {
  enabled: true,
  window_start: '20:00',
  latest: '23:00',
  buffer_minutes: 30,
};

export type CheckinItem = { start: Date; end: Date; allDay: boolean; cancelled: boolean };

function at(day: Day, time: string): Date {
  const [h, m] = time.split(':').map(Number);
  return atLocalTime(day, h ?? 0, m ?? 0);
}

export function computeCheckinTime(day: Day, items: CheckinItem[], settings: CheckinSettings): Date {
  const windowStart = at(day, settings.window_start);
  const latestRaw = at(day, settings.latest);
  const latest = latestRaw.getTime() < windowStart.getTime() ? windowStart : latestRaw;
  const dayStart = startOfDay(day).getTime();
  const dayEnd = startOfDay(addDays(day, 1)).getTime();

  let lastEnd = Number.NEGATIVE_INFINITY;
  for (const item of items) {
    if (item.allDay || item.cancelled) continue;
    if (item.start.getTime() >= dayEnd || item.end.getTime() <= dayStart) continue;
    lastEnd = Math.max(lastEnd, item.end.getTime());
  }
  const afterLast = lastEnd + settings.buffer_minutes * 60_000;
  const time = Math.min(Math.max(windowStart.getTime(), afterLast), latest.getTime());
  // Whole minutes, rounded up (notifications at :00 seconds).
  return new Date(Math.ceil(time / 60_000) * 60_000);
}
