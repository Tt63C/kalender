/**
 * iCloud events on the iPhone: read straight from EventKit (offline, always current), reloaded when
 * the EventKit database changes. The web reads the mirror instead (useExternalItems.ts).
 */
import { useEffect, useMemo, useState } from 'react';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import type { Mode } from '@/features/areas/mode';
import type { Area } from '@/features/areas/repository';
import { fetchOccurrences, onEventKitChange } from '@/features/ical/eventKit';

import { externalItems } from './externalItems';
import type { ExternalItemsResult } from './useExternalItems';

export type { ExternalItemsResult } from './useExternalItems';

export function useExternalItems(
  range: { start: Date; end: Date },
  mode: Mode,
  areas: Area[] | undefined,
): ExternalItemsResult {
  const { ical } = useRepos();
  const [revision, setRevision] = useState(0);
  useEffect(() => onEventKitChange(() => setRevision((r) => r + 1)), []);

  const start = range.start.toISOString();
  const end = range.end.toISOString();
  const meta = useData(['external_event_meta'], ['external-meta'], () => ical.listMeta());
  const occurrences = useData(['calendar_mappings'], ['eventkit', start, end, revision], async () => {
    const mappings = await ical.listMappings();
    const list = await fetchOccurrences({ start: new Date(start), end: new Date(end) }, mappings);
    // useData loaders return JSON-safe data: dates as ISO strings.
    return {
      mappings,
      list: list.map((o) => ({ ...o, start: o.start.toISOString(), end: o.end.toISOString() })),
    };
  });

  const items = useMemo(
    () =>
      externalItems(
        (occurrences.data?.list ?? []).map((o) => ({ ...o, start: new Date(o.start), end: new Date(o.end) })),
        {
          meta: new Map((meta.data ?? []).map((m) => [m.external_key, m])),
          mappings: occurrences.data?.mappings ?? [],
          areas: new Map((areas ?? []).map((a) => [a.id, a])),
          mode,
          readOnly: false,
        },
      ),
    [occurrences.data, meta.data, areas, mode],
  );

  return {
    items,
    loading: occurrences.loading || meta.loading,
    error: occurrences.error ?? meta.error,
  };
}
