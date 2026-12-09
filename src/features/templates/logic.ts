/** Templates (PROMPT.md §13.4): pure conversion between templates and the event form. */
import {
  newEventForm,
  nextFullHour,
  parseTime,
  type EventFormState,
  type EventFields,
} from '@/features/calendar/eventForm';
import type { Row } from '@/data/types';
import { atLocalTime, dayOf, timeOf, type Day } from '@/shared/utils/wallTime';

export type Template = Row<'templates'>;

export type TemplateInput = Pick<
  Template,
  | 'area_id'
  | 'title'
  | 'duration_min'
  | 'default_start'
  | 'reminders'
  | 'travel_mode'
  | 'prep_minutes'
  | 'film_defaults'
  | 'checklist_items'
  | 'habit_id'
>;

export const TEMPLATE_TITLE_MAX = 200;
export const MAX_DURATION_MIN = 10080;
const DEFAULT_DURATION_MIN = 60;

function minutesBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 60_000);
}

/** "Als Vorlage speichern": a template from validated event fields. */
export function templateFromEvent(
  fields: EventFields,
  areaId: string,
  reminders: number[],
  checklist: string[],
): TemplateInput {
  const duration = Math.min(MAX_DURATION_MIN, Math.max(1, minutesBetween(fields.start_at, fields.end_at)));
  const film =
    (fields.film_status ?? null) === null &&
    (fields.call_at ?? null) === null &&
    (fields.wrap_at ?? null) === null
      ? null
      : {
          film_status: fields.film_status ?? null,
          call_before_minutes:
            fields.call_at == null ? null : Math.max(0, minutesBetween(fields.call_at, fields.start_at)),
          wrap_after_minutes:
            fields.wrap_at == null ? null : Math.max(0, minutesBetween(fields.start_at, fields.wrap_at)),
        };
  return {
    area_id: areaId,
    title: fields.title.slice(0, TEMPLATE_TITLE_MAX),
    duration_min: fields.all_day ? Math.max(duration, 1440) : duration,
    default_start: fields.all_day ? null : timeOf(new Date(fields.start_at)),
    reminders: reminders.map((offset_minutes) => ({ offset_minutes, kind: 'notification' as const })),
    travel_mode: fields.travel_mode,
    prep_minutes: fields.prep_minutes,
    film_defaults: film,
    checklist_items: checklist.map((c) => c.trim()).filter((c) => c !== ''),
    habit_id: null,
  };
}

/**
 * The event form for a new appointment from a template: on `day` at the template's start time (or the
 * next full hour), with its duration, travel, preparation, reminders and film defaults.
 */
export function formFromTemplate(template: TemplateInput, day: Day | null, now: Date): EventFormState {
  const fallback = nextFullHour(now);
  const startDay = day ?? dayOf(fallback);
  const clock = template.default_start === null ? null : parseTime(template.default_start);
  const allDay =
    template.default_start === null && template.duration_min >= 1440 && template.duration_min % 1440 === 0;
  const start = allDay
    ? atLocalTime(startDay, 0, 0)
    : clock !== null
      ? atLocalTime(startDay, clock.hours, clock.minutes)
      : atLocalTime(startDay, Number(timeOf(fallback).slice(0, 2)), 0);
  const form = newEventForm({
    start,
    allDay,
    areaId: template.area_id,
    title: template.title,
    reminders: template.reminders.map((r) => r.offset_minutes).sort((a, b) => a - b),
  });
  const end = new Date(start.getTime() + (template.duration_min || DEFAULT_DURATION_MIN) * 60_000);
  const film = template.film_defaults;
  return {
    ...form,
    endDay: allDay ? dayOf(new Date(end.getTime() - 1)) : dayOf(end),
    endTime: allDay ? form.endTime : timeOf(end),
    travelMode: template.travel_mode,
    prepMinutes: template.prep_minutes === null ? '' : String(template.prep_minutes),
    filmStatus: film?.film_status ?? null,
    callTime:
      film?.call_before_minutes == null || allDay
        ? ''
        : timeOf(new Date(start.getTime() - film.call_before_minutes * 60_000)),
    wrapTime:
      film?.wrap_after_minutes == null || allDay
        ? ''
        : timeOf(new Date(start.getTime() + film.wrap_after_minutes * 60_000)),
  };
}

/** Lines of a text area → checklist items (empty lines dropped). */
export function checklistFromText(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.replace(/^\s*(?:[-*•]|\[\s?\])\s*/, '').trim())
    .filter((l) => l !== '');
}

type HabitCandidate = { end: Date; templateId: string | null; filmStatus: string | null };

/**
 * Habits to tick: for every appointment from a template with a linked habit that ended within the last
 * `days` days (not cancelled), the habit on the appointment's last day.
 */
export function habitTicks(
  items: (HabitCandidate & { start: Date })[],
  templates: Map<string, Pick<Template, 'habit_id'>>,
  now: Date,
  days = 2,
): { habitId: string; day: Day }[] {
  const since = now.getTime() - days * 86_400_000;
  const ticks = new Map<string, { habitId: string; day: Day }>();
  for (const item of items) {
    if (item.templateId === null || item.filmStatus === 'cancelled') continue;
    const habitId = templates.get(item.templateId)?.habit_id ?? null;
    if (habitId === null) continue;
    const end = item.end.getTime();
    if (end > now.getTime() || end < since) continue;
    const day = dayOf(new Date(Math.max(item.start.getTime(), end - 1)));
    ticks.set(`${habitId}|${day}`, { habitId, day });
  }
  return [...ticks.values()];
}
