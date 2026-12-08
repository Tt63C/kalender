import type { Area } from '@/features/areas/repository';
import type { ExternalOccurrence } from '@/features/calendar/externalItems';
import type { AppEvent } from '@/features/calendar/eventsRepository';

import { buildResults } from './search';

const NOW = new Date('2026-12-08T12:00:00Z');
const AREA = '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12';

const area = { id: AREA, name: 'Arbeit', color: '#7C9CFF', scope: 'work', archived: false } as Area;

function appEvent(overrides: Partial<AppEvent>): AppEvent {
  return {
    id: 'e1',
    user_id: 'u',
    created_at: '2026-11-01T00:00:00.000Z',
    updated_at: '2026-11-01T00:00:00.000Z',
    server_updated_at: null,
    deleted_at: null,
    area_id: AREA,
    title: 'Dreh',
    start_at: '2026-12-10T08:00:00.000Z',
    end_at: '2026-12-10T12:00:00.000Z',
    all_day: false,
    rrule: null,
    exdates: [],
    location_text: null,
    notes: null,
    smart_wake: true,
    film_status: null,
    call_at: null,
    wrap_at: null,
    shoot_day_no: null,
    shoot_day_total: null,
    travel_mode: null,
    travel_minutes: null,
    prep_minutes: null,
    ...overrides,
  } as AppEvent;
}

function occ(key: string, title: string, iso: string): ExternalOccurrence {
  const start = new Date(iso);
  return {
    externalKey: key,
    calendarId: 'cal',
    calendarTitle: 'Privat',
    title,
    start,
    end: new Date(start.getTime() + 3_600_000),
    allDay: false,
    recurring: key.includes('|'),
    locationText: null,
  };
}

describe('search results', () => {
  it('shows one entry per series and filters iCloud events locally', () => {
    const results = buildResults(
      'sport',
      [
        appEvent({
          id: 'w',
          title: 'Sport',
          start_at: '2026-11-02T17:00:00.000Z',
          end_at: '2026-11-02T18:00:00.000Z',
          rrule: 'FREQ=WEEKLY;BYDAY=MO',
        }),
      ],
      [
        occ('S|2026-12-07T08:00:00.000Z', 'Sportverein', '2026-12-07T08:00:00Z'),
        occ('S|2026-12-14T08:00:00.000Z', 'Sportverein', '2026-12-14T08:00:00Z'),
        occ('Z', 'Zahnarzt', '2026-12-09T08:00:00Z'),
      ],
      { areas: [area], mappings: [], meta: [], now: NOW },
    );
    expect(results.map((r) => [r.group, r.title, r.start.toISOString()])).toEqual([
      ['events', 'Sport', '2026-12-14T17:00:00.000Z'],
      ['icloud', 'Sportverein', '2026-12-14T08:00:00.000Z'],
    ]);
    expect(results[0]?.url).toBe('/event/w?start=2026-12-14T17%3A00%3A00.000Z');
    expect(results[0]?.color).toBe('#7C9CFF');
  });
});
