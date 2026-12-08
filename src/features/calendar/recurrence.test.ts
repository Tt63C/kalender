import { startOfDay } from '@/shared/utils/wallTime';

import {
  continuationRule,
  describeRule,
  expandEvent,
  formatRule,
  parseRule,
  splitExdates,
  truncatedRule,
  withExdate,
  type SeriesFields,
} from './recurrence';

function range(from: string, toExclusive: string) {
  return { start: startOfDay(from), end: startOfDay(toExclusive) };
}

function series(rrule: string | null, start = '2026-03-23T06:00:00.000Z', end = '2026-03-23T07:00:00.000Z') {
  return { start_at: start, end_at: end, rrule, exdates: [] } satisfies SeriesFields;
}

const starts = (s: SeriesFields, from: string, to: string) =>
  expandEvent(s, range(from, to)).map((o) => o.start.toISOString());

describe('rule format', () => {
  it('round-trips all supported parts', () => {
    const spec = {
      freq: 'weekly' as const,
      interval: 2,
      weekdays: [3, 1],
      end: { kind: 'until' as const, until: '2027-01-31' },
    };
    const rule = formatRule(spec);
    expect(rule).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270131T235959Z');
    expect(parseRule(rule)).toEqual({ ...spec, weekdays: [1, 3] });
    expect(parseRule('RRULE:FREQ=DAILY;COUNT=5')).toEqual({
      freq: 'daily',
      interval: 1,
      weekdays: [],
      end: { kind: 'count', count: 5 },
    });
  });

  it('rejects rule parts the app does not write', () => {
    expect(() => parseRule('FREQ=HOURLY')).toThrow();
    expect(() => parseRule('FREQ=MONTHLY;BYSETPOS=-1')).toThrow();
    expect(() => formatRule({ freq: 'daily', interval: 0, weekdays: [], end: { kind: 'never' } })).toThrow();
  });
});

describe('expandEvent', () => {
  it('returns a single event when it overlaps the range', () => {
    const s = series(null);
    expect(starts(s, '2026-03-23', '2026-03-24')).toEqual(['2026-03-23T06:00:00.000Z']);
    expect(starts(s, '2026-03-24', '2026-03-25')).toEqual([]);
  });

  it('keeps a daily 07:00 series at 07:00 across spring-forward', () => {
    // Monday 23.03.2026 07:00 CET = 06:00Z; after 29.03. it is CEST → 05:00Z.
    const s = series('FREQ=DAILY');
    const result = starts(s, '2026-03-27', '2026-04-01');
    expect(result).toEqual([
      '2026-03-27T06:00:00.000Z',
      '2026-03-28T06:00:00.000Z',
      '2026-03-29T05:00:00.000Z',
      '2026-03-30T05:00:00.000Z',
      '2026-03-31T05:00:00.000Z',
    ]);
  });

  it('keeps the wall time across fall-back', () => {
    const s = series('FREQ=WEEKLY', '2026-10-18T05:00:00.000Z', '2026-10-18T06:00:00.000Z');
    expect(starts(s, '2026-10-18', '2026-11-02')).toEqual([
      '2026-10-18T05:00:00.000Z',
      '2026-10-25T06:00:00.000Z',
      '2026-11-01T06:00:00.000Z',
    ]);
  });

  it('expands weekly rules on selected weekdays with interval', () => {
    const s = series('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH');
    expect(starts(s, '2026-03-23', '2026-04-13')).toEqual([
      '2026-03-23T06:00:00.000Z',
      '2026-03-26T06:00:00.000Z',
      '2026-04-06T05:00:00.000Z',
      '2026-04-09T05:00:00.000Z',
    ]);
  });

  it('stops after COUNT and after UNTIL', () => {
    expect(starts(series('FREQ=DAILY;COUNT=3'), '2026-03-01', '2026-05-01')).toHaveLength(3);
    expect(starts(series('FREQ=DAILY;UNTIL=20260325T235959Z'), '2026-03-01', '2026-05-01')).toEqual([
      '2026-03-23T06:00:00.000Z',
      '2026-03-24T06:00:00.000Z',
      '2026-03-25T06:00:00.000Z',
    ]);
  });

  it('includes an occurrence that started before the range and reaches into it', () => {
    const s = series('FREQ=DAILY', '2026-03-23T21:00:00.000Z', '2026-03-24T01:00:00.000Z');
    const result = expandEvent(s, range('2026-03-25', '2026-03-26'));
    expect(result.map((o) => o.start.toISOString())).toEqual([
      '2026-03-24T21:00:00.000Z',
      '2026-03-25T21:00:00.000Z',
    ]);
  });

  it('skips exdates', () => {
    const s = { ...series('FREQ=DAILY;COUNT=3'), exdates: ['2026-03-24T06:00:00+00:00'] };
    expect(starts(s, '2026-03-01', '2026-05-01')).toEqual([
      '2026-03-23T06:00:00.000Z',
      '2026-03-25T06:00:00.000Z',
    ]);
  });

  it('keeps all-day events midnight to midnight across DST', () => {
    const s = series(
      'FREQ=DAILY',
      startOfDay('2026-03-28').toISOString(),
      startOfDay('2026-03-29').toISOString(),
    );
    const [first, second] = expandEvent(s, range('2026-03-28', '2026-03-30'));
    expect(first?.end.toISOString()).toBe(startOfDay('2026-03-29').toISOString());
    expect(second?.start.toISOString()).toBe(startOfDay('2026-03-29').toISOString());
    expect(second?.end.toISOString()).toBe(startOfDay('2026-03-30').toISOString());
  });

  it('repeats monthly on the start day and yearly on the start date', () => {
    expect(starts(series('FREQ=MONTHLY'), '2026-03-01', '2026-06-01')).toHaveLength(3);
    expect(starts(series('FREQ=YEARLY'), '2026-01-01', '2029-01-01')).toEqual([
      '2026-03-23T06:00:00.000Z',
      '2027-03-23T06:00:00.000Z',
      '2028-03-23T06:00:00.000Z',
    ]);
  });
});

