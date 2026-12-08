/**
 * JS side of the local Swift module (modules/calendar-ext/ios). Optional: the web build and dev
 * clients built before the module existed get null instead of a crash.
 */
import { requireOptionalNativeModule, type NativeModule } from 'expo';

export type NativeCalendarEvent = {
  externalId: string;
  calendarId: string | null;
  calendarTitle: string;
  editable: boolean;
  title: string;
  startMs: number;
  endMs: number;
  allDay: boolean;
  location: string | null;
  notes: string | null;
  recurring: boolean;
  /** Original start of the occurrence (EventKit occurrenceDate); equals startMs for single events. */
  occurrenceMs: number;
};

export type NativeEventFields = {
  title: string;
  startMs: number;
  /** All-day events: exclusive end (next midnight), like the app stores it. */
  endMs: number;
  allDay: boolean;
  location: string | null;
  notes: string | null;
};

/** New recurring events. Weekdays ISO (1 = Monday); untilMs = last moment of the last day. */
export type NativeRecurrence = {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  weekdays: number[];
  count: number | null;
  untilMs: number | null;
};

export type NativeScope = 'this' | 'following' | 'all';

type CalendarExtEvents = {
  onStoreChanged(): void;
};

declare class CalendarExtModule extends NativeModule<CalendarExtEvents> {
  getEvents(startMs: number, endMs: number, calendarIds: string[] | null): Promise<NativeCalendarEvent[]>;
  getEvent(
    externalId: string,
    occurrenceMs: number | null,
    calendarId: string | null,
  ): Promise<NativeCalendarEvent | null>;
  createEvent(
    calendarId: string,
    fields: NativeEventFields,
    recurrence: NativeRecurrence | null,
  ): Promise<NativeCalendarEvent>;
  updateEvent(
    externalId: string,
    occurrenceMs: number | null,
    calendarId: string | null,
    fields: NativeEventFields,
    scope: NativeScope,
  ): Promise<NativeCalendarEvent>;
  deleteEvent(
    externalId: string,
    occurrenceMs: number | null,
    calendarId: string | null,
    scope: NativeScope,
  ): Promise<void>;
}

export const CalendarExt = requireOptionalNativeModule<CalendarExtModule>('CalendarExt');
