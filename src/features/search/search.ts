/** Turns search hits into grouped results (PROMPT.md §13.7). */
import { externalItems, type ExternalOccurrence } from '@/features/calendar/externalItems';
import type { AppEvent } from '@/features/calendar/eventsRepository';
import { appEventItems, type CalendarItem } from '@/features/calendar/items';
import type { Area } from '@/features/areas/repository';
import { parseExternalKey } from '@/features/ical/externalKey';
import type { CalendarMapping, ExternalMeta } from '@/features/ical/repository';
import { itemUrl } from '@/features/reminders/planner';

import { matchesAll, oneSeriesEach, SEARCH_LIMIT, type SearchResult } from './query';

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/** −1/+1 year around now (§13.7). */
export function searchWindow(now: Date): { start: Date; end: Date } {
  return { start: new Date(now.getTime() - YEAR_MS), end: new Date(now.getTime() + YEAR_MS) };
}

function toResult(item: CalendarItem, group: SearchResult['group']): SearchResult {
  return {
    key: `${group}:${item.key}`,
    group,
    title: item.title === '' ? 'Ohne Titel' : item.title,
    location: item.locationText,
    start: item.start,
    end: item.end,
    allDay: item.allDay,
    recurring: item.recurring,
    color: item.color,
    url: itemUrl(item),
  };
}

export type SearchContext = {
  areas: Area[];
  mappings: CalendarMapping[];
  meta: ExternalMeta[];
  now: Date;
};

export function buildResults(
  text: string,
  events: AppEvent[],
  icloud: ExternalOccurrence[],
  context: SearchContext,
): SearchResult[] {
  const range = searchWindow(context.now);
  const areas = new Map(context.areas.map((a) => [a.id, a]));
  const app = oneSeriesEach(appEventItems(events, areas, range, 'all'), (i) => i.ref, context.now)
    .slice(0, SEARCH_LIMIT)
    .map((i) => toResult(i, 'events'));
  const external = externalItems(
    icloud.filter((o) => matchesAll([o.title, o.locationText], text)),
    {
      meta: new Map(context.meta.map((m) => [m.external_key, m])),
      mappings: context.mappings,
      areas,
      mode: 'all',
      readOnly: false,
    },
  );
  const ical = oneSeriesEach(external, (i) => parseExternalKey(i.ref).externalId, context.now)
    .slice(0, SEARCH_LIMIT)
    .map((i) => toResult(i, 'icloud'));
  return [...app, ...ical];
}
