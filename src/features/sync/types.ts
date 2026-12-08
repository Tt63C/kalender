/**
 * Interfaces of the sync engine (PROMPT.md §6). The engine only talks to these, so it runs in Jest
 * without a device: local.native.ts (SQLite) and remote.ts (Supabase) implement them for the app,
 * testing.ts in memory for the tests.
 */
import type { TableName } from '@/shared/models/tables';

import type { Row } from '@/data/types';

/** Keyset position of the last pulled row (server_updated_at kept as the exact server string). */
export type Cursor = { serverUpdatedAt: string; id: string };

export type TableSyncState = {
  cursor: Cursor | null;
  /** ISO time of the last completed pull of this table. */
  lastPulledAt: string | null;
};

/** Local row as the engine sees it: the row plus whether it has unpushed changes. */
export type LocalRow<T extends TableName = TableName> = { row: Row<T>; dirty: boolean };

export interface LocalSyncStore {
  /** Dirty rows with id > afterId, ordered by id. */
  dirtyRows<T extends TableName>(table: T, afterId: string | null, limit: number): Promise<Row<T>[]>;
  /** Clears the dirty flag – only where updated_at is still the pushed one (edits during a push stay dirty). */
  markClean(table: TableName, pushed: { id: string; updated_at: string }[]): Promise<void>;
  countDirty(): Promise<number>;
  /**
   * Writes remote rows without marking them dirty. For each row the store re-reads the local row in
   * the same transaction and writes only if `shouldApply(local, remote)` – a local edit made while
   * the page was in flight is never overwritten. Returns how many rows were written.
   */
  applyRemote<T extends TableName>(
    table: T,
    rows: Row<T>[],
    shouldApply: (local: LocalRow<T> | null, remote: Row<T>) => boolean,
  ): Promise<number>;
  /** Removes non-dirty rows whose id is not in `keep` (full resync after a long offline time). */
  removeMissing(table: TableName, keep: ReadonlySet<string>): Promise<number>;
  /** Removes non-dirty rows soft-deleted before `before` (ISO). */
  purgeDeleted(table: TableName, before: string): Promise<number>;
  getState(table: TableName): Promise<TableSyncState>;
  setState(table: TableName, state: TableSyncState): Promise<void>;
  /** Time of the last server purge (ISO) or null. */
  getLastPurge(): Promise<string | null>;
  setLastPurge(at: string): Promise<void>;
}

export interface RemoteSyncStore {
  /** Upsert; rows older than the server version are ignored by the server (keep_newer_row). */
  upsert<T extends TableName>(table: T, rows: Row<T>[]): Promise<void>;
  /** Rows after the cursor in (server_updated_at, id) order, deleted ones included. Raw server JSON. */
  pullPage(table: TableName, after: Cursor | null, limit: number): Promise<Record<string, unknown>[]>;
  /** Deletes the user's rows soft-deleted more than 30 days ago on the server. */
  purgeDeleted(): Promise<void>;
}
