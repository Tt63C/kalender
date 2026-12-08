/**
 * iCloud events on the PC: read-only copies from external_event_mirror, written by the iPhone on
 * every sync (PROMPT.md §7.2 "Mirror für den PC"). The iPhone reads EventKit directly
 * (useExternalItems.native.ts).
 */
import { useMemo } from 'react';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import type { Mode } from '@/features/areas/mode';
import type { Area } from '@/features/areas/repository';

import { externalItems, mirrorOccurrences } from './externalItems';
import type { CalendarItem } from './items';

export type ExternalItemsResult = { items: CalendarItem[]; loading: boolean; error: Error | null };

export function useExternalItems(
  range: { start: Date; end: Date },
  mode: Mode,
  areas: Area[] | undefined,
): ExternalItemsResult {
  const { ctx } = useRepos();
  const start = range.start.toISOString();
  const end = range.end.toISOString();
  const mirror = useData(['external_event_mirror'], ['mirror', start, end], () =>
    ctx.store.list('external_event_mirror', { overlaps: { start, end } }),
  );
  const meta = useData(['external_event_meta'], ['external-meta'], () =>
    ctx.store.list('external_event_meta'),
  );
  const mappings = useData(['calendar_mappings'], ['calendar-mappings'], () =>
    ctx.store.list('calendar_mappings'),
  );

  const items = useMemo(
    () =>
      externalItems(mirrorOccurrences(mirror.data ?? []), {
        meta: new Map((meta.data ?? []).map((m) => [m.external_key, m])),
        mappings: mappings.data ?? [],
        areas: new Map((areas ?? []).map((a) => [a.id, a])),
        mode,
        readOnly: true,
      }),
    [mirror.data, meta.data, mappings.data, areas, mode],
  );

  return {
    items,
    loading: mirror.loading || meta.loading || mappings.loading,
    error: mirror.error ?? meta.error ?? mappings.error,
  };
}
