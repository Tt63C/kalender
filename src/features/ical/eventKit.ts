/**
 * Web: no EventKit. iCloud events reach the PC only through the mirror the iPhone writes
 * (PROMPT.md §7.2). iPhone: eventKit.native.ts.
 */
import type { Row } from '@/data/types';
import type { ExternalOccurrence } from '@/features/calendar/externalItems';

import type { CalendarAccess, DeviceCalendar } from './eventKitTypes';

export const eventKitAvailable = false;

export async function calendarAccess(): Promise<CalendarAccess> {
  return 'unavailable';
}

export async function requestCalendarAccess(): Promise<CalendarAccess> {
  return 'unavailable';
}

export async function listDeviceCalendars(): Promise<DeviceCalendar[]> {
  return [];
}

export async function fetchOccurrences(
  _range: { start: Date; end: Date },
  _mappings: Row<'calendar_mappings'>[],
): Promise<ExternalOccurrence[]> {
  return [];
}

export function onEventKitChange(_listener: () => void): () => void {
  return () => undefined;
}
