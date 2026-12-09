/**
 * iPhone search sources (PROMPT.md §13.7): app events through the SQLite FTS5 index
 * (migration 0002_events_fts), iCloud events from EventKit for −1/+1 year (filtered locally); notes, people,
 * list items and inbox through their FTS5 indexes (0004_search_fts); file names via LIKE.
 */
import { sql } from 'drizzle-orm';

import type { Repositories } from '@/data/repositories';
import type { ExternalOccurrence } from '@/features/calendar/externalItems';
import type { AppEvent } from '@/features/calendar/eventsRepository';
import { fetchOccurrences } from '@/features/ical/eventKit';

import { db } from '../../db/client';

import { ftsQuery, matchesAll, SEARCH_LIMIT, tokens } from './query';
import type { OtherHits } from './search';

export async function findAppEvents(repos: Repositories, text: string): Promise<AppEvent[]> {
  const match = ftsQuery(text);
  if (match === null) return [];
  const hits = await db.all<{ id: string }>(sql`
    select e.id as id from events_fts
    join events e on e.rowid = events_fts.rowid
    where events_fts match ${match} and e.user_id = ${repos.ctx.store.userId} and e.deleted_at is null
    order by bm25(events_fts)
    limit ${SEARCH_LIMIT}`);
  const rows = await Promise.all(hits.map((h) => repos.ctx.store.get('events', h.id)));
  return rows.filter((r): r is AppEvent => r !== null && r.deleted_at === null);
}

/** Every iCloud occurrence of the search window; loaded once per search screen. */
export async function loadIcloud(
  repos: Repositories,
  range: { start: Date; end: Date },
): Promise<ExternalOccurrence[]> {
  return fetchOccurrences(range, await repos.ical.listMappings());
}

type FtsTable = 'notes' | 'people' | 'list_items' | 'inbox_items';

async function ftsRows<T extends FtsTable>(repos: Repositories, table: T, match: string) {
  const fts = sql.raw(`${table}_fts`);
  const base = sql.raw(table);
  const hits = await db.all<{ id: string }>(sql`
    select t.id as id from ${fts}
    join ${base} t on t.rowid = ${fts}.rowid
    where ${fts} match ${match} and t.user_id = ${repos.ctx.store.userId} and t.deleted_at is null
    order by bm25(${fts})
    limit ${SEARCH_LIMIT}`);
  const rows = await Promise.all(hits.map((h) => repos.ctx.store.get(table, h.id)));
  return rows.filter((r): r is NonNullable<typeof r> => r !== null && r.deleted_at === null);
}

export async function findOther(repos: Repositories, text: string): Promise<OtherHits> {
  const match = ftsQuery(text);
  const longest = [...tokens(text)].sort((a, b) => b.length - a.length)[0];
  if (match === null || longest === undefined)
    return { notes: [], people: [], listItems: [], inbox: [], attachments: [] };
  const [notes, people, listItems, inbox, files] = await Promise.all([
    ftsRows(repos, 'notes', match),
    ftsRows(repos, 'people', match),
    ftsRows(repos, 'list_items', match),
    ftsRows(repos, 'inbox_items', match),
    repos.ctx.store.list('attachments', { search: { columns: ['file_name'], text: longest }, limit: 500 }),
  ]);
  return {
    notes,
    people,
    listItems,
    inbox,
    attachments: files.filter((f) => matchesAll([f.file_name], text)).slice(0, SEARCH_LIMIT),
  };
}
