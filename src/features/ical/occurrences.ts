/**
 * EventKit events (modules/calendar-ext) → ExternalOccurrence, and which calendars are shown.
 * Pure functions, tested without a device.
 */
import type { ExternalOccurrence } from '@/features/calendar/externalItems';
import type { Row } from '@/data/types';
import { addDays, dayOf, startOfDay } from '@/shared/utils/wallTime';

import type { NativeCalendarEvent } from '../../../modules/calendar-ext';

import { externalKey } from './externalKey';

export function toOccurrence(event: NativeCalendarEvent): ExternalOccurrence | null {
  if (event.externalId === '') return null;
  let start = new Date(event.startMs);
  let end = new Date(event.endMs);
  if (event.allDay) {
    // EventKit ends all-day events on the last day (23:59:59); the app uses the next midnight.
    start = startOfDay(dayOf(start));
    end = startOfDay(addDays(dayOf(new Date(Math.max(event.endMs - 1, event.startMs))), 1));
  }
  return {
    externalKey: externalKey(event.externalId, event.recurring, new Date(event.occurrenceMs)),
    calendarId: event.calendarId,
    calendarTitle: event.calendarTitle,
    title: event.title,
    start,
    end,
    allDay: event.allDay,
    recurring: event.recurring,
    locationText: event.location === '' ? null : event.location,
  };
}

/** Calendars without a mapping are shown (unassigned) until the user hides them in the settings. */
export function isCalendarShown(calendarId: string, mappings: Row<'calendar_mappings'>[]): boolean {
  return mappings.find((m) => m.ical_calendar_id === calendarId)?.include ?? true;
}
