/** Ticks habits linked to templates once their appointments are over (PROMPT.md §13.4). */
import type { Repositories } from '@/data/repositories';
import { gatherItems } from '@/features/reminders/gatherItems';

import { habitTicks } from './logic';

const LOOKBACK_DAYS = 2;

export async function tickTemplateHabits(repos: Repositories, now: Date): Promise<number> {
  const templates = (await repos.templates.list()).filter((t) => t.habit_id !== null);
  if (templates.length === 0) return 0;
  const items = await gatherItems(repos, {
    start: new Date(now.getTime() - LOOKBACK_DAYS * 86_400_000),
    end: now,
  });
  let ticked = 0;
  for (const tick of habitTicks(items, new Map(templates.map((t) => [t.id, t])), now, LOOKBACK_DAYS)) {
    if ((await repos.habits.autoTick(tick.habitId, tick.day)).entries.length > 0) ticked += 1;
  }
  return ticked;
}
