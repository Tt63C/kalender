/**
 * Search helpers (PROMPT.md §13.7), pure and tested: FTS5 query, accent-insensitive matching for
 * iCloud events, highlighted segments and the result model.
 */

/** Lower case without accents ("Café" → "cafe"), same idea as FTS5 remove_diacritics. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Search words: at most 8, each at least one letter or digit. */
export function tokens(text: string): string[] {
  return fold(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t !== '')
    .slice(0, 8);
}

/** FTS5 MATCH expression: every word as a quoted prefix, all must occur. null = nothing to search. */
export function ftsQuery(text: string): string | null {
  const words = tokens(text);
  return words.length === 0 ? null : words.map((w) => `"${w}"*`).join(' ');
}

/** Same rule as ftsQuery for text that is not in the index (iCloud via EventKit, web). */
export function matchesAll(fields: (string | null)[], text: string): boolean {
  const words = tokens(text);
  if (words.length === 0) return false;
  const haystack = fields
    .filter((f): f is string => f !== null)
    .map((f) => ` ${fold(f).replace(/[^\p{L}\p{N}]+/gu, ' ')}`)
    .join(' ');
  return words.every((w) => haystack.includes(` ${w}`));
}

export type Segment = { text: string; match: boolean };

/** Splits `text` into plain and matching parts (word starts matching a search word). */
export function highlight(text: string, query: string): Segment[] {
  const words = tokens(query);
  if (words.length === 0 || text === '') return [{ text, match: false }];
  // fold() keeps the length for precomposed letters, but not always (e.g. "ß" stays, ligatures);
  // map positions per character to be safe.
  const chars = Array.from(text);
  const folded = chars.map((c) => fold(c));
  const marks = new Array<boolean>(chars.length).fill(false);
  for (let i = 0; i < chars.length; i += 1) {
    const atWordStart = i === 0 || !/[\p{L}\p{N}]/u.test(chars[i - 1] ?? '');
    if (!atWordStart) continue;
    for (const word of words) {
      let j = i;
      let built = '';
      while (j < chars.length && built.length < word.length) {
        built += folded[j];
        j += 1;
      }
      if (built.startsWith(word)) for (let k = i; k < j; k += 1) marks[k] = true;
    }
  }
  const segments: Segment[] = [];
  chars.forEach((c, i) => {
    const last = segments[segments.length - 1];
    if (last !== undefined && last.match === marks[i]) last.text += c;
    else segments.push({ text: c, match: marks[i] ?? false });
  });
  return segments;
}

export type SearchResult = {
  /** Unique within the result list. */
  key: string;
  group: 'events' | 'icloud';
  title: string;
  location: string | null;
  start: Date;
  end: Date;
  allDay: boolean;
  recurring: boolean;
  color: string | null;
  /** expo-router path of the event. */
  url: string;
};

/** Everything that is not an appointment (Phase 2, §13.7). */
export type OtherGroup = 'notes' | 'people' | 'tasks' | 'inbox' | 'areas' | 'files';

export type OtherResult = {
  key: string;
  group: OtherGroup;
  title: string;
  subtitle: string | null;
  color: string | null;
  url: string;
};

export const SEARCH_LIMIT = 50;

/**
 * One result per series: the next occurrence from `now`, otherwise the latest past one.
 * Sorted: upcoming first (soonest first), then past (most recent first).
 */
export function oneSeriesEach<T extends { start: Date }>(
  items: T[],
  seriesOf: (item: T) => string,
  now: Date,
): T[] {
  const best = new Map<string, T>();
  const rank = (t: T) => {
    const delta = t.start.getTime() - now.getTime();
    return delta >= 0 ? delta : Number.MAX_SAFE_INTEGER / 2 - delta;
  };
  for (const item of items) {
    const key = seriesOf(item);
    const current = best.get(key);
    if (current === undefined || rank(item) < rank(current)) best.set(key, item);
  }
  return [...best.values()].sort((a, b) => rank(a) - rank(b));
}

export const RECENT_LIMIT = 8;

/** Adds a search to the "zuletzt gesucht" list (newest first, no duplicates ignoring case). */
export function withRecent(recent: string[], text: string): string[] {
  const trimmed = text.trim();
  if (trimmed === '') return recent;
  return [trimmed, ...recent.filter((r) => fold(r) !== fold(trimmed))].slice(0, RECENT_LIMIT);
}
