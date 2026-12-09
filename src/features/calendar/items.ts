/**
 * What the calendar views draw: one CalendarItem per occurrence, from app events and (Phase 1,
 * step "iCloud") external events. Pure functions – the views only lay them out.
 */
import type { Area } from '@/features/areas/repository';
import { matchesMode, type Mode } from '@/features/areas/mode';
import { filmInfo, type FilmInfo } from '@/features/film/logic';
import type { FILM_STATUSES } from '@/shared/models/enums';
import { colors } from '@/shared/theme';
import { addDays, dayOf, startOfDay, wallMinutesInDay, type Day } from '@/shared/utils/wallTime';

import type { AppEvent } from './eventsRepository';
import { expandEvent } from './recurrence';

export type CalendarItem = {
  /** Unique per occurrence. */
  key: string;
  source: 'app' | 'icloud';
  /** App events: events.id; iCloud: external_key. */
  ref: string;
  /** Rule-generated start of the occurrence (app events: exdate/edit key). */
  originalStart: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  recurring: boolean;
  areaId: string | null;
  color: string;
  locationText: string | null;
  filmStatus: (typeof FILM_STATUSES)[number] | null;
  /** Call, wrap and shoot day of this occurrence (film module), null without film data. */
  film: FilmInfo | null;
  /** Template the appointment was created from (habit link, §13.4). */
  templateId: string | null;
  /** iCloud events on the PC (mirror): shown, but not editable. */
  readOnly: boolean;
};

/** Color for items without an area (unassigned iCloud calendar). */
export const UNASSIGNED_COLOR = colors.textMuted;

export function compareItems(a: CalendarItem, b: CalendarItem): number {
  return (
    Number(b.allDay) - Number(a.allDay) ||
    a.start.getTime() - b.start.getTime() ||
    b.end.getTime() - a.end.getTime() ||
    a.title.localeCompare(b.title, 'de') ||
    a.key.localeCompare(b.key)
  );
}

/** Expands app events into items, filtered by mode via the area scope. */
export function appEventItems(
  events: AppEvent[],
  areas: Map<string, Area>,
  range: { start: Date; end: Date },
  mode: Mode,
): CalendarItem[] {
  const items: CalendarItem[] = [];
  for (const event of events) {
    const area = areas.get(event.area_id);
    if (!matchesMode(area?.scope ?? null, mode)) continue;
    for (const occ of expandEvent(event, range)) {
      items.push({
        key: `app:${event.id}|${occ.originalStart}`,
        source: 'app',
        ref: event.id,
        originalStart: occ.originalStart,
        title: event.title,
        start: occ.start,
        end: occ.end,
        allDay: event.all_day,
        recurring: occ.recurring,
        areaId: event.area_id,
        color: area?.color ?? UNASSIGNED_COLOR,
        locationText: event.location_text,
        filmStatus: event.film_status,
        film: filmInfo(event, event.start_at, occ.start),
        templateId: event.template_id,
        readOnly: false,
      });
    }
  }
  return items.sort(compareItems);
}

/** Does the item cover any part of the local day? */
export function coversDay(item: CalendarItem, day: Day): boolean {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = startOfDay(addDays(day, 1)).getTime();
  const start = item.start.getTime();
  const end = item.end.getTime();
  if (end <= start) return start >= dayStart && start < dayEnd;
  return start < dayEnd && end > dayStart;
}

/** Items per day for the given days (all-day and multi-day items appear on every covered day). */
export function itemsByDay(items: CalendarItem[], days: Day[]): Map<Day, CalendarItem[]> {
  const map = new Map<Day, CalendarItem[]>(days.map((d) => [d, []]));
  for (const item of items) {
    for (const day of days) {
      if (coversDay(item, day)) map.get(day)?.push(item);
    }
  }
  return map;
}

/** Vertical extent of a timed item inside one day column, in minutes [0, 1440]. */
export function minutesInDay(item: CalendarItem, day: Day): { startMin: number; endMin: number } {
  const startMin = Math.max(0, wallMinutesInDay(item.start, day));
  const endMin = Math.min(24 * 60, wallMinutesInDay(item.end, day));
  return { startMin, endMin: Math.max(endMin, startMin) };
}

/** Timed items that should be drawn in the grid; all-day and ≥ 24 h items go to the all-day row. */
export function isAllDayRow(item: CalendarItem): boolean {
  return item.allDay || item.end.getTime() - item.start.getTime() >= 24 * 60 * 60 * 1000;
}

const timeFormat = new Intl.DateTimeFormat('de-DE', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Berlin',
});

export function formatTime(date: Date): string {
  return timeFormat.format(date);
}

/** "07:00–09:30", "ganztägig", or for multi-day items the part relevant to the day. */
export function timeLabel(item: CalendarItem, day?: Day): string {
  if (item.allDay) return 'ganztägig';
  if (day !== undefined && dayOf(item.start) !== day) {
    return dayOf(item.end) === day ? `bis ${formatTime(item.end)}` : 'ganztägig';
  }
  return `${formatTime(item.start)}–${formatTime(item.end)}`;
}
