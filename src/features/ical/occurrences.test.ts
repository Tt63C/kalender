import { isCalendarShown, toOccurrence } from './occurrences';

const base = {
  externalId: 'ABC-123',
  calendarId: 'cal-1',
  calendarTitle: 'Privat',
  editable: true,
  title: 'Kino',
  startMs: Date.parse('2026-12-09T19:00:00Z'),
  endMs: Date.parse('2026-12-09T21:00:00Z'),
  allDay: false,
  location: '',
  notes: null,
  recurring: false,
  occurrenceMs: Date.parse('2026-12-09T19:00:00Z'),
};

describe('EventKit occurrences', () => {
  it('keys single events by the external id', () => {
    expect(toOccurrence(base)).toEqual(
      expect.objectContaining({ externalKey: 'ABC-123', locationText: null, recurring: false }),
    );
  });

  it('keys recurring occurrences by their original start, even when moved', () => {
    const moved = { ...base, recurring: true, startMs: Date.parse('2026-12-10T19:00:00Z') };
    expect(toOccurrence(moved)?.externalKey).toBe('ABC-123|2026-12-09T19:00:00.000Z');
  });

  it('turns EventKit all-day ends into the next local midnight', () => {
    const allDay = {
      ...base,
      allDay: true,
      startMs: Date.parse('2026-12-08T23:00:00Z'), // 9 Dec 00:00 Berlin
      endMs: Date.parse('2026-12-10T22:59:59Z'), // 10 Dec 23:59:59 Berlin
    };
    const o = toOccurrence(allDay);
    expect([o?.start.toISOString(), o?.end.toISOString()]).toEqual([
      '2026-12-08T23:00:00.000Z',
      '2026-12-10T23:00:00.000Z',
    ]);
  });

  it('skips events without an external id', () => {
    expect(toOccurrence({ ...base, externalId: '' })).toBeNull();
  });

  it('shows calendars until they are hidden', () => {
    const mapping = { ical_calendar_id: 'cal-1', include: false } as Parameters<
      typeof isCalendarShown
    >[1][number];
    expect(isCalendarShown('cal-1', [mapping])).toBe(false);
    expect(isCalendarShown('cal-2', [mapping])).toBe(true);
  });
});
