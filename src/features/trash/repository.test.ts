import { testContext } from '@/data/testing/context';
import { createEventRepository } from '@/features/calendar/eventsRepository';
import { createInboxRepository } from '@/features/inbox/repository';
import { createReminderRepository } from '@/features/reminders/repository';

import type { IcloudSnapshot } from './icloudSnapshot';
import { createTrashRepository } from './repository';

const DAY = 24 * 60 * 60 * 1000;

const SNAPSHOT: IcloudSnapshot = {
  version: 1,
  calendarId: 'cal-1',
  calendarTitle: 'Privat',
  externalId: 'EXT',
  scope: 'all',
  fields: {
    title: 'Zahnarzt',
    startMs: Date.parse('2026-12-10T09:00:00Z'),
    endMs: Date.parse('2026-12-10T10:00:00Z'),
    allDay: false,
    location: null,
    notes: null,
  },
  recurrence: null,
  ruleLost: false,
  meta: [],
  reminders: [30],
};

async function setup() {
  const t = testContext();
  const events = createEventRepository(t.ctx);
  const reminders = createReminderRepository(t.ctx);
  const inbox = createInboxRepository(t.ctx);
  const trash = createTrashRepository(t.ctx);
  const { id: eventId } = await events.create({
    area_id: '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12',
    title: 'Dreh',
    start_at: '2026-12-09T08:00:00.000Z',
    end_at: '2026-12-09T12:00:00.000Z',
    all_day: false,
    rrule: null,
    location_text: null,
    notes: null,
    travel_mode: null,
    travel_minutes: null,
    prep_minutes: null,
  });
  await reminders.setFor('event', eventId, [15]);
  return { ...t, events, reminders, inbox, trash, eventId };
}

describe('trash repository', () => {
  it('lists deleted events, inbox items and iCloud snapshots, newest first', async () => {
    const { events, inbox, trash, eventId, advance } = await setup();
    await events.remove({ eventId, originalStart: '2026-12-09T08:00:00.000Z' }, 'all');
    advance(1000);
    const item = await inbox.add('Idee', 'app');
    await inbox.remove(item?.id ?? '');
    advance(1000);
    await trash.addExternal(SNAPSHOT);
    expect((await trash.list()).map((i) => [i.kind, i.title])).toEqual([
      ['icloud', 'Zahnarzt'],
      ['inbox', 'Idee'],
      ['event', 'Dreh'],
    ]);
    expect((await trash.list())[0]?.detail).toBe('Donnerstag, 10. Dezember 2026 · iCloud · Privat');
  });

  it('restores an event together with the reminders deleted with it', async () => {
    const { events, reminders, trash, eventId } = await setup();
    await events.remove({ eventId, originalStart: '2026-12-09T08:00:00.000Z' }, 'all');
    expect(await reminders.listFor('event', eventId)).toEqual([]);
    await trash.restore('event', eventId);
    expect((await reminders.listFor('event', eventId)).map((r) => r.offset_minutes)).toEqual([15]);
    expect(await trash.list()).toEqual([]);
  });

  it('purges by backdating deleted_at past the 30-day window', async () => {
    const { ctx, events, trash, eventId, store } = await setup();
    await events.remove({ eventId, originalStart: '2026-12-09T08:00:00.000Z' }, 'all');
    await trash.purge('event', eventId);
    expect(await trash.list()).toEqual([]);
    const row = await store.get('events', eventId);
    expect(Date.parse(row?.deleted_at ?? '')).toBeLessThan(ctx.now().getTime() - 30 * DAY);
    expect(row?.updated_at).toBe(ctx.now().toISOString());
  });

  it('hides items older than 30 days and expires old snapshots', async () => {
    const { events, trash, eventId, advance } = await setup();
    await events.remove({ eventId, originalStart: '2026-12-09T08:00:00.000Z' }, 'all');
    await trash.addExternal(SNAPSHOT);
    advance(31 * DAY);
    expect(await trash.list()).toEqual([]);
    expect(await trash.expire()).toBe(1);
    expect(await trash.expire()).toBe(0);
  });
});
