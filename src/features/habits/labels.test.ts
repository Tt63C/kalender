import { scheduleText, streakText } from './labels';

describe('habit labels', () => {
  it('describes the schedule', () => {
    expect(scheduleText({ schedule_type: 'daily', weekdays: [], target_per_week: null })).toBe('Täglich');
    expect(scheduleText({ schedule_type: 'times_per_week', weekdays: [], target_per_week: 3 })).toBe(
      '3× pro Woche',
    );
    expect(
      scheduleText({ schedule_type: 'weekdays', weekdays: [1, 2, 3, 4, 5], target_per_week: null }),
    ).toBe('Werktags');
    expect(scheduleText({ schedule_type: 'weekdays', weekdays: [1, 3, 6], target_per_week: null })).toBe(
      'Mo · Mi · Sa',
    );
  });

  it('names streak lengths in German', () => {
    expect(streakText({ current: 1, unit: 'days' })).toBe('1 Tag');
    expect(streakText({ current: 12, unit: 'days' })).toBe('12 Tage');
    expect(streakText({ current: 1, unit: 'weeks' })).toBe('1 Woche');
    expect(streakText({ current: 0, unit: 'weeks' })).toBe('0 Wochen');
  });
});
