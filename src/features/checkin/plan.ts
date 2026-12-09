/** Inputs for the check-in notifications of today and tomorrow (PROMPT.md §7.5). */
import type { Repositories } from '@/data/repositories';
import { habitRules, logsByHabit, type Habit, type HabitLog } from '@/features/habits/repository';
import { isDueDay } from '@/features/habits/streaks';
import type { CheckinPlan } from '@/features/reminders/planner';
import { CHECKIN_DAYS } from '@/features/reminders/planner';
import { gatherItems } from '@/features/reminders/gatherItems';
import { addDays, startOfDay, today, type Day } from '@/shared/utils/wallTime';

import { computeCheckinTime } from './time';

/** Active habits due on `day` that have no log yet. */
export function openHabitsOn(day: Day, habits: Habit[], logs: HabitLog[]): Habit[] {
  const byHabit = logsByHabit(logs);
  return habits.filter((h) => {
    if (!h.active || h.deleted_at !== null) return false;
    const rules = habitRules(h);
    return day >= rules.startDay && isDueDay(rules, day) && !(byHabit.get(h.id)?.has(day) ?? false);
  });
}

export async function buildCheckinPlans(
  repos: Repositories,
  now: Date,
  habitData: { habits: Habit[]; logs: HabitLog[] },
): Promise<CheckinPlan[]> {
  const settings = await repos.settings.get('checkin');
  if (!settings.enabled) return [];
  const first = today(now);
  const days = Array.from({ length: CHECKIN_DAYS }, (_, i) => addDays(first, i));
  const items = await gatherItems(repos, {
    start: startOfDay(first),
    end: startOfDay(addDays(first, CHECKIN_DAYS)),
  });
  const checkinItems = items.map((i) => ({
    start: i.start,
    end: i.end,
    allDay: i.allDay,
    cancelled: i.filmStatus === 'cancelled',
  }));
  return Promise.all(
    days.map(async (day) => ({
      day,
      fireAt: computeCheckinTime(day, checkinItems, settings),
      done: (await repos.checkins.get(day)) !== null,
      openHabits: openHabitsOn(day, habitData.habits, habitData.logs).length,
    })),
  );
}
