import { useMemo } from 'react';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import type { Mode } from '@/features/areas/mode';
import type { Day } from '@/shared/utils/wallTime';

import { appEventItems, compareItems, type CalendarItem } from './items';
import { useExternalItems } from './useExternalItems';
import { rangeOfDays } from './views';

export type CalendarItemsResult = {
  items: CalendarItem[];
  loading: boolean;
  error: Error | null;
};

/**
 * All items (app events + iCloud) of the given days, filtered by mode and optionally one area.
 * Loaders return plain rows; expansion into dated items happens here (see useData).
 */
export function useCalendarItems(days: Day[], mode: Mode, areaId?: string): CalendarItemsResult {
  const repos = useRepos();
  const first = days[0] ?? '';
  const last = days[days.length - 1] ?? '';
  const range = useMemo(() => rangeOfDays([first, last]), [first, last]);

  const events = useData(['events'], ['events-range', first, last], () => repos.events.listInRange(range));
  const areas = useData(['areas'], ['areas-all'], () => repos.areas.list({ includeArchived: true }));
  const external = useExternalItems(range, mode, areas.data);

  const items = useMemo(() => {
    const areaMap = new Map((areas.data ?? []).map((a) => [a.id, a]));
    const all = [...appEventItems(events.data ?? [], areaMap, range, mode), ...external.items];
    const filtered = areaId === undefined ? all : all.filter((i) => i.areaId === areaId);
    return filtered.sort(compareItems);
  }, [events.data, areas.data, external.items, range, mode, areaId]);

  return {
    items,
    loading: events.loading || areas.loading || external.loading,
    error: events.error ?? areas.error ?? external.error,
  };
}
