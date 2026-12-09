/** Form state of the template editor and its validation (pure). */
import type { Area } from '@/features/areas/repository';
import { parseTime, type TravelMode } from '@/features/calendar/eventForm';
import type { FilmStatus } from '@/features/film/logic';

import { checklistFromText, MAX_DURATION_MIN, type Template, type TemplateInput } from './logic';

export type Draft = {
  title: string;
  areaId: string | null;
  duration: string;
  start: string;
  reminders: number[];
  travelMode: TravelMode | null;
  prep: string;
  filmStatus: FilmStatus | null;
  callBefore: string;
  wrapAfter: string;
  checklist: string;
  habitId: string | null;
};

export function toDraft(t: Template | null, areas: Area[]): Draft {
  return {
    title: t?.title ?? '',
    areaId: t?.area_id ?? areas[0]?.id ?? null,
    duration: String(t?.duration_min ?? 60),
    start: t?.default_start ?? '',
    reminders: (t?.reminders ?? []).map((r) => r.offset_minutes).sort((a, b) => a - b),
    travelMode: t?.travel_mode ?? null,
    prep: t?.prep_minutes == null ? '' : String(t.prep_minutes),
    filmStatus: t?.film_defaults?.film_status ?? null,
    callBefore:
      t?.film_defaults?.call_before_minutes == null ? '' : String(t.film_defaults.call_before_minutes),
    wrapAfter: t?.film_defaults?.wrap_after_minutes == null ? '' : String(t.film_defaults.wrap_after_minutes),
    checklist: (t?.checklist_items ?? []).join('\n'),
    habitId: t?.habit_id ?? null,
  };
}

function optionalMinutes(value: string): number | null | 'invalid' {
  const v = value.trim();
  if (v === '') return null;
  return /^\d{1,5}$/.test(v) ? Number(v) : 'invalid';
}

/** Validated template input, or a German error message. */
export function draftToInput(d: Draft, filmArea: boolean): TemplateInput | string {
  if (d.title.trim() === '') return 'Bitte gib einen Namen ein.';
  if (d.areaId === null) return 'Bitte wähle einen Bereich.';
  const duration = Number(d.duration.trim());
  if (!/^\d+$/.test(d.duration.trim()) || duration < 1 || duration > MAX_DURATION_MIN)
    return 'Dauer: bitte Minuten zwischen 1 und 10080 eingeben.';
  const start = d.start.trim();
  if (start !== '' && parseTime(start) === null)
    return 'Startzeit: bitte eine Uhrzeit wie 08:00 oder leer lassen.';
  const prep = optionalMinutes(d.prep);
  const callBefore = optionalMinutes(d.callBefore);
  const wrapAfter = optionalMinutes(d.wrapAfter);
  if (prep === 'invalid' || callBefore === 'invalid' || wrapAfter === 'invalid')
    return 'Bitte Minuten als Zahl eingeben.';
  const film =
    filmArea && (d.filmStatus !== null || callBefore !== null || wrapAfter !== null)
      ? { film_status: d.filmStatus, call_before_minutes: callBefore, wrap_after_minutes: wrapAfter }
      : null;
  return {
    area_id: d.areaId,
    title: d.title.trim(),
    duration_min: duration,
    default_start: start === '' ? null : start.padStart(5, '0'),
    reminders: d.reminders.map((offset_minutes) => ({ offset_minutes, kind: 'notification' as const })),
    travel_mode: d.travelMode,
    prep_minutes: prep,
    film_defaults: film,
    checklist_items: checklistFromText(d.checklist),
    habit_id: d.habitId,
  };
}
