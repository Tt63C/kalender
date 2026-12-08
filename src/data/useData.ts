/**
 * Loads data through the repositories and reloads when one of the given tables changes (iOS).
 * The web variant (useData.web.ts) uses TanStack Query with an IndexedDB-persisted cache.
 *
 * Loaders must return JSON-safe data (rows, strings, numbers): the web cache is serialized.
 * Derive Dates and other objects with useMemo in the component.
 */
import { useEffect, useRef, useState } from 'react';

import type { TableName } from '@/shared/models/tables';

import { onDataChange } from './changes';

export type DataResult<T> = {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
};

export function useData<T>(
  tables: readonly TableName[],
  key: readonly unknown[],
  load: () => Promise<T>,
): DataResult<T> {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{ data: T | undefined; error: Error | null; loadedFor: string | null }>({
    data: undefined,
    error: null,
    loadedFor: null,
  });
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const tablesKey = tables.join(',');
  const requestKey = `${tablesKey}|${JSON.stringify(key)}|${version}`;

  useEffect(() => {
    const watched = new Set(tablesKey.split(','));
    return onDataChange((changed) => {
      if ([...changed].some((t) => watched.has(t))) setVersion((v) => v + 1);
    });
  }, [tablesKey]);

  useEffect(() => {
    let active = true;
    loadRef.current().then(
      (data) => {
        if (active) setState({ data, error: null, loadedFor: requestKey });
      },
      (error: unknown) => {
        if (active) {
          setState((s) => ({
            data: s.data,
            error: error instanceof Error ? error : new Error(String(error)),
            loadedFor: requestKey,
          }));
        }
      },
    );
    return () => {
      active = false;
    };
  }, [requestKey]);

  return { data: state.data, error: state.error, loading: state.loadedFor !== requestKey };
}
