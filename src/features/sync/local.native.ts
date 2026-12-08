/** LocalSyncStore on the iPhone's SQLite database (Drizzle). */
import { and, asc, count, eq, getTableColumns, gt, isNotNull, lt, notInArray, type SQL } from 'drizzle-orm';
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core';

import { db } from '@/db/client';
import { sync_state, syncedTables } from '@/db/schema';
import type { Row } from '@/data/types';
import { TABLE_NAMES, type TableName } from '@/shared/models/tables';

import type { LocalRow, LocalSyncStore, TableSyncState } from './types';

/** sync_state row that stores the time of the last server purge (not a table name). */
const PURGE_KEY = '$purge';

type Columns = Record<string, SQLiteColumn> & {
  id: SQLiteColumn;
  updated_at: SQLiteColumn;
  deleted_at: SQLiteColumn;
  _dirty: SQLiteColumn;
};

function tableOf(name: TableName): { table: SQLiteTable; c: Columns } {
  const table = syncedTables[name] as unknown as SQLiteTable;
  return { table, c: getTableColumns(table) as unknown as Columns };
}

function toRow<T extends TableName>(record: Record<string, unknown>): LocalRow<T> {
  const { _dirty: dirty, ...row } = record;
  return { row: row as unknown as Row<T>, dirty: dirty === 1 };
}

async function readState(key: string) {
  const rows = await db.select().from(sync_state).where(eq(sync_state.table_name, key)).limit(1);
  return rows[0];
}

async function writeState(key: string, values: Omit<typeof sync_state.$inferInsert, 'table_name'>) {
  await db
    .insert(sync_state)
    .values({ table_name: key, ...values })
    .onConflictDoUpdate({ target: sync_state.table_name, set: values });
}

export function createLocalSyncStore(): LocalSyncStore {
  return {
    async dirtyRows<T extends TableName>(name: T, afterId: string | null, limit: number) {
      const { table, c } = tableOf(name);
      const where: SQL[] = [eq(c._dirty, 1)];
      if (afterId !== null) where.push(gt(c.id, afterId));
      const rows = (await db
        .select()
        .from(table)
        .where(and(...where))
        .orderBy(asc(c.id))
        .limit(limit)) as Record<string, unknown>[];
      return rows.map((r) => toRow<T>(r).row);
    },

    async markClean(name, pushed) {
      if (pushed.length === 0) return;
      const { table, c } = tableOf(name);
      await db.transaction(async (tx) => {
        for (const p of pushed) {
          await tx
            .update(table)
            .set({ _dirty: 0 } as never)
            .where(and(eq(c.id, p.id), eq(c.updated_at, p.updated_at)));
        }
      });
    },

    async countDirty() {
      let total = 0;
      for (const name of TABLE_NAMES) {
        const { table, c } = tableOf(name);
        const [result] = await db.select({ n: count() }).from(table).where(eq(c._dirty, 1));
        total += result?.n ?? 0;
      }
      return total;
    },

    async applyRemote<T extends TableName>(
      name: T,
      rows: Row<T>[],
      shouldApply: (local: LocalRow<T> | null, remote: Row<T>) => boolean,
    ) {
      if (rows.length === 0) return 0;
      const { table, c } = tableOf(name);
      let written = 0;
      await db.transaction(async (tx) => {
        for (const row of rows) {
          const existing = (await tx.select().from(table).where(eq(c.id, row.id)).limit(1)) as Record<
            string,
            unknown
          >[];
          const local = existing[0] === undefined ? null : toRow<T>(existing[0]);
          if (!shouldApply(local, row)) continue;
          const values: Record<string, unknown> = { ...(row as Record<string, unknown>), _dirty: 0 };
          const { id: _id, ...update } = values;
          await tx
            .insert(table)
            .values(values as never)
            .onConflictDoUpdate({ target: c.id, set: update as never });
          written += 1;
        }
      });
      return written;
    },

    async removeMissing(name, keep) {
      const { table, c } = tableOf(name);
      const ids = [...keep];
      const where = ids.length > 0 ? and(eq(c._dirty, 0), notInArray(c.id, ids)) : eq(c._dirty, 0);
      const removed = await db.delete(table).where(where).returning({ id: c.id });
      return removed.length;
    },

    async purgeDeleted(name, before) {
      const { table, c } = tableOf(name);
      const removed = await db
        .delete(table)
        .where(and(eq(c._dirty, 0), isNotNull(c.deleted_at), lt(c.deleted_at, before)))
        .returning({ id: c.id });
      return removed.length;
    },

    async getState(name): Promise<TableSyncState> {
      const row = await readState(name);
      return {
        cursor:
          row?.cursor_server_updated_at != null && row.cursor_id != null
            ? { serverUpdatedAt: row.cursor_server_updated_at, id: row.cursor_id }
            : null,
        lastPulledAt: row?.last_pulled_at ?? null,
      };
    },

    async setState(name, state) {
      await writeState(name, {
        cursor_server_updated_at: state.cursor?.serverUpdatedAt ?? null,
        cursor_id: state.cursor?.id ?? null,
        last_pulled_at: state.lastPulledAt,
      });
    },

    async getLastPurge() {
      return (await readState(PURGE_KEY))?.last_pulled_at ?? null;
    },

    async setLastPurge(at) {
      await writeState(PURGE_KEY, { cursor_server_updated_at: null, cursor_id: null, last_pulled_at: at });
    },
  };
}
