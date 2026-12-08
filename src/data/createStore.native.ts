/**
 * iOS DataStore: reads and writes only the local SQLite database (offline-first, PROMPT.md §4).
 * Every write sets _dirty = 1; the sync engine pushes dirty rows and clears the flag.
 */
import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  gte,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core';

import { db } from '@/db/client';
import { syncedTables } from '@/db/schema';
import type { TableName } from '@/shared/models/tables';

import { likePattern, type DataStore, type Query } from './DataStore';
import type { Row } from './types';

function tableOf(name: TableName): { table: SQLiteTable; columns: Record<string, SQLiteColumn> } {
  const table = syncedTables[name] as unknown as SQLiteTable;
  return { table, columns: getTableColumns(table) as Record<string, SQLiteColumn> };
}

function column(columns: Record<string, SQLiteColumn>, name: string): SQLiteColumn {
  const col = columns[name];
  if (col === undefined) throw new Error(`Unknown column ${name}`);
  return col;
}

function conditions(columns: Record<string, SQLiteColumn>, query: Query): SQL[] {
  const result: SQL[] = [];
  const deleted = query.deleted ?? 'exclude';
  if (deleted === 'exclude') result.push(isNull(column(columns, 'deleted_at')));
  if (deleted === 'only') result.push(isNotNull(column(columns, 'deleted_at')));

  for (const [name, value] of Object.entries(query.eq ?? {})) {
    result.push(value === null ? isNull(column(columns, name)) : eq(column(columns, name), value));
  }

  if (query.overlaps !== undefined) {
    const inRange = and(
      lt(column(columns, 'start_at'), query.overlaps.end),
      gte(column(columns, 'end_at'), query.overlaps.start),
    ) as SQL;
    const rrule = columns.rrule;
    result.push(rrule === undefined ? inRange : (or(inRange, isNotNull(rrule)) as SQL));
  }

  if (query.since !== undefined) result.push(gte(column(columns, query.since.column), query.since.value));

  if (query.search !== undefined) {
    const pattern = likePattern(query.search.text);
    // SQLite LIKE is case-insensitive for ASCII; lower() on both sides covers umlauts as far as SQLite can.
    const parts = query.search.columns.map(
      (c) => sql`lower(${column(columns, c)}) like lower(${pattern}) escape '\\'`,
    );
    result.push(or(...parts) as SQL);
  }
  return result;
}

function stripLocal<T extends TableName>(row: Record<string, unknown>): Row<T> {
  const { _dirty: _ignored, ...rest } = row;
  return rest as unknown as Row<T>;
}

export function createStore(userId: string): DataStore {
  return {
    userId,

    async list<T extends TableName>(name: T, query: Query = {}): Promise<Row<T>[]> {
      const { table, columns } = tableOf(name);
      const where = conditions(columns, query);
      let q = db
        .select()
        .from(table)
        .where(where.length > 0 ? and(...where) : undefined)
        .$dynamic();
      if (query.orderBy !== undefined) {
        const col = column(columns, query.orderBy.column);
        q = q.orderBy(query.orderBy.desc === true ? desc(col) : asc(col));
      }
      if (query.limit !== undefined) q = q.limit(query.limit);
      const rows = (await q) as Record<string, unknown>[];
      return rows.map((r) => stripLocal<T>(r));
    },

    async get<T extends TableName>(name: T, id: string): Promise<Row<T> | null> {
      const { table, columns } = tableOf(name);
      const rows = (await db
        .select()
        .from(table)
        .where(eq(column(columns, 'id'), id))
        .limit(1)) as Record<string, unknown>[];
      const row = rows[0];
      return row === undefined ? null : stripLocal<T>(row);
    },

    async save<T extends TableName>(name: T, rows: Row<T>[]): Promise<void> {
      if (rows.length === 0) return;
      const { table, columns } = tableOf(name);
      await db.transaction(async (tx) => {
        for (const row of rows) {
          const values: Record<string, unknown> = { ...(row as Record<string, unknown>), _dirty: 1 };
          // server_updated_at belongs to the sync engine; never overwrite it from the UI.
          const { id: _id, server_updated_at: _server, ...update } = values;
          await tx
            .insert(table)
            .values(values as never)
            .onConflictDoUpdate({ target: column(columns, 'id'), set: update as never });
        }
      });
    },
  };
}
