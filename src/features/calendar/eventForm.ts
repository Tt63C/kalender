/**
 * State of the event form and its conversion to an EventInput (pure, tested).
 * Dates are local days, times "HH:MM" in Europe/Berlin; all-day events end at the start of the
 * day after the last day (exclusive end).
 */
import type { TRAVEL_MODES } from '@/shared/models/enums';
import { addDays, atLocalTime, dayOf, diffDays, startOfDay, toWall, type Day } from '@/shared/utils/wallTime';

import type { AppEvent, EventInput } from './eventsRepository';
import { formatRule, parseRule, type RecurrenceSpec } from './recurrence';

export type TravelMode = (typeof TRAVEL_MODES)[number];

export type EventFormState = {
  title: string;
  areaId: string | null;
  allDay: boolean;
  startDay: Day;
  startTime: string;
  endDay: Day;
  endTime: string;
  recurrence: RecurrenceSpec | null;
  location: string;
  notes: string;
  travelMode: TravelMode | null;
  travelMinutes: string;
  prepMinutes: string;
  reminders: number[];
};

export const DEFAULT_DURATION_MIN = 60;

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export function parseTime(value: string): { hours: number; minutes: number } | null {
  const match = TIME.exec(value.trim());
  if (match === null) return null;
  return { hours: Number(match[1]), minutes: Number(match[2]) };
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function timeOf(instant: Date): string {
  const wall = toWall(instant);
  return `${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}`;
}

function instant(day: Day, time: string): Date | null {
  const t = parseTime(time);
  return t === null ? null : atLocalTime(day, t.hours, t.minutes);
}

/** Defaults for a new event starting at `start` (rounded by the caller). */
export function newEventForm(params: {
  start: Date;
  allDay?: boolean;
  areaId: string | null;
  title?: string;
  reminders: number[];
}): EventFormState {
  const end = new Date(params.start.getTime() + DEFAULT_DURATION_MIN * 60_000);
  const startDay = dayOf(params.start);
  return {
    title: params.title ?? '',
    areaId: params.areaId,
    allDay: params.allDay === true,
    startDay,
    startTime: timeOf(params.start),
    endDay: params.allDay === true ? startDay : dayOf(end),
    endTime: timeOf(end),
    recurrence: null,
    location: '',
    notes: '',
    travelMode: null,
    travelMinutes: '',
    prepMinutes: '',
    reminders: params.reminders,
  };
}

/** Form for an existing event, showing the chosen occurrence's times. */
export function eventToForm(
  event: AppEvent,
  occurrence: { start: Date; end: Date },
  reminders: number[],
): EventFormState {
  const lastDay = event.all_day ? addDays(dayOf(occurrence.end), -1) : dayOf(occurrence.end);
  return {
    title: event.title,
    areaId: event.area_id,
    allDay: event.all_day,
    startDay: dayOf(occurrence.start),
    startTime: timeOf(occurrence.start),
    endDay: lastDay < dayOf(occurrence.start) ? dayOf(occurrence.start) : lastDay,
    endTime: timeOf(occurrence.end),
    recurrence: event.rrule === null ? null : parseRule(event.rrule),
    location: event.location_text ?? '',
    notes: event.notes ?? '',
    travelMode: event.travel_mode,
    travelMinutes: event.travel_minutes === null ? '' : String(event.travel_minutes),
    prepMinutes: event.prep_minutes === null ? '' : String(event.prep_minutes),
    reminders,
  };
}

/** Form for an iCloud event: times from EventKit, travel data from the overlay. */
export function externalToForm(params: {
  start: Date;
  end: Date;
  allDay: boolean;
  title: string;
  location: string | null;
  notes: string | null;
  areaId: string | null;
  travelMode: TravelMode | null;
  travelMinutes: number | null;
  prepMinutes: number | null;
  reminders: number[];
}): EventFormState {
  const lastDay = params.allDay ? addDays(dayOf(params.end), -1) : dayOf(params.end);
  const startDay = dayOf(params.start);
  return {
    title: params.title,
    areaId: params.areaId,
    allDay: params.allDay,
    startDay,
    startTime: timeOf(params.start),
    endDay: lastDay < startDay ? startDay : lastDay,
    endTime: timeOf(params.end),
    recurrence: null,
    location: params.location ?? '',
    notes: params.notes ?? '',
    travelMode: params.travelMode,
    travelMinutes: params.travelMinutes === null ? '' : String(params.travelMinutes),
    prepMinutes: params.prepMinutes === null ? '' : String(params.prepMinutes),
    reminders: params.reminders,
  };
}

/** Moving the start keeps the duration (like every calendar app). */
export function withStart(state: EventFormState, startDay: Day, startTime: string): EventFormState {
  const oldStart = state.allDay ? startOfDay(state.startDay) : instant(state.startDay, state.startTime);
  const oldEnd = state.allDay ? startOfDay(state.endDay) : instant(state.endDay, state.endTime);
  const newStart = state.allDay ? startOfDay(startDay) : instant(startDay, startTime);
  if (oldStart === null || oldEnd === null || newStart === null) return { ...state, startDay, startTime };
  if (state.allDay) {
    return {
      ...state,
      startDay,
      startTime,
      endDay: addDays(startDay, diffDays(state.startDay, state.endDay)),
    };
  }
  const end = new Date(newStart.getTime() + Math.max(0, oldEnd.getTime() - oldStart.getTime()));
  return { ...state, startDay, startTime, endDay: dayOf(end), endTime: timeOf(end) };
}

function optionalMinutes(value: string, label: string): number | null | string {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (!/^\d{1,4}$/.test(trimmed)) return `${label}: bitte eine Zahl in Minuten eingeben.`;
  return Number(trimmed);
}

export type EventFields = Omit<EventInput, 'area_id'>;
export type FieldsResult = { ok: true; fields: EventFields } | { ok: false; error: string };
export type FormResult = { ok: true; input: EventInput } | { ok: false; error: string };

/** Validates everything except the area (iCloud events may keep the area of their calendar). */
export function formToFields(state: EventFormState): FieldsResult {
  if (state.title.trim() === '') return { ok: false, error: 'Bitte gib einen Titel ein.' };

  let start: Date | null;
  let end: Date | null;
  if (state.allDay) {
    start = startOfDay(state.startDay);
    end = startOfDay(addDays(state.endDay, 1));
  } else {
    start = instant(state.startDay, state.startTime);
    end = instant(state.endDay, state.endTime);
    if (start === null) return { ok: false, error: 'Beginn: bitte eine Uhrzeit wie 07:30 eingeben.' };
    if (end === null) return { ok: false, error: 'Ende: bitte eine Uhrzeit wie 09:00 eingeben.' };
  }
  if (end.getTime() < start.getTime()) return { ok: false, error: 'Das Ende liegt vor dem Beginn.' };

  const travel = optionalMinutes(state.travelMinutes, 'Fahrzeit');
  if (typeof travel === 'string') return { ok: false, error: travel };
  const prep = optionalMinutes(state.prepMinutes, 'Vorbereitung');
  if (typeof prep === 'string') return { ok: false, error: prep };

  let rrule: string | null = null;
  if (state.recurrence !== null) {
    const r = state.recurrence;
    if (!Number.isInteger(r.interval) || r.interval < 1 || r.interval > 99) {
      return { ok: false, error: 'Wiederholung: Abstand zwischen 1 und 99.' };
    }
    if (r.end.kind === 'count' && (!Number.isInteger(r.end.count) || r.end.count < 1 || r.end.count > 999)) {
      return { ok: false, error: 'Wiederholung: Anzahl zwischen 1 und 999.' };
    }
    if (r.end.kind === 'until' && r.end.until < state.startDay) {
      return { ok: false, error: 'Wiederholung: Das Enddatum liegt vor dem Beginn.' };
    }
    rrule = formatRule(r);
  }

  const location = state.location.trim();
  const notes = state.notes.trim();
  return {
    ok: true,
    fields: {
      title: state.title.trim(),
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      all_day: state.allDay,
      rrule,
      location_text: location === '' ? null : location,
      notes: notes === '' ? null : notes,
      travel_mode: state.travelMode,
      travel_minutes: travel,
      prep_minutes: prep,
    },
  };
}

export function formToInput(state: EventFormState): FormResult {
  const result = formToFields(state);
  if (!result.ok) return result;
  if (state.areaId === null) return { ok: false, error: 'Bitte wähle einen Bereich.' };
  return { ok: true, input: { area_id: state.areaId, ...result.fields } };
}

/** Start time for "new event" without a tapped slot: next full hour. */
export function nextFullHour(now: Date): Date {
  const wall = toWall(now);
  const day = dayOf(now);
  const hour = wall.getUTCHours() + 1;
  return hour >= 24 ? atLocalTime(addDays(day, 1), 0, 0) : atLocalTime(day, hour, 0);
}
