/**
 * PC search sources (PROMPT.md §13.7 "Web: Supabase-Abfrage"): ILIKE on the longest word, then the
 * same all-words rule as on the iPhone; iCloud events from the mirror (−30/+180 days).
 * iPhone: sources.native.ts.
 */
import type { Repositories } from '@/data/repositories';
import { mirrorOccurrences, type ExternalOccurrence } from '@/features/calendar/externalItems';
import type { AppEvent } from '@/features/calendar/eventsRepository';

import { matchesAll, SEARCH_LIMIT, tokens } from './query';
import type { OtherHits } from './search';

/** Rows fetched by the ILIKE pre-filter before the all-words check. */
const CANDIDATES = 500;

export async function findAppEvents(repos: Repositories, text: string): Promise<AppEvent[]> {
  const words = tokens(text);
  const longest = [...words].sort((a, b) => b.length - a.length)[0];
  if (longest === undefined) return [];
  const rows = await repos.ctx.store.list('events', {
    search: { columns: ['title', 'location_text', 'notes'], text: longest },
    limit: CANDIDATES,
  });
  return rows.filter((e) => matchesAll([e.title, e.location_text, e.notes], text)).slice(0, SEARCH_LIMIT);
}

export async function loadIcloud(
  repos: Repositories,
  range: { start: Date; end: Date },
): Promise<ExternalOccurrence[]> {
  const rows = await repos.ctx.store.list('external_event_mirror', {
    overlaps: { start: range.start.toISOString(), end: range.end.toISOString() },
  });
  return mirrorOccurrences(rows);
}

/** Notes, people, list items, inbox and file names: ILIKE on the longest word, then all words. */
export async function findOther(repos: Repositories, text: string): Promise<OtherHits> {
  const longest = [...tokens(text)].sort((a, b) => b.length - a.length)[0];
  if (longest === undefined) return { notes: [], people: [], listItems: [], inbox: [], attachments: [] };
  const store = repos.ctx.store;
  const like = (columns: string[]) => ({ search: { columns, text: longest }, limit: CANDIDATES });
  const [notes, people, listItems, inbox, attachments] = await Promise.all([
    store.list('notes', like(['title', 'body_md'])),
    store.list('people', like(['name', 'role', 'notes'])),
    store.list('list_items', like(['text'])),
    store.list('inbox_items', like(['text'])),
    store.list('attachments', like(['file_name'])),
  ]);
  const keep = <T>(rows: T[], fields: (r: T) => (string | null)[]) =>
    rows.filter((r) => matchesAll(fields(r), text)).slice(0, SEARCH_LIMIT);
  return {
    notes: keep(notes, (n) => [n.title, n.body_md]),
    people: keep(people, (p) => [p.name, p.role, p.notes]),
    listItems: keep(listItems, (i) => [i.text]),
    inbox: keep(inbox, (i) => [i.text]),
    attachments: keep(attachments, (f) => [f.file_name]),
  };
}
