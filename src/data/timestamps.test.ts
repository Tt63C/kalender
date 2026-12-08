import { normalizeRow, normalizeTimestamp } from './timestamps';

describe('timestamp normalization', () => {
  it('converts Supabase timestamps to toISOString form', () => {
    expect(normalizeTimestamp('2026-12-08T06:00:00+00:00')).toBe('2026-12-08T06:00:00.000Z');
    expect(normalizeTimestamp('2026-12-08T07:00:00.123456+01:00')).toBe('2026-12-08T06:00:00.123Z');
  });

  it('leaves other strings alone', () => {
    expect(normalizeTimestamp('2026-12-08')).toBe('2026-12-08');
    expect(normalizeTimestamp('Dreh 07:00')).toBe('Dreh 07:00');
  });

  it('keeps server_updated_at exact and normalizes arrays', () => {
    const row = normalizeRow({
      server_updated_at: '2026-12-08T06:00:00.123456+00:00',
      start_at: '2026-12-08T06:00:00+00:00',
      exdates: ['2026-12-09T06:00:00+00:00'],
      all_day: false,
      title: 'Dreh',
    });
    expect(row).toEqual({
      server_updated_at: '2026-12-08T06:00:00.123456+00:00',
      start_at: '2026-12-08T06:00:00.000Z',
      exdates: ['2026-12-09T06:00:00.000Z'],
      all_day: false,
      title: 'Dreh',
    });
  });
});
