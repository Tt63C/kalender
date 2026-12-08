import { router } from 'expo-router';

import type { CalendarItem } from '../items';

/** Opens the detail screen of an item (app event occurrence or iCloud event). */
export function openItem(item: CalendarItem): void {
  if (item.source === 'app') {
    router.push({ pathname: '/event/[id]', params: { id: item.ref, start: item.originalStart } });
  } else {
    router.push({ pathname: '/external/[key]', params: { key: item.ref } });
  }
}

/** Opens the form for a new event, optionally prefilled with a start time and area. */
export function openNewEvent(params: { start?: Date; allDay?: boolean; areaId?: string } = {}): void {
  router.push({
    pathname: '/event/new',
    params: {
      ...(params.start !== undefined ? { start: params.start.toISOString() } : {}),
      ...(params.allDay === true ? { allDay: '1' } : {}),
      ...(params.areaId !== undefined ? { areaId: params.areaId } : {}),
    },
  });
}
