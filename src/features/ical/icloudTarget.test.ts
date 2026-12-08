import { startOfDay } from '@/shared/utils/wallTime';

import { fieldsOf, nativeFields } from './icloudTarget';
import { nativeRecurrence } from './nativeRecurrence';

describe('iCloud form mapping', () => {
  it('converts form fields to module fields', () => {
    expect(
      nativeFields({
        title: 'Dreh',
        start_at: '2026-12-09T06:00:00.000Z',
        end_at: '2026-12-09T16:00:00.000Z',
        all_day: false,
        rrule: null,
        location_text: 'Offenbach',
        notes: null,
        travel_mode: null,
        travel_minutes: null,
        prep_minutes: null,
      }),
    ).toEqual({
      title: 'Dreh',
      startMs: Date.parse('2026-12-09T06:00:00.000Z'),
      endMs: Date.parse('2026-12-09T16:00:00.000Z'),
      allDay: false,
      location: 'Offenbach',
      notes: null,
    });
  });

  it('converts recurrence specs, ending at the last moment of the last local day', () => {
    expect(nativeRecurrence(null)).toBeNull();
    expect(
      nativeRecurrence({ freq: 'weekly', interval: 2, weekdays: [1, 3], end: { kind: 'count', count: 5 } }),
    ).toEqual({
      frequency: 'weekly',
      interval: 2,
      weekdays: [1, 3],
      count: 5,
      untilMs: null,
    });
    expect(
      nativeRecurrence({
        freq: 'daily',
        interval: 1,
        weekdays: [],
        end: { kind: 'until', until: '2026-12-20' },
      }),
    ).toEqual(expect.objectContaining({ untilMs: startOfDay('2026-12-21').getTime() - 1, count: null }));
  });

  it('reads all-day EventKit events back with an exclusive end', () => {
    const fields = fieldsOf({
      externalId: 'X',
      calendarId: 'c',
      calendarTitle: 'Privat',
      editable: true,
      title: 'Urlaub',
      startMs: startOfDay('2026-12-09').getTime(),
      endMs: startOfDay('2026-12-11').getTime() - 1000,
      allDay: true,
      location: null,
      notes: null,
      recurring: false,
      occurrenceMs: startOfDay('2026-12-09').getTime(),
    });
    expect(fields.endMs).toBe(startOfDay('2026-12-11').getTime());
  });
});
