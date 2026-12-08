/**
 * Web variant of useData: TanStack Query, cache persisted to IndexedDB (DataProvider.web.tsx),
 * so the PWA can show the last loaded data offline. DataProvider invalidates queries whose
 * tables changed.
 */
import { useQuery } from '@tanstack/react-query';

import type { TableName } from '@/shared/models/tables';

import type { DataResult } from './useData';

export type { DataResult } from './useData';

export function useData<T>(
  tables: readonly TableName[],
  key: readonly unknown[],
  load: () => Promise<T>,
): DataResult<T> {
  const query = useQuery({ queryKey: ['data', [...tables], ...key], queryFn: load });
  return { data: query.data, error: query.error, loading: query.isPending };
}
