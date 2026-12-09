import { undoChanges } from '@/data/rows';
import { testContext } from '@/data/testing/context';
import { startOfDay } from '@/shared/utils/wallTime';

import { createEventRepository, type EventInput } from './eventsRepository';
import { expandEvent } from './recurrence';
import { createReminderRepository } from '../reminders/repository';

const AREA = '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12';
const RANGE = { start: startOfDay('2026-12-01'), end: startOfDay('2027-01-31') };

function input(overrides: Partial<EventInput> = {}): EventInput {
  return {
    area_id: AREA,
    title: 'Schnitt',
    start_at: '2026-12-07T08:00:00.000Z',
    end_at: '2026-12-07T09:00:00.000Z',
    all_day: false,
    rrule: null,
    location_text: null,
    notes: null,
    travel_mode: null,
    travel_minutes: null,
    prep_minutes: null,
    ...overrides,
  };
}

async function occurrences(repo: ReturnType<typeof createEventRepository>) {
  const events = await repo.listInRange(RANGE);
  return events
    .flatMap((e) => expandEvent(e, RANGE).map((o) => `${o.start.toISOString()} ${e.title}`))
    .sort();
}

describe('event repository', () => {
  it('creates, lists in range and validates events', async () => {
    const { ctx } = testContext();
    const repo = createEventRepository(ctx);
    await repo.create(input({ title: '  Dreh  ' }));
    const [event] = await repo.listInRange(RANGE);
    expect(event).toMatchObject({ title: 'Dreh', smart_wake: true, exdates: [] });
    await expect(repo.create(input({ end_at: '2026-12-07T07:00:00.000Z' }))).rejects.toThrow(/end_at/);
  });

  it('edits only one occurrence of a series', async () => {
    const { ctx } = testContext();
    const repo = createEventRepository(ctx);
    const reminders = createReminderRepository(ctx);
    const { id } = await repo.create(input({ rrule: 'FREQ=DAILY;COUNT=3' }));
    await reminders.setFor('event', id, [15]);

    await repo.update(
      { eventId: id, originalStart: '2026-12-08T08:00:00.000Z' },
      input({
        title: 'Verschoben',
        start_at: '2026-12-08T10:00:00.000Z',
        end_at: '2026-12-08T11:00:00.000Z',
      }),
      'this',
    );
    expect(await occurrences(repo)).toEqual([
      '2026-12-07T08:00:00.000Z Schnitt',
      '2026-12-08T10:00:00.000Z Verschoben',
      '2026-12-09T08:00:00.000Z Schnitt',
    ]);
    const detached = (await repo.listInRange(RANGE)).find((e) => e.title === 'Verschoben');
    expect(detached?.rrule).toBeNull();
    expect((await reminders.listFor('event', detached?.id ?? '')).map((r) => r.offset_minutes)).toEqual([15]);
  });

  it('edits this and following occurrences by splitting the series', async () => {
    const { ctx } = testContext();
    const repo = createEventRepository(ctx);
    const { id } = await repo.create(input({ rrule: 'FREQ=DAILY;COUNT=4' }));
    await repo.update(
      { eventId: id, originalStart: '2026-12-09T08:00:00.000Z' },
      input({
        title: 'Neu',
        start_at: '2026-12-09T08:00:00.000Z',
        end_at: '2026-12-09T09:00:00.000Z',
        rrule: 'FREQ=DAILY;COUNT=4',
      }),
      'following',
    );
    expect(await occurrences(repo)).toEqual([
      '2026-12-07T08:00:00.000Z Schnitt',
      '2026-12-08T08:00:00.000Z Schnitt',
      '2026-12-09T08:00:00.000Z Neu',
      '2026-12-10T08:00:00.000Z Neu',
    ]);
  });

  it('moves the whole series when an occurrence is moved with scope "all"', async () => {
    const { ctx } = testContext();
    const repo = createEventRepository(ctx);
    const { id } = await repo.create(input({ rrule: 'FREQ=DAILY;COUNT=2' }));
    await repo.move(
      { eventId: id, originalStart: '2026-12-08T08:00:00.000Z' },
      new Date('2026-12-08T09:30:00.000Z'),
      'all',
    );
    expect(await occurrences(repo)).toEqual([
      '2026-12-07T09:30:00.000Z Schnitt',
      '2026-12-08T09:30:00.000Z Schnitt',
    ]);
  });

  it('deletes one, following or all occurrences', async () => {
    const { ctx } = testContext();
    const repo = createEventRepository(ctx);
    const { id } = await repo.create(input({ rrule: 'FREQ=DAILY;COUNT=4' }));
    await repo.remove({ eventId: id, originalStart: '2026-12-08T08:00:00.000Z' }, 'this');
    expect(await occurrences(repo)).toHaveLength(3);
    await repo.remove({ eventId: id, originalStart: '2026-12-09T08:00:00.000Z' }, 'following');
    expect(await occurrences(repo)).toEqual(['2026-12-07T08:00:00.000Z Schnitt']);
    await repo.remove({ eventId: id, originalStart: '2026-12-07T08:00:00.000Z' }, 'following');
    expect(await occurrences(repo)).toEqual([]);
  });

  it('undoes a delete including its reminders', async () => {
    const { ctx, advance } = testContext();
    const repo = createEventRepository(ctx);
    const reminders = createReminderRepository(ctx);
    const { id } = await repo.create(input());
    await reminders.setFor('event', id, [0, 60]);
    advance(1000);
    const changes = await repo.remove({ eventId: id, originalStart: '2026-12-07T08:00:00.000Z' }, 'all');
    expect(await repo.listInRange(RANGE)).toHaveLength(0);
    expect(await reminders.listFor('event', id)).toHaveLength(0);
    advance(1000);
    await undoChanges(ctx, changes);
    const restored = await repo.get(id);
    expect(restored?.deleted_at).toBeNull();
    expect(restored?.updated_at).toBe('2026-12-08T10:00:02.000Z');
    expect(await reminders.listFor('event', id)).toHaveLength(2);
  });

  it('undo of a create soft-deletes the new row', async () => {
    const { ctx } = testContext();
    const repo = createEventRepository(ctx);
    const { changes } = await repo.create(input());
    await undoChanges(ctx, changes);
    expect(await repo.listInRange(RANGE)).toHaveLength(0);
  });

  it('keeps call and wrap at their distance when an event or a series moves', async () => {
    const { ctx } = testContext();
    const repo = createEventRepository(ctx);
    const film = {
      film_status: 'fix' as const,
      call_at: '2026-12-07T07:00:00.000Z',
      wrap_at: '2026-12-07T18:00:00.000Z',
    };
    const single = await repo.create(input(film));
    await repo.move(
      { eventId: single.id, originalStart: '2026-12-07T08:00:00.000Z' },
      new Date('2026-12-08T10:00:00Z'),
      'all',
    );
    expect(await repo.get(single.id)).toMatchObject({
      film_status: 'fix',
      call_at: '2026-12-08T09:00:00.000Z',
      wrap_at: '2026-12-08T20:00:00.000Z',
    });
    const series = await repo.create(input({ ...film, rrule: 'FREQ=DAILY;COUNT=5' }));
    // Moving the third occurrence one hour later moves the whole series and its call by one hour.
    await repo.move(
      { eventId: series.id, originalStart: '2026-12-09T08:00:00.000Z' },
      new Date('2026-12-09T09:00:00Z'),
      'all',
    );
    expect(await repo.get(series.id)).toMatchObject({
      start_at: '2026-12-07T09:00:00.000Z',
      call_at: '2026-12-07T08:00:00.000Z',
      wrap_at: '2026-12-07T19:00:00.000Z',
    });
  });
});
