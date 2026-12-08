import { startOfDay } from '@/shared/utils/wallTime';

import type { AppEvent } from './eventsRepository';
import { eventToForm, formToInput, newEventForm, nextFullHour, parseTime, withStart } from './eventForm';

const AREA = '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12';

function base() {
  return newEventForm({
    start: new Date('2026-12-08T06:00:00Z'),
    areaId: AREA,
    reminders: [15],
    title: 'Dreh',
  });
}

describe('event form', () => {
  it('starts with one hour in Berlin time', () => {
    const f = base();
    expect([f.startDay, f.startTime, f.endDay, f.endTime]).toEqual([
      '2026-12-08',
      '07:00',
      '2026-12-08',
      '08:00',
    ]);
  });

  it('converts to UTC input', () => {
    const result = formToInput({ ...base(), location: '  Offenbach ', travelMinutes: '35' });
    expect(result).toEqual({
      ok: true,
      input: expect.objectContaining({
        start_at: '2026-12-08T06:00:00.000Z',
        end_at: '2026-12-08T07:00:00.000Z',
        location_text: 'Offenbach',
        notes: null,
        travel_minutes: 35,
        prep_minutes: null,
        rrule: null,
      }),
    });
  });

  it('stores all-day events with an exclusive end', () => {
    const result = formToInput({ ...base(), allDay: true, endDay: '2026-12-09' });
    expect(result.ok && [result.input.start_at, result.input.end_at]).toEqual([
      startOfDay('2026-12-08').toISOString(),
      startOfDay('2026-12-10').toISOString(),
    ]);
  });

  it('validates title, area, times, order and minutes', () => {
    expect(formToInput({ ...base(), title: ' ' })).toEqual({
      ok: false,
      error: 'Bitte gib einen Titel ein.',
    });
    expect(formToInput({ ...base(), areaId: null }).ok).toBe(false);
    expect(formToInput({ ...base(), startTime: '25:00' }).ok).toBe(false);
    expect(formToInput({ ...base(), endTime: '06:00' })).toEqual({
      ok: false,
      error: 'Das Ende liegt vor dem Beginn.',
    });
    expect(formToInput({ ...base(), prepMinutes: 'viel' }).ok).toBe(false);
  });

  it('validates and formats recurrence', () => {
    const weekly = {
      freq: 'weekly' as const,
      interval: 1,
      weekdays: [2],
      end: { kind: 'count' as const, count: 5 },
    };
    const ok = formToInput({ ...base(), recurrence: weekly });
    expect(ok.ok && ok.input.rrule).toBe('FREQ=WEEKLY;BYDAY=TU;COUNT=5');
    expect(
      formToInput({ ...base(), recurrence: { ...weekly, end: { kind: 'until', until: '2026-12-01' } } }).ok,
    ).toBe(false);
    expect(formToInput({ ...base(), recurrence: { ...weekly, interval: 0 } }).ok).toBe(false);
  });

  it('keeps the duration when the start moves', () => {
    const moved = withStart({ ...base(), endTime: '09:30' }, '2026-12-09', '23:00');
    expect([moved.endDay, moved.endTime]).toEqual(['2026-12-10', '01:30']);
    const allDay = withStart({ ...base(), allDay: true, endDay: '2026-12-10' }, '2026-12-20', '07:00');
    expect(allDay.endDay).toBe('2026-12-22');
  });

  it('shows the last day of an all-day event as end day', () => {
    const event = { all_day: true, title: 'Urlaub', area_id: AREA, rrule: null } as AppEvent;
    const form = eventToForm(
      {
        ...event,
        location_text: null,
        notes: null,
        travel_mode: null,
        travel_minutes: null,
        prep_minutes: null,
      },
      { start: startOfDay('2026-12-08'), end: startOfDay('2026-12-11') },
      [],
    );
    expect([form.startDay, form.endDay]).toEqual(['2026-12-08', '2026-12-10']);
  });

  it('parses times and finds the next full hour', () => {
    expect(parseTime('7:05')).toEqual({ hours: 7, minutes: 5 });
    expect(parseTime('7.05')).toBeNull();
    expect(nextFullHour(new Date('2026-12-08T06:20:00Z')).toISOString()).toBe('2026-12-08T07:00:00.000Z');
    expect(nextFullHour(new Date('2026-12-08T22:30:00Z')).toISOString()).toBe('2026-12-08T23:00:00.000Z');
  });
});
