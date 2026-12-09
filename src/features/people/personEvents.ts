/** A person's shared appointments (PROMPT.md §7.12): upcoming and past, from the linked events. */
import type { CalendarItem } from '@/features/calendar/items';
import { parseExternalKey } from '@/features/ical/externalKey';

import type { EventPerson } from './repository';

export const PERSON_EVENT_LIMIT = 10;

export function personEvents(
  items: CalendarItem[],
  links: EventPerson[],
  now: Date,
): { upcoming: CalendarItem[]; past: CalendarItem[] } {
  const app = new Set(links.filter((l) => l.target_type === 'event').map((l) => l.target_ref));
  const icloud = new Set(links.filter((l) => l.target_type === 'external_event').map((l) => l.target_ref));
  const linked = items.filter((item) =>
    item.source === 'app' ? app.has(item.ref) : icloud.has(parseExternalKey(item.ref).externalId),
  );
  const upcoming = linked
    .filter((i) => i.end.getTime() > now.getTime())
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .slice(0, PERSON_EVENT_LIMIT);
  const past = linked
    .filter((i) => i.end.getTime() <= now.getTime())
    .sort((a, b) => b.start.getTime() - a.start.getTime())
    .slice(0, PERSON_EVENT_LIMIT);
  return { upcoming, past };
}
