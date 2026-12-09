/**
 * Habits and their daily logs (PROMPT.md §7.6). A log row per habit and local day; its id is derived from
 * (habit, day), so iPhone and PC write the same row instead of colliding on unique(habit_id, day).
 */
import {
  baseColumns,
  commit,
  load,
  softDelete,
  touched,
  write,
  type ChangeSet,
  type RepoContext,
} from '@/data/rows';
import { stableId } from '@/data/stableId';
import type { Row } from '@/data/types';
import { dayOf, type Day } from '@/shared/utils/wallTime';

import type { HabitLogStatus, HabitRules, LogMap } from './streaks';

export type Habit = Row<'habits'>;
export type HabitLog = Row<'habit_logs'>;

/** Fields the habit form edits. */
export type HabitInput = Pick<
  Habit,
  | 'title'
  | 'icon'
  | 'color'
  | 'area_id'
  | 'schedule_type'
  | 'weekdays'
  | 'target_per_week'
  | 'streak_mode'
  | 'freezes_per_week'
  | 'reminder_time'
>;

export function habitRules(habit: Habit): HabitRules {
  return {
    schedule_type: habit.schedule_type,
    weekdays: habit.weekdays,
    target_per_week: habit.target_per_week,
    streak_mode: habit.streak_mode,
    freezes_per_week: habit.freezes_per_week,
    startDay: dayOf(new Date(habit.created_at)),
  };
}

/** Normalizes form input: weekdays only for "weekdays", a target only where it is used. */
export function normalizeHabitInput(input: HabitInput): HabitInput {
  const weekdays =
    input.schedule_type === 'weekdays' ? [...new Set(input.weekdays)].sort((a, b) => a - b) : [];
  const target =
    input.schedule_type === 'times_per_week'
      ? (input.target_per_week ?? 3)
      : input.streak_mode === 'weekly_target'
        ? input.target_per_week
        : null;
  return { ...input, title: input.title.trim(), weekdays, target_per_week: target };
}

export function logMap(logs: HabitLog[]): Map<Day, HabitLogStatus> {
  return new Map(logs.map((l) => [l.day, l.status]));
}

/** Log maps per habit id. */
export function logsByHabit(logs: HabitLog[]): Map<string, Map<Day, HabitLogStatus>> {
  const out = new Map<string, Map<Day, HabitLogStatus>>();
  for (const l of logs) {
    const map = out.get(l.habit_id) ?? new Map<Day, HabitLogStatus>();
    map.set(l.day, l.status);
    out.set(l.habit_id, map);
  }
  return out;
}

export function createHabitRepository(ctx: RepoContext) {
  const logId = (habitId: string, day: Day) => stableId(ctx.store.userId, 'habit_logs', `${habitId}|${day}`);

  /** Active habits first, then paused ones; each group in creation order. */
  async function listHabits(): Promise<Habit[]> {
    const all = await ctx.store.list('habits', { orderBy: { column: 'created_at' } });
    return [...all.filter((h) => h.active), ...all.filter((h) => !h.active)];
  }

  function listLogs(fromDay: Day, habitId?: string): Promise<HabitLog[]> {
    return ctx.store.list('habit_logs', {
      ...(habitId !== undefined ? { eq: { habit_id: habitId } } : {}),
      since: { column: 'day', value: fromDay },
    });
  }

  return {
    list: listHabits,

    get(id: string): Promise<Habit | null> {
      return ctx.store.get('habits', id);
    },

    async create(input: HabitInput): Promise<{ id: string; changes: ChangeSet }> {
      const row: Habit = { ...baseColumns(ctx), ...normalizeHabitInput(input), active: true };
      return { id: row.id, changes: await commit(ctx, [write('habits', row)]) };
    },

    async update(id: string, input: HabitInput): Promise<ChangeSet> {
      const row = await load(ctx, 'habits', id);
      return commit(ctx, [write('habits', touched(ctx, row, normalizeHabitInput(input)))]);
    },

    /** Pausing keeps the history; a paused habit has no reminders and is not due. */
    async setActive(id: string, active: boolean): Promise<ChangeSet> {
      const row = await load(ctx, 'habits', id);
      return commit(ctx, [write('habits', touched(ctx, row, { active }))]);
    },

    remove(id: string): Promise<ChangeSet> {
      return softDelete(ctx, 'habits', [id]);
    },

    /**
     * All habits with every log since the earliest creation day, grouped per habit (streaks need the
     * whole history).
     */
    async loadOverview(): Promise<{ habits: Habit[]; logs: HabitLog[] }> {
      const habits = await listHabits();
      if (habits.length === 0) return { habits, logs: [] };
      const first = habits.map((h) => dayOf(new Date(h.created_at))).reduce((a, b) => (a < b ? a : b));
      return { habits, logs: await listLogs(first) };
    },

    /** Logs since `fromDay` (inclusive), all habits or one. */
    listLogs,

    /** Sets or clears (null) the status of one day. Clearing is a soft delete of the log row. */
    /**
     * Ticks a habit from a template appointment (PROMPT.md §13.4) unless the day already has a log, also a
     * removed one: what the user corrected in the check-in stays.
     */
    async autoTick(habitId: string, day: Day): Promise<ChangeSet> {
      const id = logId(habitId, day);
      if ((await ctx.store.get('habit_logs', id)) !== null) return { entries: [] };
      return commit(ctx, [
        write('habit_logs', { ...baseColumns(ctx), id, habit_id: habitId, day, status: 'done' }),
      ]);
    },

    async setLog(habitId: string, day: Day, status: HabitLogStatus | null): Promise<ChangeSet> {
      const id = logId(habitId, day);
      const existing = await ctx.store.get('habit_logs', id);
      const ts = ctx.now().toISOString();
      if (status === null) {
        if (existing === null || existing.deleted_at !== null) return { entries: [] };
        return commit(ctx, [write('habit_logs', { ...existing, deleted_at: ts, updated_at: ts })]);
      }
      const row: HabitLog =
        existing === null
          ? { ...baseColumns(ctx), id, habit_id: habitId, day, status }
          : { ...existing, status, deleted_at: null, updated_at: ts };
      return commit(ctx, [write('habit_logs', row)]);
    },
  };
}

export type HabitRepository = ReturnType<typeof createHabitRepository>;

export type { LogMap };
