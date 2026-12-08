import { defaultAreas } from '@/features/areas/defaults';
import { TEST_USER } from '@/data/testing/context';
import { startOfDay } from '@/shared/utils/wallTime';

import type { AppEvent } from './eventsRepository';
import { appEventItems, coversDay, isAllDayRow, itemsByDay, minutesInDay, timeLabel } from './items';

const [work, priv] = defaultAreas(TEST_USER);
const areas = new Map([work!, priv!].map((a) => [a.id, a]));
const range = { start: startOfDay('2026-12-07'), end: startOfDay('2026-12-14') };

function event(overrides: Partial<AppEvent>): AppEvent {
  return {
    id: 'e1',
    user_id: TEST_USER,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    server_updated_at: null,
    deleted_at: null,
    area_id: work!.id,
    title: 'Dreh',
    start_at: '2026-12-08T06:00:00.000Z',
    end_at: '2026-12-08T16:00:00.000Z',
    all_day: false,
    rrule: null,
    exdates: [],
    location_text: null,
    notes: null,
    travel_minutes: null,
    prep_minutes: null,
    smart_wake: true,
    film_status: null,
    call_at: null,
    wrap_at: null,
    shoot_day_no: null,
    shoot_day_total: null,
    travel_mode: null,
    template_id: null,
    pending_ical_export: false,
    ...overrides,
  };
}

describe('calendar items', () => {
  it('colors items by area and filters by mode', () => {
    const events = [event({}), event({ id: 'e2', area_id: priv!.id, title: 'Kino' })];
    expect(appEventItems(events, areas, range, 'all').map((i) => [i.title, i.color])).toEqual([
      ['Dreh', work!.color],
      ['Kino', priv!.color],
    ]);
    expect(appEventItems(events, areas, range, 'private').map((i) => i.title)).toEqual(['Kino']);
  });

  it('creates one item per occurrence with a unique key', () => {
    const items = appEventItems([event({ rrule: 'FREQ=DAILY;COUNT=3' })], areas, range, 'all');
    expect(new Set(items.map((i) => i.key)).size).toBe(3);
    expect(items.every((i) => i.recurring)).toBe(true);
  });

  it('assigns multi-day items to every covered day and clips minutes', () => {
    const [item] = appEventItems(
      [event({ start_at: '2026-12-08T21:00:00.000Z', end_at: '2026-12-09T03:00:00.000Z' })],
      areas,
      range,
      'all',
    );
    const byDay = itemsByDay([item!], ['2026-12-08', '2026-12-09', '2026-12-10']);
    expect(byDay.get('2026-12-08')).toHaveLength(1);
    expect(byDay.get('2026-12-09')).toHaveLength(1);
    expect(byDay.get('2026-12-10')).toHaveLength(0);
    expect(minutesInDay(item!, '2026-12-08')).toEqual({ startMin: 22 * 60, endMin: 24 * 60 });
    expect(minutesInDay(item!, '2026-12-09')).toEqual({ startMin: 0, endMin: 4 * 60 });
    expect(timeLabel(item!, '2026-12-09')).toBe('bis 04:00');
  });

  it('puts all-day items only on their days', () => {
    const [item] = appEventItems(
      [
        event({
          all_day: true,
          start_at: startOfDay('2026-12-08').toISOString(),
          end_at: startOfDay('2026-12-09').toISOString(),
        }),
      ],
      areas,
      range,
      'all',
    );
    expect(isAllDayRow(item!)).toBe(true);
    expect(coversDay(item!, '2026-12-08')).toBe(true);
    expect(coversDay(item!, '2026-12-09')).toBe(false);
    expect(timeLabel(item!)).toBe('ganztägig');
  });

  it('formats times in Berlin', () => {
    const [item] = appEventItems([event({})], areas, range, 'all');
    expect(timeLabel(item!)).toBe('07:00–17:00');
  });
});
