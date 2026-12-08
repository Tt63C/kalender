/**
 * iPhone search sources (PROMPT.md §13.7): app events through the SQLite FTS5 index
 * (migration 0002_events_fts), iCloud events from EventKit for −1/+1 year (filtered locally).
 */
import { sql } from 'drizzle-orm';

import type { Repositories } from '@/data/repositories';
import type { ExternalOccurrence } from '@/features/calendar/externalItems';
import type { AppEvent } from '@/features/calendar/eventsRepository';
import { fetchOccurrences } from '@/features/ical/eventKit';

import { db } from '../../db/client';

import { ftsQuery, SEARCH_LIMIT } from './query';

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
