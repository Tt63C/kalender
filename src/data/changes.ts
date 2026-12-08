/**
 * In-process change notifications. Repositories emit after every write; screens re-query
 * (useData), the sync engine schedules a push 2 s after local changes (PROMPT.md §6).
 */
import type { TableName } from '@/shared/models/tables';

/** "local": the user changed data on this device. "sync": the sync engine applied remote rows. */
export type ChangeOrigin = 'local' | 'sync';
type Listener = (tables: ReadonlySet<TableName>, origin: ChangeOrigin) => void;

const listeners = new Set<Listener>();

export function onDataChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitDataChange(tables: Iterable<TableName>, origin: ChangeOrigin): void {
  const set = new Set(tables);
  if (set.size === 0) return;
  for (const listener of [...listeners]) listener(set, origin);
}
