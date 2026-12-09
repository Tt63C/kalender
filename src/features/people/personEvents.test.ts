import type { CalendarItem } from '@/features/calendar/items';
import { externalKey } from '@/features/ical/externalKey';

import type { EventPerson } from './repository';
import { personEvents } from './personEvents';

const item = (ref: string, start: string, source: 'app' | 'icloud' = 'app'): CalendarItem => ({
  key: `${ref}|${start}`,
  source,
  ref,
  originalStart: start,
  title: ref,
  start: new Date(start),
  end: new Date(new Date(start).getTime() + 3_600_000),
  allDay: false,
  recurring: false,
  areaId: null,
  color: '#fff',
  locationText: null,
  filmStatus: null,
  film: null,
  templateId: null,
  readOnly: false,
});

const link = (target_type: 'event' | 'external_event', target_ref: string) =>
  ({ target_type, target_ref }) as EventPerson;

describe('personEvents', () => {
  it('splits linked app and iCloud events into upcoming and past', () => {
    const series = externalKey('X1', true, new Date('2026-12-10T09:00:00Z'));
    const items = [
      item('e1', '2026-12-01T09:00:00Z'),
      item('e1', '2026-12-15T09:00:00Z'),
      item('other', '2026-12-12T09:00:00Z'),
      item(series, '2026-12-10T09:00:00Z', 'icloud'),
      item('e2', '2026-11-20T09:00:00Z'),
    ];
    const result = personEvents(
      items,
      [link('event', 'e1'), link('event', 'e2'), link('external_event', 'X1')],
      new Date('2026-12-09T12:00:00Z'),
    );
    expect(result.upcoming.map((i) => i.start.toISOString().slice(0, 10))).toEqual([
      '2026-12-10',
      '2026-12-15',
    ]);
    expect(result.past.map((i) => i.start.toISOString().slice(0, 10))).toEqual(['2026-12-01', '2026-11-20']);
  });
});
