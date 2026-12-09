import type { Habit } from '@/features/habits/repository';
import type { HabitLogStatus } from '@/features/habits/streaks';

import {
  checkinBody,
  diffSchedule,
  HABIT_HORIZON_DAYS,
  mergePlans,
  planCheckinNotifications,
  planHabitNotifications,
  type PlannedNotification,
} from './planner';

const NOW = new Date('2026-12-09T05:00:00Z'); // Wed 06:00 Berlin

function habit(overrides: Partial<Habit> = {}): Habit {
  return {
    id: '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12',
    user_id: '9b2f6c1e-2d4a-4c7e-8f10-1a2b3c4d5e6f',
    created_at: '2026-12-01T09:00:00.000Z',
    updated_at: '2026-12-01T09:00:00.000Z',
    server_updated_at: null,
    deleted_at: null,
    title: 'Laufen',
    icon: 'dumbbell',
    color: '#5CC8FF',
    area_id: null,
    schedule_type: 'daily',
    weekdays: [],
    target_per_week: null,
    streak_mode: 'strict',
    freezes_per_week: 1,
    reminder_time: '07:30',
    active: true,
    ...overrides,
  };
}

const logs = (entries: Record<string, HabitLogStatus>) =>
  new Map([[habit().id, new Map(Object.entries(entries))]]);

describe('habit notifications', () => {
  it('plans the reminder time on the next days in Berlin time', () => {
    const planned = planHabitNotifications([habit()], new Map(), NOW);
    expect(planned).toHaveLength(HABIT_HORIZON_DAYS);
    expect(planned[0]).toMatchObject({
      identifier: `habit|${habit().id}|2026-12-09`,
      fireAt: new Date('2026-12-09T06:30:00Z'),
      title: 'Laufen',
      body: 'Heute abhaken',
      url: `/habit/${habit().id}`,
    });
  });

  it('skips logged days, past times, paused habits and habits without a time', () => {
    const late = new Date('2026-12-09T07:00:00Z');
    expect(
      planHabitNotifications([habit()], logs({ '2026-12-10': 'skipped' }), late).map((p) => p.identifier),
    ).toEqual([`habit|${habit().id}|2026-12-11`]);
    expect(
      planHabitNotifications([habit({ active: false }), habit({ reminder_time: null })], new Map(), NOW),
    ).toEqual([]);
  });

  it('respects weekdays and names the streak', () => {
    const h = habit({ schedule_type: 'weekdays', weekdays: [3, 5] });
    const planned = planHabitNotifications([h], logs({ '2026-12-07': 'done', '2026-12-08': 'done' }), NOW);
    expect(planned.map((p) => p.identifier.slice(-10))).toEqual(['2026-12-09', '2026-12-11']);
    expect(
      planHabitNotifications([habit()], logs({ '2026-12-07': 'done', '2026-12-08': 'done' }), NOW)[0]?.body,
    ).toBe('Serie: 2 Tage · heute abhaken');
  });

  it('stops "X-mal pro Woche" reminders once this week is done', () => {
    const h = habit({ schedule_type: 'times_per_week', target_per_week: 2 });
    const planned = planHabitNotifications([h], logs({ '2026-12-07': 'done', '2026-12-08': 'done' }), NOW);
    expect(planned).toEqual([]);
  });

  it('shares the budget with event reminders and is managed by the diff', () => {
    const ev: PlannedNotification = {
      identifier: 'event|a|0',
      fireAt: new Date('2026-12-09T06:00:00Z'),
      title: 'T',
      body: '',
      url: '/event/a',
    };
    const merged = mergePlans([[ev], planHabitNotifications([habit()], new Map(), NOW)], 2);
    expect(merged.map((p) => p.identifier)).toEqual(['event|a|0', `habit|${habit().id}|2026-12-09`]);
    const diff = diffSchedule(
      [
        { identifier: `habit|${habit().id}|2026-12-01`, signature: 'x' },
        { identifier: 'alarm-2026-12-09', signature: 'x' },
      ],
      merged,
    );
    expect(diff.cancel).toEqual([`habit|${habit().id}|2026-12-01`]);
  });
});

describe('check-in notifications', () => {
  it('plans open check-ins that are still ahead', () => {
    const planned = planCheckinNotifications(
      [
        { day: '2026-12-08', fireAt: new Date('2026-12-08T19:00:00Z'), done: false, openHabits: 0 },
        { day: '2026-12-09', fireAt: new Date('2026-12-09T19:00:00Z'), done: true, openHabits: 0 },
        { day: '2026-12-10', fireAt: new Date('2026-12-10T19:00:00Z'), done: false, openHabits: 2 },
      ],
      NOW,
    );
    expect(planned).toEqual([
      {
        identifier: 'checkin-2026-12-10',
        fireAt: new Date('2026-12-10T19:00:00Z'),
        title: 'Abend-Check-in',
        body: 'Wie war dein Tag? 2 Habits sind noch offen.',
        url: '/checkin?day=2026-12-10',
      },
    ]);
    expect(checkinBody(1)).toBe('Wie war dein Tag? 1 Habit ist noch offen.');
  });

  it('is owned by the diff like event reminders', () => {
    const diff = diffSchedule([{ identifier: 'checkin-2026-12-01', signature: 'x' }], []);
    expect(diff.cancel).toEqual(['checkin-2026-12-01']);
  });
});
