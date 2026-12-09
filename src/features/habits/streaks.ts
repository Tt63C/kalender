/**
 * Habit streaks, weekly progress and heatmap (PROMPT.md §7.6). Pure functions over local days.
 *
 * Rules (also in docs/DECISIONS.md "Habits"):
 * - A habit counts from the day it was created (Europe/Berlin); earlier days are "none".
 * - Due days: daily → every day; weekdays → the chosen ISO weekdays; times_per_week → no fixed days,
 *   the week counts (target_per_week done days).
 * - "skipped" is a deliberate pause: it neither extends nor breaks a streak.
 * - Today never breaks a streak while it is still open.
 * - strict: a missed due day resets the streak to 0.
 * - freeze: up to freezes_per_week missed due days per ISO week are covered by a joker ("freeze") and keep
 *   the streak alive without adding to it. Jokers are computed, not stored.
 * - weekly_target, and every times_per_week habit: the streak counts weeks in which the target was met;
 *   the running week counts once met and never breaks it. times_per_week + freeze tolerates a shortfall of
 *   up to freezes_per_week in a week (that week keeps the streak without adding to it).
 */
import type { HABIT_LOG_STATUSES, HABIT_SCHEDULE_TYPES, STREAK_MODES } from '@/shared/models/enums';
import { addDays, diffDays, isoWeekday, startOfWeek, type Day } from '@/shared/utils/wallTime';

export type HabitLogStatus = (typeof HABIT_LOG_STATUSES)[number];

export type HabitRules = {
  schedule_type: (typeof HABIT_SCHEDULE_TYPES)[number];
  weekdays: number[];
  target_per_week: number | null;
  streak_mode: (typeof STREAK_MODES)[number];
  freezes_per_week: number;
  /** First local day the habit counts. */
  startDay: Day;
};

/** Log status per local day. */
export type LogMap = ReadonlyMap<Day, HabitLogStatus>;

export type Streak = { current: number; best: number; unit: 'days' | 'weeks' };

export function isDueDay(rules: HabitRules, day: Day): boolean {
  if (rules.schedule_type === 'daily') return true;
  if (rules.schedule_type === 'weekdays') return rules.weekdays.includes(isoWeekday(day));
  return true;
}

/** Done days needed in a full ISO week. */
export function weeklyTarget(rules: HabitRules): number {
  if (rules.schedule_type === 'times_per_week') return rules.target_per_week ?? 1;
  if (rules.schedule_type === 'daily') return rules.target_per_week ?? 7;
  return rules.target_per_week ?? Math.max(rules.weekdays.length, 1);
}

function countsWeeks(rules: HabitRules): boolean {
  return rules.schedule_type === 'times_per_week' || rules.streak_mode === 'weekly_target';
}

function doneInRange(logs: LogMap, from: Day, toInclusive: Day): number {
  let n = 0;
  for (let d = from; diffDays(d, toInclusive) >= 0; d = addDays(d, 1)) {
    if (logs.get(d) === 'done') n += 1;
  }
  return n;
}

function possibleDays(rules: HabitRules, from: Day, toInclusive: Day): number {
  let n = 0;
  for (let d = from; diffDays(d, toInclusive) >= 0; d = addDays(d, 1)) {
    if (isDueDay(rules, d)) n += 1;
  }
  return n;
}

function dayStreak(rules: HabitRules, logs: LogMap, today: Day): Streak {
  let current = 0;
  let best = 0;
  let jokersLeft = rules.freezes_per_week;
  let week = startOfWeek(rules.startDay);

  for (let d = rules.startDay; diffDays(d, today) >= 0; d = addDays(d, 1)) {
    const weekOfDay = startOfWeek(d);
    if (weekOfDay !== week) {
      week = weekOfDay;
      jokersLeft = rules.freezes_per_week;
    }
    if (!isDueDay(rules, d)) continue;
    const status = logs.get(d);
    if (status === 'done') {
      current += 1;
    } else if (status === 'skipped' || status === 'freeze' || d === today) {
      // neutral: pause, stored joker, or today still open
    } else if (rules.streak_mode === 'freeze' && jokersLeft > 0) {
      jokersLeft -= 1;
    } else {
      current = 0;
    }
    best = Math.max(best, current);
  }
  return { current, best, unit: 'days' };
}

function weekStreak(rules: HabitRules, logs: LogMap, today: Day): Streak {
  const target = weeklyTarget(rules);
  const tolerance =
    rules.schedule_type === 'times_per_week' && rules.streak_mode === 'freeze' ? rules.freezes_per_week : 0;
  const thisWeek = startOfWeek(today);
  let current = 0;
  let best = 0;

  for (let w = startOfWeek(rules.startDay); diffDays(w, thisWeek) >= 0; w = addDays(w, 7)) {
    const from = diffDays(w, rules.startDay) > 0 ? rules.startDay : w;
    const end = w === thisWeek ? today : addDays(w, 6);
    const done = doneInRange(logs, from, end);
    // A first, partial week only needs as many days as it still had (due days for fixed schedules).
    const needed = from === w ? target : Math.min(target, possibleDays(rules, from, addDays(w, 6)));
    if (done >= needed) current += 1;
    else if (w === thisWeek) {
      // running week: not met yet, but it cannot break the streak
    } else if (needed - done <= tolerance) {
      // covered by jokers: keeps the streak, adds nothing
    } else current = 0;
    best = Math.max(best, current);
  }
  return { current, best, unit: 'weeks' };
}

export function computeStreak(rules: HabitRules, logs: LogMap, today: Day): Streak {
  if (diffDays(rules.startDay, today) < 0)
    return { current: 0, best: 0, unit: countsWeeks(rules) ? 'weeks' : 'days' };
  return countsWeeks(rules) ? weekStreak(rules, logs, today) : dayStreak(rules, logs, today);
}

/** Done days in the ISO week of `today` against the week's target. */
export function weeklyProgress(
  rules: HabitRules,
  logs: LogMap,
  today: Day,
): { done: number; target: number } {
  const weekStart = startOfWeek(today);
  return { done: doneInRange(logs, weekStart, addDays(weekStart, 6)), target: weeklyTarget(rules) };
}

export type HeatCell = {
  day: Day;
  state: 'done' | 'skipped' | 'freeze' | 'missed' | 'open' | 'rest' | 'before' | 'future';
};

export const HEATMAP_WEEKS = 26;

/**
 * Cells for the last `weeks` ISO weeks up to the week of `today`, one array of 7 days (Mon–Sun) per week,
 * oldest first. "rest" = not a due day, "open" = due today and not done yet, "missed" = due and not done.
 */
export function heatmap(rules: HabitRules, logs: LogMap, today: Day, weeks = HEATMAP_WEEKS): HeatCell[][] {
  const first = addDays(startOfWeek(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i): HeatCell => {
      const day = addDays(first, w * 7 + i);
      if (diffDays(day, today) < 0) return { day, state: 'future' };
      if (diffDays(rules.startDay, day) < 0) return { day, state: 'before' };
      const status = logs.get(day);
      if (status !== undefined) return { day, state: status };
      if (rules.schedule_type !== 'times_per_week' && !isDueDay(rules, day)) return { day, state: 'rest' };
      if (day === today) return { day, state: 'open' };
      return { day, state: rules.schedule_type === 'times_per_week' ? 'rest' : 'missed' };
    }),
  );
}