describe('edit scopes', () => {
  const occ = new Date('2026-03-26T06:00:00.000Z');

  it('"dieser und folgende" ends the old series the day before', () => {
    const s = series('FREQ=DAILY');
    const rule = truncatedRule(s, occ);
    expect(rule).toBe('FREQ=DAILY;UNTIL=20260325T235959Z');
    expect(starts({ ...s, rrule: rule }, '2026-03-01', '2026-05-01')).toHaveLength(3);
  });

  it('returns null when truncating at the first occurrence', () => {
    expect(truncatedRule(series('FREQ=DAILY'), new Date('2026-03-23T06:00:00.000Z'))).toBeNull();
  });

  it('carries the remaining COUNT over to the continuation', () => {
    const s = series('FREQ=DAILY;COUNT=10');
    expect(continuationRule(s, occ)).toBe('FREQ=DAILY;COUNT=7');
    expect(continuationRule(series('FREQ=WEEKLY;BYDAY=MO'), occ)).toBe('FREQ=WEEKLY;BYDAY=MO');
  });

  it('old + new series together produce the original occurrences', () => {
    const s = series('FREQ=DAILY;COUNT=10');
    const old = { ...s, rrule: truncatedRule(s, occ) };
    const next = {
      ...s,
      start_at: occ.toISOString(),
      end_at: '2026-03-26T07:00:00.000Z',
      rrule: continuationRule(s, occ),
    };
    const combined = [
      ...starts(old, '2026-03-01', '2026-05-01'),
      ...starts(next, '2026-03-01', '2026-05-01'),
    ];
    expect(combined).toEqual(starts(s, '2026-03-01', '2026-05-01'));
  });

  it('splits exdates at the occurrence and adds exdates without duplicates', () => {
    const ex = ['2026-03-24T06:00:00.000Z', '2026-03-27T06:00:00.000Z'];
    expect(splitExdates(ex, occ)).toEqual({ before: [ex[0]], after: [ex[1]] });
    expect(withExdate(ex, occ)).toEqual([...ex, occ.toISOString()]);
    expect(withExdate(ex, new Date(ex[0] as string))).toBe(ex);
  });
});

describe('describeRule', () => {
  it('describes rules in German', () => {
    expect(describeRule(parseRule('FREQ=DAILY'), '2026-03-23')).toBe('Täglich');
    expect(describeRule(parseRule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=6'), '2026-03-23')).toBe(
      'Alle 2 Wochen am Mo, Mi · 6-mal',
    );
    expect(describeRule(parseRule('FREQ=MONTHLY;UNTIL=20261231T235959Z'), '2026-03-08')).toBe(
      'Monatlich am 8. · bis 31.12.2026',
    );
    expect(describeRule(parseRule('FREQ=YEARLY'), '2026-12-08')).toBe('Jährlich am 8. Dezember');
  });
});
