import { testContext } from '@/data/testing/context';
import { createHabitRepository, type HabitInput } from '@/features/habits/repository';

import { openHabitsOn } from './plan';

jest.mock('@/features/reminders/gatherItems', () => ({ gatherItems: jest.fn() }));

const INPUT: HabitInput = {
  title: 'Lesen',
  icon: 'book-open',
  color: '#7C9CFF',
  area_id: null,
  schedule_type: 'weekdays',
  weekdays: [1, 3, 5],
  target_per_week: null,
  streak_mode: 'strict',
  freezes_per_week: 1,
  reminder_time: null,
};

describe('openHabitsOn', () => {
  it('counts active habits due that day without a log', async () => {
    const { ctx } = testContext('2026-12-07T08:00:00.000Z'); // Monday
    const repo = createHabitRepository(ctx);
    const a = await repo.create(INPUT);
    const b = await repo.create({ ...INPUT, title: 'Laufen', schedule_type: 'daily' });
    const c = await repo.create({ ...INPUT, title: 'Pausiert', schedule_type: 'daily' });
    await repo.setActive(c.id, false);
    await repo.setLog(b.id, '2026-12-09', 'skipped');
    const { habits, logs } = await repo.loadOverview();
    expect(openHabitsOn('2026-12-09', habits, logs).map((h) => h.id)).toEqual([a.id]); // Wednesday
    expect(openHabitsOn('2026-12-08', habits, logs).map((h) => h.id)).toEqual([b.id]); // Tuesday
    expect(openHabitsOn('2026-12-06', habits, logs)).toEqual([]); // before the start
  });
});
