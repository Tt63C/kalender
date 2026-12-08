import { testContext } from '@/data/testing/context';
import type { ExternalOccurrence } from '@/features/calendar/externalItems';

import { createIcalRepository, mirrorWindow } from './repository';

const WORK = '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12';
const PRIVATE = '4a1b2c3d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

function occ(key: string, overrides: Partial<ExternalOccurrence> = {}): ExternalOccurrence {
  return {
    externalKey: key,
    calendarId: 'cal-1',
    calendarTitle: 'Arbeit (iCloud)',
    title: 'Dreh',
    start: new Date('2026-12-09T06:00:00.000Z'),
    end: new Date('2026-12-09T16:00:00.000Z'),
    allDay: false,
    recurring: false,
    locationText: null,
    ...overrides,
  };
}

describe('iCloud repository', () => {
  it('stores one mapping per calendar and keeps one write target per area', async () => {
    const { ctx } = testContext();
    const repo = createIcalRepository(ctx);
    await repo.setMapping({ id: 'cal-1', title: 'Arbeit' }, { area_id: WORK, is_write_target: true });
    await repo.setMapping({ id: 'cal-2', title: 'Projekte' }, { area_id: WORK, is_write_target: true });
    await repo.setMapping({ id: 'cal-1', title: 'Arbeit' }, { include: true });

    const mappings = await repo.listMappings();
    expect(mappings).toHaveLength(2);
    expect(mappings.filter((m) => m.is_write_target).map((m) => m.ical_calendar_id)).toEqual(['cal-2']);
    expect((await repo.writeTarget(WORK))?.ical_calendar_id).toBe('cal-2');
    expect(await repo.writeTarget(PRIVATE)).toBeNull();
  });

  it('drops the write target when a calendar is hidden or has no area', async () => {
    const { ctx } = testContext();
    const repo = createIcalRepository(ctx);
    await repo.setMapping({ id: 'cal-1', title: 'Arbeit' }, { area_id: WORK, is_write_target: true });
    await repo.setMapping({ id: 'cal-1', title: 'Arbeit' }, { include: false });
    expect(await repo.writeTarget(WORK)).toBeNull();
    await repo.setMapping(
      { id: 'cal-1', title: 'Arbeit' },
      { include: true, area_id: null, is_write_target: true },
    );
    expect((await repo.listMappings())[0]?.is_write_target).toBe(false);
  });

  it('keeps overlay data per key and merges patches', async () => {
    const { ctx } = testContext();
    const repo = createIcalRepository(ctx);
    await repo.setMeta('abc|2026-12-09T06:00:00.000Z', { area_id: PRIVATE });
    await repo.setMeta('abc|2026-12-09T06:00:00.000Z', { travel_mode: 'bike', travel_minutes: 20 });
    const meta = await repo.getMeta('abc|2026-12-09T06:00:00.000Z');
    expect(meta).toEqual(
      expect.objectContaining({
        area_id: PRIVATE,
        travel_mode: 'bike',
        travel_minutes: 20,
        smart_wake: true,
      }),
    );
    expect(await repo.listMeta()).toHaveLength(1);
  });

  it('writes only new and changed mirror rows and soft-deletes vanished ones', async () => {
    const { ctx, advance } = testContext();
    const repo = createIcalRepository(ctx);
    expect(await repo.refreshMirror([occ('a'), occ('b')])).toBe(2);
    expect(await repo.refreshMirror([occ('a'), occ('b')])).toBe(0);

    advance(60_000);
    expect(await repo.refreshMirror([occ('a', { title: 'Dreh (verschoben)' })])).toBe(2);
    const all = await ctx.store.list('external_event_mirror', { deleted: 'include' });
    expect(all.find((r) => r.external_key === 'a')?.title).toBe('Dreh (verschoben)');
    expect(all.find((r) => r.external_key === 'b')?.deleted_at).toBe('2026-12-08T10:01:00.000Z');

    // Comes back: same stable id, not deleted any more.
    expect(await repo.refreshMirror([occ('a', { title: 'Dreh (verschoben)' }), occ('b')])).toBe(1);
    expect(await ctx.store.list('external_event_mirror')).toHaveLength(2);
  });

  it('mirrors 30 days back and 180 days ahead in Berlin days', () => {
    const w = mirrorWindow(new Date('2026-12-08T23:30:00.000Z')); // already 9 Dec in Berlin
    expect(w.start.toISOString()).toBe('2026-11-08T23:00:00.000Z');
    expect(w.end.toISOString()).toBe('2027-06-06T22:00:00.000Z'); // 7 Jun 00:00 CEST
  });
});
