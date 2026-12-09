/** German labels for habits (PROMPT.md §7.6). */
import type { HABIT_SCHEDULE_TYPES, STREAK_MODES } from '@/shared/models/enums';

import type { Habit } from './repository';
import type { HeatCell, Streak } from './streaks';

export const SCHEDULE_LABELS: Record<(typeof HABIT_SCHEDULE_TYPES)[number], string> = {
  daily: 'Täglich',
  weekdays: 'Wochentage',
  times_per_week: 'Pro Woche',
};

export const MODE_LABELS: Record<(typeof STREAK_MODES)[number], string> = {
  strict: 'Streng',
  freeze: 'Joker',
  weekly_target: 'Wochenziel',
};

export const MODE_HINTS: Record<(typeof STREAK_MODES)[number], string> = {
  strict: 'Ein fälliger Tag ohne Haken setzt die Serie auf 0.',
  freeze: 'Verpasste Tage verbrauchen automatisch einen Joker der Woche, die Serie bleibt.',
  weekly_target: 'Die Serie zählt Wochen, in denen du dein Ziel erreicht hast.',
};

/** Index 0 = Monday (ISO weekday 1). */
export const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const;

export function scheduleText(habit: Pick<Habit, 'schedule_type' | 'weekdays' | 'target_per_week'>): string {
  if (habit.schedule_type === 'daily') return 'Täglich';
  if (habit.schedule_type === 'times_per_week') return `${habit.target_per_week ?? 1}× pro Woche`;
  if (habit.weekdays.length === 7) return 'Täglich';
  if (habit.weekdays.length === 5 && habit.weekdays.every((d) => d <= 5)) return 'Werktags';
  return habit.weekdays.map((d) => WEEKDAY_SHORT[d - 1]).join(' · ');
}

export function streakText(streak: Pick<Streak, 'current' | 'unit'>): string {
  return streakAmount(streak.current, streak.unit);
}

export function streakAmount(n: number, unit: Streak['unit']): string {
  if (unit === 'weeks') return n === 1 ? '1 Woche' : `${n} Wochen`;
  return n === 1 ? '1 Tag' : `${n} Tage`;
}

export const CELL_LABELS: Record<HeatCell['state'], string> = {
  done: 'erledigt',
  skipped: 'ausgesetzt',
  freeze: 'Joker',
  missed: 'verpasst',
  open: 'heute offen',
  rest: 'nicht fällig',
  before: 'vor dem Start',
  future: 'Zukunft',
};
