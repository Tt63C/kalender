import { ftsQuery, highlight, matchesAll, oneSeriesEach, tokens, withRecent } from './query';

describe('search query', () => {
  it('builds a prefix FTS5 query without operators from user input', () => {
    expect(ftsQuery('  Café  Offen ')).toBe('"cafe"* "offen"*');
    expect(ftsQuery('dreh OR "x" NEAR(')).toBe('"dreh"* "or"* "x"* "near"*');
    expect(ftsQuery(' -* ')).toBeNull();
    expect(tokens('a b c d e f g h i j')).toHaveLength(8);
  });

  it('matches word starts, accent-insensitive, all words required', () => {
    expect(matchesAll(['Dreh Musikvideo', 'Café Offenbach'], 'cafe musik')).toBe(true);
    expect(matchesAll(['Dreh Musikvideo', null], 'video')).toBe(false);
    expect(matchesAll(['Zahnarzt-Termin'], 'termin')).toBe(true);
    expect(matchesAll(['Zahnarzt'], '')).toBe(false);
  });

  it('highlights matching word starts', () => {
    expect(highlight('Café Offenbach', 'cafe off')).toEqual([
      { text: 'Café', match: true },
      { text: ' ', match: false },
      { text: 'Off', match: true },
      { text: 'enbach', match: false },
    ]);
    expect(highlight('Musikvideo', 'video')).toEqual([{ text: 'Musikvideo', match: false }]);
  });

  it('keeps one occurrence per series: next upcoming, else most recent', () => {
    const now = new Date('2026-12-08T12:00:00Z');
    const at = (series: string, iso: string) => ({ series, start: new Date(iso) });
    const result = oneSeriesEach(
      [
        at('a', '2026-12-01T10:00:00Z'),
        at('a', '2026-12-15T10:00:00Z'),
        at('a', '2026-12-22T10:00:00Z'),
        at('b', '2026-11-01T10:00:00Z'),
        at('b', '2026-12-05T10:00:00Z'),
        at('c', '2026-12-09T10:00:00Z'),
      ],
      (i) => i.series,
      now,
    );
    expect(result.map((r) => [r.series, r.start.toISOString().slice(0, 10)])).toEqual([
      ['c', '2026-12-09'],
      ['a', '2026-12-15'],
      ['b', '2026-12-05'],
    ]);
  });

  it('remembers recent searches', () => {
    expect(withRecent(['Dreh', 'Zahnarzt'], ' dreh ')).toEqual(['dreh', 'Zahnarzt']);
    expect(withRecent(['A'], '  ')).toEqual(['A']);
  });
});
