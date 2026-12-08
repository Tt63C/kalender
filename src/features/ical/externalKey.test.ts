import { externalKey, parseExternalKey } from './externalKey';

describe('externalKey', () => {
  const start = new Date('2026-12-08T06:00:00Z');

  it('uses the external id alone for single events', () => {
    expect(externalKey('ABC-123', false, start)).toBe('ABC-123');
  });

  it('appends the occurrence start for recurring events', () => {
    expect(externalKey('ABC-123', true, start)).toBe('ABC-123|2026-12-08T06:00:00.000Z');
  });

  it('round-trips and tolerates "|" inside the identifier', () => {
    expect(parseExternalKey('A|B|2026-12-08T06:00:00.000Z')).toEqual({
      externalId: 'A|B',
      occurrenceStart: start,
    });
    expect(parseExternalKey('A|B')).toEqual({ externalId: 'A|B', occurrenceStart: null });
  });

  it('rejects an empty identifier', () => {
    expect(() => externalKey('', false, start)).toThrow();
  });
});
