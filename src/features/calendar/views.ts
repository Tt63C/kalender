/**
 * Calendar views (PROMPT.md §7.2): which days a view shows and how it pages.
 */
import {
  addDays,
  addMonths,
  diffDays,
  startOfDay,
  startOfMonth,
  startOfWeek,
  type Day,
} from '@/shared/utils/wallTime';

export const CALENDAR_VIEWS = ['day', '3day', 'week', 'month', 'agenda'] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

/** Default view chosen by the user (Phase 1 plan); the last chosen view is persisted. */
export const DEFAULT_VIEW: CalendarView = 'day';

export const VIEW_LABELS: Record<CalendarView, string> = {
  day: 'Tag',
  '3day': '3 Tage',
  week: 'Woche',
  month: 'Monat',
  agenda: 'Agenda',
};

/** Days loaded at once by the agenda; scrolling further loads the next page. */
export const AGENDA_PAGE_DAYS = 30;

/** Days the view shows for an anchor day. Month: full Monday-based weeks covering the month. */
export function visibleDays(view: CalendarView, anchor: Day): Day[] {
  switch (view) {
    case 'day':
      return [anchor];
    case '3day':
      return [anchor, addDays(anchor, 1), addDays(anchor, 2)];
    case 'week': {
      const monday = startOfWeek(anchor);
      return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
    }
    case 'month': {
      const first = startOfMonth(anchor);
      const gridStart = startOfWeek(first);
      const last = addDays(addMonths(first, 1), -1);
      const weeks = Math.ceil((diffDays(gridStart, last) + 1) / 7);
      return Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
    }
    case 'agenda':
      return Array.from({ length: AGENDA_PAGE_DAYS }, (_, i) => addDays(anchor, i));
  }
}

/** Half-open instant range covering the given days. */
export function rangeOfDays(days: Day[]): { start: Date; end: Date } {
  const first = days[0];
  const last = days[days.length - 1];
  if (first === undefined || last === undefined) throw new Error('No days');
  return { start: startOfDay(first), end: startOfDay(addDays(last, 1)) };
}

/** Anchor of the previous (-1) or next (+1) page. */
export function shiftAnchor(view: CalendarView, anchor: Day, direction: 1 | -1): Day {
  switch (view) {
    case 'day':
      return addDays(anchor, direction);
    case '3day':
      return addDays(anchor, 3 * direction);
    case 'week':
      return addDays(startOfWeek(anchor), 7 * direction);
    case 'month':
      return addMonths(startOfMonth(anchor), direction);
    case 'agenda':
      return addDays(anchor, AGENDA_PAGE_DAYS * direction);
  }
}

const monthYear = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayMonth = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const fullDay = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

function asUtc(day: Day): Date {
  return new Date(`${day}T00:00:00Z`);
}

/** Header title, e.g. "Dienstag, 8. Dezember", "7.–13. Dez. 2026", "Dezember 2026". */
export function viewTitle(view: CalendarView, anchor: Day): string {
  const days = visibleDays(view, anchor);
  const first = days[0] as Day;
  const last = days[days.length - 1] as Day;
  switch (view) {
    case 'day':
      return fullDay.format(asUtc(anchor));
    case 'month':
      return monthYear.format(asUtc(anchor));
    default:
      return `${dayMonth.format(asUtc(first))} – ${dayMonth.format(asUtc(last))} ${last.slice(0, 4)}`;
  }
}
