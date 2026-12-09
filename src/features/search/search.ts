/** Turns search hits into grouped results (PROMPT.md §13.7). */
import { externalItems, type ExternalOccurrence } from '@/features/calendar/externalItems';
import type { AppEvent } from '@/features/calendar/eventsRepository';
import { appEventItems, type CalendarItem } from '@/features/calendar/items';
import type { Area } from '@/features/areas/repository';
import type { Row } from '@/data/types';
import { noteTitle } from '@/features/notes/repository';
import { plainPreview } from '@/shared/markdown/parse';
import { parseExternalKey } from '@/features/ical/externalKey';
import type { CalendarMapping, ExternalMeta } from '@/features/ical/repository';
import { itemUrl } from '@/features/reminders/planner';

import { matchesAll, oneSeriesEach, SEARCH_LIMIT, type OtherResult, type SearchResult } from './query';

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

/** Rows found for the non-appointment groups (FTS on the iPhone, ILIKE on the PC). */
export type OtherHits = {
  notes: Row<'notes'>[];
  people: Row<'people'>[];
  listItems: Row<'list_items'>[];
  inbox: Row<'inbox_items'>[];
  attachments: Row<'attachments'>[];
};

export function buildOtherResults(
  text: string,
  hits: OtherHits,
  context: { areas: Area[]; lists: Map<string, Row<'lists'>> },
): OtherResult[] {
  const areas = new Map(context.areas.map((a) => [a.id, a]));
  const live = <T extends { deleted_at: string | null }>(rows: T[]) =>
    rows.filter((r) => r.deleted_at === null);
  const results: OtherResult[] = [];
  for (const n of live(hits.notes).slice(0, SEARCH_LIMIT)) {
    const preview = plainPreview(n.body_md, 90);
    results.push({
      key: `note:${n.id}`,
      group: 'notes',
      title: noteTitle(n),
      subtitle: n.title.trim() === '' || preview === '' ? null : preview,
      color: n.area_id === null ? null : (areas.get(n.area_id)?.color ?? null),
      url: `/note/${n.id}`,
    });
  }
  for (const p of live(hits.people).slice(0, SEARCH_LIMIT)) {
    results.push({
      key: `person:${p.id}`,
      group: 'people',
      title: p.name,
      subtitle: p.role,
      color: null,
      url: `/person/${p.id}`,
    });
  }
  for (const i of live(hits.listItems).slice(0, SEARCH_LIMIT)) {
    const list = context.lists.get(i.list_id);
    if (list === undefined || list.deleted_at !== null) continue;
    results.push({
      key: `item:${i.id}`,
      group: 'tasks',
      title: i.text,
      subtitle: `${list.title}${i.done ? ' · erledigt' : ''}`,
      color: areas.get(list.area_id)?.color ?? null,
      url: `/list-item/${i.id}`,
    });
  }
  for (const i of live(hits.inbox)
    .filter((r) => r.processed_at === null)
    .slice(0, SEARCH_LIMIT)) {
    results.push({
      key: `inbox:${i.id}`,
      group: 'inbox',
      title: i.text,
      subtitle: null,
      color: null,
      url: '/inbox',
    });
  }
  for (const a of context.areas.filter((x) => matchesAll([x.name], text)).slice(0, SEARCH_LIMIT)) {
    results.push({
      key: `area:${a.id}`,
      group: 'areas',
      title: a.name,
      subtitle: a.archived ? 'Archiviert' : null,
      color: a.color,
      url: `/area/${a.id}`,
    });
  }
  for (const f of live(hits.attachments).slice(0, SEARCH_LIMIT)) {
    results.push({
      key: `file:${f.id}`,
      group: 'files',
      title: f.file_name,
      subtitle: f.mime_type,
      color: null,
      url: `/attachment/${f.id}`,
    });
  }
  return results;
}
