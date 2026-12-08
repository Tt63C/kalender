/** All calendar items in a range for the notification planner (app events + iCloud), every mode. */
import type { Repositories } from '@/data/repositories';
import { externalItems } from '@/features/calendar/externalItems';
import { appEventItems, type CalendarItem } from '@/features/calendar/items';
import { fetchOccurrences } from '@/features/ical/eventKit';

export async function gatherItems(
  repos: Repositories,
  range: { start: Date; end: Date },
): Promise<CalendarItem[]> {
  const [events, areaList, mappings, meta] = await Promise.all([
    repos.events.listInRange(range),
    repos.areas.list({ includeArchived: true }),
    repos.ical.listMappings(),
    repos.ical.listMeta(),
  ]);
  const areas = new Map(areaList.map((a) => [a.id, a]));
  const occurrences = await fetchOccurrences(range, mappings);
  return [
    ...appEventItems(events, areas, range, 'all'),
    ...externalItems(occurrences, {
      meta: new Map(meta.map((m) => [m.external_key, m])),
      mappings,
      areas,
      mode: 'all',
      readOnly: false,
    }),
  ];
}
