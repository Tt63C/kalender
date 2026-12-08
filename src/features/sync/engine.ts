/**
 * Sync engine (PROMPT.md §6, iOS only): push dirty rows, then pull changes per table.
 *
 * - Push: batches of 100. A failing batch is retried row by row, so one row the server rejects
 *   does not block the others; rejected rows stay dirty (never drop data) and are reported.
 * - Pull: keyset pages of 500 by (server_updated_at, id) – ties in server_updated_at are possible
 *   (docs/DECISIONS.md). Every row is validated with zod; invalid rows are skipped and reported.
 *   The cursor is stored after every page, so an aborted sync continues where it stopped.
 * - Conflicts: last-write-wins by updated_at (the server enforces the same with keep_newer_row).
 * - Deletions are soft; rows deleted more than 30 days ago are purged on both sides once a day.
 *   A table not pulled for longer than that is pulled completely and rows the server no longer
 *   has are removed locally (they were purged in between).
 */
import { normalizeRow } from '@/data/timestamps';
import type { Row } from '@/data/types';
import { TABLE_NAMES, tableSchemas, type TableName } from '@/shared/models/tables';

import type { Cursor, LocalRow, LocalSyncStore, RemoteSyncStore } from './types';

export const PUSH_BATCH = 100;
export const PULL_PAGE = 500;
export const PURGE_AFTER_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export type SyncIssue = { table: TableName; id: string; message: string };

export type SyncReport = {
  pushed: number;
  pulled: number;
  /** Rows the server refused; they stay dirty and are retried next time. */
  rejected: SyncIssue[];
  /** Pulled rows that failed validation and were skipped. */
  invalid: SyncIssue[];
  /** Tables whose local data changed (for UI refresh). */
  changedTables: Set<TableName>;
  fullResync: TableName[];
};

export class SyncAbortedError extends Error {
  constructor() {
    super('Sync abgebrochen');
  }
}

/** Last-write-wins: remote wins unless the local row has newer unpushed changes. */
export function shouldApply<T extends TableName>(local: LocalRow<T> | null, remote: Row<T>): boolean {
  if (local === null || !local.dirty) return true;
  return remote.updated_at > local.row.updated_at;
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

type Options = {
  tables?: readonly TableName[];
  now?: () => Date;
  signal?: AbortSignal;
};

function check(signal: AbortSignal | undefined): void {
  if (signal?.aborted === true) throw new SyncAbortedError();
}

async function pushTable(
  local: LocalSyncStore,
  remote: RemoteSyncStore,
  table: TableName,
  report: SyncReport,
  signal: AbortSignal | undefined,
): Promise<void> {
  let afterId: string | null = null;
  for (;;) {
    check(signal);
    const rows: Row<TableName>[] = await local.dirtyRows(table, afterId, PUSH_BATCH);
    if (rows.length === 0) return;
    afterId = rows[rows.length - 1]!.id;
    try {
      await remote.upsert(table, rows);
      await local.markClean(table, rows);
      report.pushed += rows.length;
    } catch (batchError) {
      // Find the rows that fail; if none succeeds the server is unreachable → abort the sync.
      const ok: Row<TableName>[] = [];
      const failed: SyncIssue[] = [];
      for (const row of rows) {
        check(signal);
        try {
          await remote.upsert(table, [row]);
          ok.push(row);
        } catch (e) {
          failed.push({ table, id: row.id, message: errorMessage(e) });
        }
      }
      if (ok.length === 0) throw batchError;
      await local.markClean(table, ok);
      report.pushed += ok.length;
      report.rejected.push(...failed);
    }
    if (rows.length < PUSH_BATCH) return;
  }
}

async function pullTable(
  local: LocalSyncStore,
  remote: RemoteSyncStore,
  table: TableName,
  report: SyncReport,
  now: Date,
  signal: AbortSignal | undefined,
): Promise<void> {
  const state = await local.getState(table);
  const stale =
    state.lastPulledAt !== null && now.getTime() - Date.parse(state.lastPulledAt) > PURGE_AFTER_DAYS * DAY_MS;
  // Not pulled for longer than the purge window: rows may have been purged on the server meanwhile.
  let cursor: Cursor | null = stale ? null : state.cursor;
  const seen = new Set<string>();
  const schema = tableSchemas[table];

  for (;;) {
    check(signal);
    const page = await remote.pullPage(table, cursor, PULL_PAGE);
    if (page.length === 0) break;

    const valid: Row<TableName>[] = [];
    for (const raw of page) {
      const id = typeof raw.id === 'string' ? raw.id : '?';
      seen.add(id);
      const parsed = schema.safeParse(normalizeRow(raw));
      if (parsed.success) {
        valid.push(parsed.data as Row<TableName>);
      } else {
        const message = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
        console.warn(`[sync] invalid ${table} row ${id} skipped: ${message}`);
        report.invalid.push({ table, id, message });
      }
    }
    const written = await local.applyRemote(table, valid, shouldApply);
    if (written > 0) report.changedTables.add(table);
    report.pulled += written;

    const last = page[page.length - 1]!;
    cursor = { serverUpdatedAt: String(last.server_updated_at), id: String(last.id) };
    await local.setState(table, { cursor, lastPulledAt: state.lastPulledAt });
    if (page.length < PULL_PAGE) break;
  }

  if (stale) {
    const removed = await local.removeMissing(table, seen);
    if (removed > 0) report.changedTables.add(table);
    report.fullResync.push(table);
  }
  await local.setState(table, { cursor, lastPulledAt: now.toISOString() });
}

async function purge(
  local: LocalSyncStore,
  remote: RemoteSyncStore,
  tables: readonly TableName[],
  report: SyncReport,
  now: Date,
): Promise<void> {
  const last = await local.getLastPurge();
  if (last !== null && now.getTime() - Date.parse(last) < DAY_MS) return;
  await remote.purgeDeleted();
  const before = new Date(now.getTime() - PURGE_AFTER_DAYS * DAY_MS).toISOString();
  for (const table of tables) {
    if ((await local.purgeDeleted(table, before)) > 0) report.changedTables.add(table);
  }
  await local.setLastPurge(now.toISOString());
}

export async function runSync(
  local: LocalSyncStore,
  remote: RemoteSyncStore,
  options: Options = {},
): Promise<SyncReport> {
  const tables = options.tables ?? TABLE_NAMES;
  const now = (options.now ?? (() => new Date()))();
  const report: SyncReport = {
    pushed: 0,
    pulled: 0,
    rejected: [],
    invalid: [],
    changedTables: new Set(),
    fullResync: [],
  };
  for (const table of tables) await pushTable(local, remote, table, report, options.signal);
  for (const table of tables) await pullTable(local, remote, table, report, now, options.signal);
  check(options.signal);
  await purge(local, remote, tables, report, now);
  return report;
}
