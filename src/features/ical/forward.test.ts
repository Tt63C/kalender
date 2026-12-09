import { createRepositories } from '@/data/repositories';
import { testContext } from '@/data/testing/context';
import { newEventForm } from '@/features/calendar/eventForm';
import { newEventTarget } from '@/features/calendar/formTargets';
import { createTrashRepository } from '@/features/trash/repository';
import { atLocalTime } from '@/shared/utils/wallTime';

import { forwardPendingEvents, type ForwardDeps } from './forward';

async function setup() {
  const { ctx } = testContext();
  const repos = createRepositories(ctx);
  const area = await repos.areas.create({
    name: 'Arbeit',
    color: '#9AD7FF',
    icon: 'briefcase',
    scope: 'work',
    film_enabled: true,
    default_occasion: 'set',
  });
  await repos.ical.setMapping(
    { id: 'cal-work', title: 'Arbeit' },
    { area_id: area.id, is_write_target: true },
  );
  // Created "on the PC": no EventKit.
  const form = {
    ...newEventForm({
      start: atLocalTime('2026-12-10', 9, 0),
      areaId: area.id,
      title: 'Dreh',
      reminders: [30],
    }),
    filmStatus: 'option_1' as const,
  };
  const saved = await newEventTarget(repos, null, null).save(form, 'all');
  const eventId = saved.created?.ref ?? '';
  const anna = await repos.people.create({ name: 'Anna', emails: [], phones: [], role: null, notes: null });
  await repos.people.link({ type: 'event', ref: eventId }, anna.id);
  await repos.notes.create({
    title: 'Shotlist',
    body_md: '',
    area_id: null,
    target: { type: 'event', ref: eventId },
  });
  return { ctx, repos, areaId: area.id, eventId, annaId: anna.id };
}

function fakeDeps(existing: string | null = null) {
  const created: string[] = [];
  const deps: ForwardDeps = {
    canWrite: async () => true,
    findExisting: async () => existing,
    create: async (calendarId, event) => {
      created.push(`${calendarId}:${event.title}`);
      return { externalId: 'X1', recurring: false, occurrenceMs: Date.parse(event.start_at) };
    },
  };
  return { deps, created };
}

describe('PC → iCloud forwarding', () => {
  it('marks PC events in areas with a write target and moves them to iCloud on the iPhone', async () => {
    const { ctx, repos, eventId, annaId } = await setup();
    expect((await repos.events.get(eventId))?.pending_ical_export).toBe(true);

    const { deps, created } = fakeDeps();
    expect(await forwardPendingEvents(repos, deps)).toEqual({ forwarded: 1, cleared: 0, failed: 0 });
    expect(created).toEqual(['cal-work:Dreh']);
    expect((await repos.events.get(eventId))?.deleted_at).not.toBeNull();
    expect(await repos.ical.getMeta('X1')).toMatchObject({ film_status: 'option_1', area_id: null });
    expect((await repos.reminders.listFor('external_event', 'X1')).map((r) => r.offset_minutes)).toEqual([
      30,
    ]);
    expect((await repos.reminders.listFor('event', eventId)).length).toBe(0);
    expect((await repos.people.forTarget({ type: 'external_event', ref: 'X1' })).map((p) => p.id)).toEqual([
      annaId,
    ]);
    expect(
      (await repos.notes.list({ target: { type: 'external_event', ref: 'X1' } })).map((n) => n.title),
    ).toEqual(['Shotlist']);
    // Forwarded events are not shown as deleted.
    expect((await createTrashRepository(ctx).list()).filter((t) => t.kind === 'event')).toEqual([]);
    // A second run has nothing left to do.
    expect(await forwardPendingEvents(repos, deps)).toEqual({ forwarded: 0, cleared: 0, failed: 0 });
  });

  it('reuses an iCloud event left by an interrupted run instead of creating a duplicate', async () => {
    const { repos } = await setup();
    const { deps, created } = fakeDeps('X-existing');
    await forwardPendingEvents(repos, deps);
    expect(created).toEqual([]);
    expect(await repos.ical.getMeta('X-existing')).not.toBeNull();
  });

  it('keeps the event in the app when the area lost its write target, and waits without calendar access', async () => {
    const { repos, eventId } = await setup();
    const { deps } = fakeDeps();
    expect(await forwardPendingEvents(repos, { ...deps, canWrite: async () => false })).toEqual({
      forwarded: 0,
      cleared: 0,
      failed: 0,
    });
    await repos.ical.setMapping({ id: 'cal-work', title: 'Arbeit' }, { is_write_target: false });
    expect(await forwardPendingEvents(repos, deps)).toEqual({ forwarded: 0, cleared: 1, failed: 0 });
    expect(await repos.events.get(eventId)).toMatchObject({ pending_ical_export: false, deleted_at: null });
  });
});
