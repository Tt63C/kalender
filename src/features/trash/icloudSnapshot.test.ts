import type { ExternalMeta } from '@/features/ical/repository';

import type { NativeCalendarEvent } from '../../../modules/calendar-ext';

import { icloudSnapshotSchema, planIcloudDelete, restoredMetas, snapshotDetail } from './icloudSnapshot';

const H = 3_600_000;
const DAY = 24 * H;
// Weekly series, Mondays 09:00–10:00 Berlin, first on 2026-11-02, 10 times.
const SERIES_START = Date.parse('2026-11-02T08:00:00Z');
const OCC = Date.parse('2026-11-30T08:00:00Z'); // 5th occurrence

function event(overrides: Partial<NativeCalendarEvent> = {}): NativeCalendarEvent {
  return {
    externalId: 'EXT',
    calendarId: 'cal-1',
    calendarTitle: 'Privat',
    editable: true,
    title: 'Sport',
    startMs: OCC,
    endMs: OCC + H,
    allDay: false,
    location: 'Halle',
    notes: null,
    recurring: true,
    occurrenceMs: OCC,
    recurrence: { frequency: 'weekly', interval: 1, weekdays: [1], count: 10, untilMs: null },
    seriesStartMs: SERIES_START,
    seriesEndMs: SERIES_START + H,
    ...overrides,
  };
}

function meta(key: string, overrides: Partial<ExternalMeta> = {}): ExternalMeta {
  return {
    id: '00000000-0000-4000-8000-000000000009',
    user_id: '9b2f6c1e-2d4a-4c7e-8f10-1a2b3c4d5e6f',
    created_at: '2026-11-01T00:00:00.000Z',
    updated_at: '2026-11-01T00:00:00.000Z',
    server_updated_at: null,
    deleted_at: null,
    external_key: key,
    area_id: null,
    travel_minutes: 20,
    prep_minutes: null,
    smart_wake: true,
    film_status: null,
    call_at: null,
    wrap_at: null,
    shoot_day_no: null,
    shoot_day_total: null,
    travel_mode: 'bike',
    template_id: null,
    ...overrides,
  };
}

const earlier = meta('EXT|2026-11-09T08:00:00.000Z', { id: '00000000-0000-4000-8000-000000000001' });
const own = meta('EXT|2026-11-30T08:00:00.000Z', { id: '00000000-0000-4000-8000-000000000002' });
const later = meta('EXT|2026-12-07T08:00:00.000Z', { id: '00000000-0000-4000-8000-000000000003' });
const other = meta('OTHER', { id: '00000000-0000-4000-8000-000000000004' });
const METAS = [earlier, own, later, other];

describe('iCloud delete snapshot', () => {
  it('turns one occurrence into a standalone event with its overlay', () => {
    const plan = planIcloudDelete({ event: event(), scope: 'this', metas: METAS, reminders: [15] });
    expect(plan.snapshot).toMatchObject({
      scope: 'this',
      fields: { title: 'Sport', startMs: OCC, endMs: OCC + H, location: 'Halle' },
      recurrence: null,
      ruleLost: false,
      reminders: [15],
    });
    expect(plan.metaIds).toEqual([own.id]);
    expect(plan.deleteReminders).toBe(false);
    expect(plan.snapshot.meta[0]?.occurrenceMs).toBeNull();
    expect(icloudSnapshotSchema.parse(plan.snapshot)).toEqual(plan.snapshot);
  });

  it('continues a COUNT series from the occurrence for "this and following"', () => {
    const plan = planIcloudDelete({ event: event(), scope: 'following', metas: METAS, reminders: [] });
    // 4 of 10 occurrences lie before the 5th → 6 remain.
    expect(plan.snapshot.recurrence).toEqual({
      frequency: 'weekly',
      interval: 1,
      weekdays: [1],
      count: 6,
      untilMs: null,
    });
    expect(plan.snapshot.fields.startMs).toBe(OCC);
    expect(plan.metaIds).toEqual([own.id, later.id]);
    expect(plan.snapshot.meta.map((m) => m.occurrenceMs)).toEqual([OCC, OCC + 7 * DAY]);
  });

  it('keeps the whole series from its first occurrence for "all"', () => {
    const plan = planIcloudDelete({ event: event(), scope: 'all', metas: METAS, reminders: [60, 15, 60] });
    expect(plan.snapshot.fields.startMs).toBe(SERIES_START);
    expect(plan.snapshot.recurrence?.count).toBe(10);
    expect(plan.metaIds).toEqual([earlier.id, own.id, later.id]);
    expect(plan.deleteReminders).toBe(true);
    expect(plan.snapshot.reminders).toEqual([15, 60]);
    expect(snapshotDetail(plan.snapshot)).toBe('iCloud · Privat · ganze Serie');
  });

  it('marks series whose rule the app cannot recreate', () => {
    const plan = planIcloudDelete({
      event: event({ recurrence: null }),
      scope: 'all',
      metas: [],
      reminders: [],
    });
    expect(plan.snapshot.ruleLost).toBe(true);
    expect(plan.snapshot.recurrence).toBeNull();
  });

  it('treats single events as a whole and stores all-day ends as the next midnight', () => {
    const start = Date.parse('2026-12-23T23:00:00Z'); // 24.12. Berlin
    const single = event({
      recurring: false,
      recurrence: null,
      allDay: true,
      startMs: start,
      endMs: start + DAY - 1000,
      occurrenceMs: start,
    });
    const plan = planIcloudDelete({
      event: single,
      scope: 'this',
      metas: [meta('EXT', { id: own.id })],
      reminders: [],
    });
    expect(plan.snapshot.scope).toBe('all');
    expect(plan.snapshot.fields.endMs).toBe(start + DAY);
    expect(plan.deleteReminders).toBe(true);
    expect(plan.metaIds).toEqual([own.id]);
  });

  it('moves the overlay to the new identifier', () => {
    const plan = planIcloudDelete({ event: event(), scope: 'following', metas: METAS, reminders: [] });
    expect(
      restoredMetas(plan.snapshot, { externalId: 'NEW', recurring: true, occurrenceMs: OCC }).map(
        (m) => m.key,
      ),
    ).toEqual(['NEW|2026-11-30T08:00:00.000Z', 'NEW|2026-12-07T08:00:00.000Z']);
    const single = planIcloudDelete({ event: event(), scope: 'this', metas: METAS, reminders: [] });
    expect(
      restoredMetas(single.snapshot, { externalId: 'NEW', recurring: false, occurrenceMs: OCC }),
    ).toEqual([{ key: 'NEW', data: expect.objectContaining({ travel_mode: 'bike', travel_minutes: 20 }) }]);
  });

  it('reads snapshots written before Phase 2 (no template_id) with template_id null', () => {
    const plan = planIcloudDelete({ event: event(), scope: 'this', metas: METAS, reminders: [] });
    const old = {
      ...plan.snapshot,
      meta: plan.snapshot.meta.map(({ occurrenceMs, data }) => {
        const { template_id: _dropped, ...rest } = data;
        return { occurrenceMs, data: rest };
      }),
    };
    const parsed = icloudSnapshotSchema.parse(old);
    expect(parsed.meta.every((m) => m.data.template_id === null)).toBe(true);
  });
});
