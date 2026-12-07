import { formatLongDate, greetingFor } from './date';

describe('formatLongDate', () => {
  it('formats in German for Europe/Berlin', () => {
    expect(formatLongDate(new Date('2026-12-07T10:00:00Z'))).toBe('Montag, 7. Dezember 2026');
  });

  it('uses the Berlin calendar day, not UTC', () => {
    // 23:30 UTC on Dec 31 is already Jan 1 in Berlin (UTC+1).
    expect(formatLongDate(new Date('2026-12-31T23:30:00Z'))).toBe('Freitag, 1. Januar 2027');
  });
});

describe('greetingFor', () => {
  it.each([
    ['2026-06-15T04:30:00Z', 'Guten Morgen'], // 06:30 CEST
    ['2026-06-15T10:00:00Z', 'Hallo'], // 12:00 CEST
    ['2026-06-15T17:00:00Z', 'Guten Abend'], // 19:00 CEST
    ['2026-06-15T22:30:00Z', 'Gute Nacht'], // 00:30 CEST
    ['2026-01-15T04:30:00Z', 'Guten Morgen'], // 05:30 CET
  ])('%s -> %s', (iso, expected) => {
    expect(greetingFor(new Date(iso))).toBe(expected);
  });
});
