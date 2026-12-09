import { undoChanges } from '@/data/rows';
import { testContext } from '@/data/testing/context';
import { createTrashRepository } from '@/features/trash/repository';

import {
  createHabitRepository,
  habitRules,
  logMap,
  normalizeHabitInput,
  type HabitInput,
} from './repository';

const INPUT: HabitInput = {
  title: ' Laufen ',
  icon: 'dumbbell',
  color: '#5CC8FF',
  area_id: null,
  schedule_type: 'weekdays',
  weekdays: [5, 1, 3, 3],
  target_per_week: 4,
  streak_mode: 'strict',
  freezes_per_week: 1,
  reminder_time: '07:30',
};

describe('habit repository', () => {
  it('creates normalized habits and derives the rules from them', async () => {
    const { ctx } = testContext('2026-12-09T08:00:00.000Z');
    const repo = createHabitRepository(ctx);
    const { id } = await repo.create(INPUT);
    const habit = await repo.get(id);
    expect(habit).toMatchObject({
      title: 'Laufen',
      weekdays: [1, 3, 5],
      target_per_week: null,
      active: true,
    });
    expect(habitRules(habit!)).toMatchObject({ startDay: '2026-12-09', schedule_type: 'weekdays' });
  });

  it('keeps a target only where the schedule or mode uses it', () => {
    expect(
      normalizeHabitInput({ ...INPUT, schedule_type: 'times_per_week', target_per_week: null })
        .target_per_week,
    ).toBe(3);
    expect(
      normalizeHabitInput({ ...INPUT, schedule_type: 'daily', streak_mode: 'weekly_target' }),
    ).toMatchObject({
      weekdays: [],
      target_per_week: 4,
    });
  });

  it('lists active habits before paused ones', async () => {
    const { ctx, advance } = testContext();
    const repo = createHabitRepository(ctx);
    const a = await repo.create({ ...INPUT, title: 'A' });
    advance(1000);
    await repo.create({ ...INPUT, title: 'B' });
    await repo.setActive(a.id, false);
    expect((await repo.list()).map((h) => h.title)).toEqual(['B', 'A']);
  });

  it('writes one log row per habit and day, and clears it with a soft delete', async () => {
    const { ctx } = testContext();
    const repo = createHabitRepository(ctx);
    const { id } = await repo.create(INPUT);
    await repo.setLog(id, '2026-12-08', 'done');
    await repo.setLog(id, '2026-12-08', 'skipped');
    await repo.setLog(id, '2026-12-07', 'done');
    expect(logMap(await repo.listLogs('2026-12-01', id))).toEqual(
      new Map([
        ['2026-12-08', 'skipped'],
        ['2026-12-07', 'done'],
      ]),
    );
    const changes = await repo.setLog(id, '2026-12-08', null);
    expect((await repo.listLogs('2026-12-08', id)).length).toBe(0);
    await undoChanges(ctx, changes);
    expect((await repo.listLogs('2026-12-08', id))[0]?.status).toBe('skipped');
    expect((await repo.setLog(id, '2026-12-01', null)).entries).toEqual([]);
  });

  it('derives the same log id on every device', async () => {
    const a = testContext();
    const b = testContext();
    const repoA = createHabitRepository(a.ctx);
    const repoB = createHabitRepository(b.ctx);
    const habitId = '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12';
    await repoA.setLog(habitId, '2026-12-08', 'done');
    await repoB.setLog(habitId, '2026-12-08', 'done');
    expect((await repoA.listLogs('2026-12-08'))[0]?.id).toBe((await repoB.listLogs('2026-12-08'))[0]?.id);
  });

  it('puts a deleted habit into the trash and restores it', async () => {
    const { ctx } = testContext();
    const repo = createHabitRepository(ctx);
    const trash = createTrashRepository(ctx);
    const { id } = await repo.create(INPUT);
    await repo.remove(id);
    expect(await trash.list()).toEqual([
      expect.objectContaining({ kind: 'habit', id, title: 'Laufen', detail: 'Habit' }),
    ]);
    await trash.restore('habit', id);
    expect((await repo.list()).map((h) => h.id)).toEqual([id]);
  });
});
