import { addDays, type Day } from '@/shared/utils/wallTime';

import {
  computeStreak,
  heatmap,
  HEATMAP_WEEKS,
  isDueDay,
  weeklyProgress,
  type HabitLogStatus,
  type HabitRules,
} from './streaks';

// 2026-11-23 and 2026-11-30 are Mondays.
const rules = (patch: Partial<HabitRules> = {}): HabitRules => ({
  schedule_type: 'daily',
  weekdays: [],
  target_per_week: null,
  streak_mode: 'strict',
  freezes_per_week: 1,
  startDay: '2026-11-23',
  ...patch,
});

function logs(entries: Record<Day, HabitLogStatus>): Map<Day, HabitLogStatus> {
  return new Map(Object.entries(entries));
}

function doneDays(from: Day, count: number, skip: Day[] = []): Record<Day, HabitLogStatus> {
  const out: Record<Day, HabitLogStatus> = {};
  for (let i = 0; i < count; i += 1) {
    const d = addDays(from, i);
    if (!skip.includes(d)) out[d] = 'done';
  }
  return out;
}

describe('computeStreak – strict', () => {
  it('counts consecutive done days and resets on a missed day', () => {
    const l = logs(doneDays('2026-11-23', 5, ['2026-11-26']));
    expect(computeStreak(rules(), l, '2026-11-27')).toEqual({ current: 1, best: 3, unit: 'days' });
  });

  it('does not break the streak while today is still open', () => {
    const l = logs(doneDays('2026-11-23', 3));
    expect(computeStreak(rules(), l, '2026-11-26').current).toBe(3);
    expect(computeStreak(rules(), l, '2026-11-27').current).toBe(0);
  });

  it('treats a skipped day as a pause', () => {
    const l = logs({ ...doneDays('2026-11-23', 4), '2026-11-25': 'skipped' });
    expect(computeStreak(rules(), l, '2026-11-26').current).toBe(3);
  });

  it('only looks at due weekdays', () => {
    // Mon, Wed, Fri due; Tue/Thu/weekend not logged.
    const r = rules({ schedule_type: 'weekdays', weekdays: [1, 3, 5] });
    const l = logs({
      '2026-11-23': 'done',
      '2026-11-25': 'done',
      '2026-11-27': 'done',
      '2026-11-30': 'done',
    });
    expect(computeStreak(r, l, '2026-12-01').current).toBe(4);
    expect(isDueDay(r, '2026-11-24')).toBe(false);
    expect(computeStreak(r, l, '2026-12-03').current).toBe(0);
  });

  it('starts counting on the creation day and returns 0 before it', () => {
    expect(computeStreak(rules({ startDay: '2026-12-10' }), logs({}), '2026-12-09')).toEqual({
      current: 0,
      best: 0,
      unit: 'days',
    });
  });
});

describe('computeStreak – freeze', () => {
  const r = rules({ streak_mode: 'freeze', freezes_per_week: 1 });

  it('covers one missed day per week with a joker', () => {
    const l = logs(doneDays('2026-11-23', 5, ['2026-11-25']));
    expect(computeStreak(r, l, '2026-11-27').current).toBe(4);
  });

  it('resets when the week has more misses than jokers', () => {
    const l = logs(doneDays('2026-11-23', 5, ['2026-11-24', '2026-11-25']));
    expect(computeStreak(r, l, '2026-11-27')).toMatchObject({ current: 2, best: 2 });
  });

  it('refills the jokers every Monday', () => {
    const l = logs(doneDays('2026-11-23', 14, ['2026-11-28', '2026-12-01']));
    expect(computeStreak(r, l, '2026-12-06').current).toBe(12);
  });

  it('uses stored freeze logs as neutral days', () => {
    const l = logs({ ...doneDays('2026-11-23', 3), '2026-11-26': 'freeze' });
    expect(computeStreak(rules(), l, '2026-11-27').current).toBe(3);
  });
});

