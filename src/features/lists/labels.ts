/** German labels for lists (PROMPT.md §7.10). */
import { diffDays, type Day } from '@/shared/utils/wallTime';

import type { ListKind } from './repository';

export const KIND_LABELS: Record<ListKind, string> = { checklist: 'Checkliste', list: 'Liste' };

const shortDate = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

export type DueTone = 'overdue' | 'today' | 'soon' | 'later';

/** "Heute", "Morgen", "Fr., 12. Dez." – with a tone for the color. */
export function dueLabel(due: Day, today: Day): { text: string; tone: DueTone } {
  const days = diffDays(today, due);
  const date = shortDate.format(new Date(`${due}T00:00:00Z`));
  if (days < 0) return { text: days === -1 ? 'Gestern' : `Überfällig · ${date}`, tone: 'overdue' };
  if (days === 0) return { text: 'Heute', tone: 'today' };
  if (days === 1) return { text: 'Morgen', tone: 'soon' };
  return { text: date, tone: days <= 6 ? 'soon' : 'later' };
}
