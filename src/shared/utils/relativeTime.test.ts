import { agoLabel } from './relativeTime';

const NOW = Date.parse('2026-12-08T12:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();

describe('agoLabel', () => {
  it('formats past times in German', () => {
    expect(agoLabel(ago(20_000), NOW)).toBe('gerade eben');
    expect(agoLabel(ago(60_000), NOW)).toBe('vor 1 Minute');
    expect(agoLabel(ago(5 * 60_000), NOW)).toBe('vor 5 Minuten');
    expect(agoLabel(ago(60 * 60_000), NOW)).toBe('vor 1 Stunde');
    expect(agoLabel(ago(3 * 3600_000), NOW)).toBe('vor 3 Stunden');
    expect(agoLabel(ago(25 * 3600_000), NOW)).toBe('gestern');
    expect(agoLabel(ago(3 * 86400_000), NOW)).toBe('vor 3 Tagen');
  });

  it('treats times slightly in the future (clock skew) as now', () => {
    expect(agoLabel(new Date(NOW + 30_000), NOW)).toBe('gerade eben');
  });
});