describe('computeStreak – weeks', () => {
  it('counts weeks with the target met for times_per_week', () => {
    const r = rules({ schedule_type: 'times_per_week', target_per_week: 3 });
    const l = logs({
      '2026-11-23': 'done',
      '2026-11-25': 'done',
      '2026-11-28': 'done',
      '2026-11-30': 'done',
      '2026-12-02': 'done',
      '2026-12-04': 'done',
      '2026-12-07': 'done',
    });
    expect(computeStreak(r, l, '2026-12-08')).toEqual({ current: 2, best: 2, unit: 'weeks' });
    // Week of 12-07 reaches 3 → counts immediately.
    l.set('2026-12-08', 'done');
    l.set('2026-12-09', 'done');
    expect(computeStreak(r, l, '2026-12-09').current).toBe(3);
  });

  it('breaks the week streak after a week below target', () => {
    const r = rules({ schedule_type: 'times_per_week', target_per_week: 3 });
    const l = logs({ ...doneDays('2026-11-23', 3), '2026-11-30': 'done' });
    expect(computeStreak(r, l, '2026-12-08')).toMatchObject({ current: 0, best: 1 });
  });

  it('tolerates a shortfall up to the jokers for times_per_week + freeze', () => {
    const r = rules({
      schedule_type: 'times_per_week',
      target_per_week: 3,
      streak_mode: 'freeze',
      freezes_per_week: 1,
    });
    const l = logs({
      ...doneDays('2026-11-23', 3),
      '2026-11-30': 'done',
      '2026-12-01': 'done',
      ...doneDays('2026-12-07', 3),
    });
    expect(computeStreak(r, l, '2026-12-09').current).toBe(2);
  });

  it('uses all due days as the weekly target for weekly_target with weekdays', () => {
    const r = rules({ schedule_type: 'weekdays', weekdays: [2, 4], streak_mode: 'weekly_target' });
    const l = logs({ '2026-11-24': 'done', '2026-11-26': 'done', '2026-12-01': 'done' });
    expect(computeStreak(r, l, '2026-12-02')).toEqual({ current: 1, best: 1, unit: 'weeks' });
    expect(computeStreak(r, l, '2026-12-07').current).toBe(0);
  });

  it('asks a partial first week only for the due days it still had', () => {
    // Created on Thursday with Mon+Thu due: only Thursday is left in the first week.
    const r = rules({
      schedule_type: 'weekdays',
      weekdays: [1, 4],
      streak_mode: 'weekly_target',
      startDay: '2026-11-26',
    });
    expect(computeStreak(r, logs({ '2026-11-26': 'done' }), '2026-11-30').current).toBe(1);
  });
});

describe('weeklyProgress', () => {
  it('counts done days of the current ISO week against the target', () => {
    const l = logs({
      '2026-11-29': 'done',
      '2026-11-30': 'done',
      '2026-12-02': 'done',
      '2026-12-03': 'skipped',
    });
    expect(weeklyProgress(rules(), l, '2026-12-03')).toEqual({ done: 2, target: 7 });
    expect(
      weeklyProgress(rules({ schedule_type: 'times_per_week', target_per_week: 4 }), l, '2026-12-03'),
    ).toEqual({
      done: 2,
      target: 4,
    });
    expect(
      weeklyProgress(rules({ schedule_type: 'weekdays', weekdays: [1, 3, 5] }), l, '2026-12-03').target,
    ).toBe(3);
  });
});

describe('heatmap', () => {
  it('returns 26 weeks of 7 days ending with the current week', () => {
    const grid = heatmap(rules(), logs({}), '2026-12-09');
    expect(grid).toHaveLength(HEATMAP_WEEKS);
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(grid[HEATMAP_WEEKS - 1]?.[0]?.day).toBe('2026-12-07');
    expect(grid[0]?.[0]?.day).toBe('2026-06-15');
  });

  it('marks done, missed, open, rest, before and future days', () => {
    const r = rules({ schedule_type: 'weekdays', weekdays: [1, 2, 3, 4, 5], startDay: '2026-12-01' });
    const grid = heatmap(r, logs({ '2026-12-01': 'done', '2026-12-03': 'skipped' }), '2026-12-09', 2);
    const states = Object.fromEntries(grid.flat().map((c) => [c.day, c.state]));
    expect(states['2026-11-30']).toBe('before');
    expect(states['2026-12-01']).toBe('done');
    expect(states['2026-12-02']).toBe('missed');
    expect(states['2026-12-03']).toBe('skipped');
    expect(states['2026-12-05']).toBe('rest');
    expect(states['2026-12-09']).toBe('open');
    expect(states['2026-12-10']).toBe('future');
  });
});
