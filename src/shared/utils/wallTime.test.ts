import {
  isoWeek,
  timecodeDate,
  addDays,
  addMonths,
  atLocalTime,
  dayOf,
  diffDays,
  fromWall,
  isoWeekday,
  startOfDay,
  startOfMonth,
  startOfWeek,
  toWall,
  wallMinutesInDay,
} from './wallTime';

describe('wall time (Europe/Berlin)', () => {
  it('converts instants to Berlin wall time in winter and summer', () => {
    expect(toWall(new Date('2026-12-08T06:00:00Z')).toISOString()).toBe('2026-12-08T07:00:00.000Z');
    expect(toWall(new Date('2026-07-08T06:00:00Z')).toISOString()).toBe('2026-07-08T08:00:00.000Z');
  });

  it('round-trips wall time to the instant', () => {
    const instant = new Date('2026-03-29T05:30:00Z');
    expect(fromWall(toWall(instant)).toISOString()).toBe(instant.toISOString());
  });

  it('finds the start of a day across DST changes', () => {
    expect(startOfDay('2026-03-29').toISOString()).toBe('2026-03-28T23:00:00.000Z');
    expect(startOfDay('2026-03-30').toISOString()).toBe('2026-03-29T22:00:00.000Z');
    expect(startOfDay('2026-10-25').toISOString()).toBe('2026-10-24T22:00:00.000Z');
  });

  it('derives the local day of an instant near midnight', () => {
    expect(dayOf(new Date('2026-12-07T23:30:00Z'))).toBe('2026-12-08');
    expect(dayOf(new Date('2026-12-07T22:59:00Z'))).toBe('2026-12-07');
  });

  it('adds days and months', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2026-12-15', -12)).toBe('2025-12-15');
  });

  it('uses Monday as first day of the week', () => {
    expect(isoWeekday('2026-12-07')).toBe(1);
    expect(isoWeekday('2026-12-13')).toBe(7);
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07');
    expect(startOfWeek('2026-12-07')).toBe('2026-12-07');
    expect(startOfMonth('2026-12-13')).toBe('2026-12-01');
  });

  it('counts days between local days', () => {
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2);
    expect(diffDays('2026-12-10', '2026-12-08')).toBe(-2);
  });

  it('builds instants from a local time and measures wall minutes', () => {
    const seven = atLocalTime('2026-07-01', 7, 0);
    expect(seven.toISOString()).toBe('2026-07-01T05:00:00.000Z');
    expect(wallMinutesInDay(seven, '2026-07-01')).toBe(420);
    expect(wallMinutesInDay(seven, '2026-06-30')).toBe(1860);
  });
});

describe('isoWeek / timecodeDate', () => {
  it.each([
    ['2026-12-08', 50],
    ['2026-01-01', 1],
    ['2027-01-01', 53],
    ['2027-01-04', 1],
    ['2024-12-30', 1],
    ['2021-01-03', 53],
  ])('%s is in ISO week %i', (day, week) => {
    expect(isoWeek(day)).toBe(week);
  });

  it('formats the timecode label', () => {
    expect(timecodeDate('2026-12-08')).toBe('DI · 08.12.2026 · KW 50');
    expect(timecodeDate('2026-12-13')).toBe('SO · 13.12.2026 · KW 50');
  });
});
