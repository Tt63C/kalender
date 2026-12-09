/**
 * iCloud events as calendar items. The area comes from the overlay (external_event_meta.area_id)
 * or else from the calendar mapping (calendar_mappings.area_id). Pure functions, shared by the
 * EventKit source (iOS) and the mirror source (PC).
 */
import { filmInfo } from '@/features/film/logic';
import type { Area } from '@/features/areas/repository';
import { matchesMode, type Mode } from '@/features/areas/mode';
import type { Row } from '@/data/types';

import { UNASSIGNED_COLOR, type CalendarItem } from './items';

export type ExternalOccurrence = {
  externalKey: string;
  calendarId: string | null;
  calendarTitle: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  recurring: boolean;
  locationText: string | null;
};

export function resolveAreaId(
  occ: ExternalOccurrence,
  meta: Map<string, Row<'external_event_meta'>>,
  mappings: Row<'calendar_mappings'>[],
): string | null {
  const overlay = meta.get(occ.externalKey)?.area_id;
  if (overlay !== null && overlay !== undefined) return overlay;
  const mapping =
    occ.calendarId !== null
      ? mappings.find((m) => m.ical_calendar_id === occ.calendarId)
      : mappings.find((m) => m.calendar_title === occ.calendarTitle);
  return mapping?.area_id ?? null;
}

export function externalItems(
  occurrences: ExternalOccurrence[],
  context: {
    meta: Map<string, Row<'external_event_meta'>>;
    mappings: Row<'calendar_mappings'>[];
    areas: Map<string, Area>;
    mode: Mode;
    readOnly: boolean;
  },
): CalendarItem[] {
  const items: CalendarItem[] = [];
  for (const occ of occurrences) {
    const areaId = resolveAreaId(occ, context.meta, context.mappings);
    const area = areaId === null ? undefined : context.areas.get(areaId);
    if (!matchesMode(area?.scope ?? null, context.mode)) continue;
    const meta = context.meta.get(occ.externalKey);
    items.push({
      key: `ext:${occ.externalKey}`,
      source: 'icloud',
      ref: occ.externalKey,
      originalStart: occ.start.toISOString(),
      title: occ.title,
      start: occ.start,
      end: occ.end,
      allDay: occ.allDay,
      recurring: occ.recurring,
      areaId,
      color: area?.color ?? UNASSIGNED_COLOR,
      locationText: occ.locationText,
      filmStatus: meta?.film_status ?? null,
      // Overlay rows belong to one occurrence: their times are absolute.
      film: meta === undefined ? null : filmInfo(meta, occ.start.toISOString(), occ.start),
      templateId: meta?.template_id ?? null,
      readOnly: context.readOnly,
    });
  }
  return items;
}

export function mirrorOccurrences(rows: Row<'external_event_mirror'>[]): ExternalOccurrence[] {
  return rows.map((r) => ({
    externalKey: r.external_key,
    calendarId: null,
    calendarTitle: r.calendar_title,
    title: r.title,
    start: new Date(r.start_at),
    end: new Date(r.end_at),
    allDay: r.all_day,
    recurring: r.external_key.includes('|'),
    locationText: r.location_text,
  }));
}
