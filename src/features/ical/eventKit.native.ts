/**
 * EventKit on the iPhone: permission and calendar list from expo-calendar, events and changes from
 * the local module calendar-ext (PROMPT.md §7.2).
 */
import { EntityTypes, getCalendarPermissions, getCalendars, requestCalendarPermissions } from 'expo-calendar';

import type { Row } from '@/data/types';
import type { ExternalOccurrence } from '@/features/calendar/externalItems';

import { CalendarExt } from '../../../modules/calendar-ext';

import type { CalendarAccess, DeviceCalendar } from './eventKitTypes';
import { isCalendarShown, toOccurrence } from './occurrences';

export const eventKitAvailable = CalendarExt !== null;

export async function calendarAccess(): Promise<CalendarAccess> {
  if (CalendarExt === null) return 'unavailable';
  const response = await getCalendarPermissions();
  if (response.granted) return 'granted';
  return response.canAskAgain ? 'undetermined' : 'denied';
}

export async function requestCalendarAccess(): Promise<CalendarAccess> {
  if (CalendarExt === null) return 'unavailable';
  const response = await requestCalendarPermissions();
  if (response.granted) return 'granted';
  return response.canAskAgain ? 'undetermined' : 'denied';
}

export async function listDeviceCalendars(): Promise<DeviceCalendar[]> {
  const calendars = await getCalendars(EntityTypes.EVENT);
  return calendars
    .map((c) => ({
      id: c.id,
      title: c.title,
      color: c.color ?? null,
      editable: c.allowsModifications,
      source: c.source?.name ?? '',
    }))
    .sort((a, b) => a.source.localeCompare(b.source, 'de') || a.title.localeCompare(b.title, 'de'));
}

/** iCloud occurrences in the range, without hidden calendars. Empty without access. */
export async function fetchOccurrences(
  range: { start: Date; end: Date },
  mappings: Row<'calendar_mappings'>[],
): Promise<ExternalOccurrence[]> {
  if (CalendarExt === null || (await calendarAccess()) !== 'granted') return [];
  const events = await CalendarExt.getEvents(range.start.getTime(), range.end.getTime(), null);
  const out: ExternalOccurrence[] = [];
  for (const event of events) {
    if (event.calendarId !== null && !isCalendarShown(event.calendarId, mappings)) continue;
    const occ = toOccurrence(event);
    if (occ !== null) out.push(occ);
  }
  return out;
}

/** Calls `listener` whenever the EventKit database changes (also changes made in Apple's Kalender app). */
export function onEventKitChange(listener: () => void): () => void {
  if (CalendarExt === null) return () => undefined;
  const subscription = CalendarExt.addListener('onStoreChanged', listener);
  return () => subscription.remove();
}
