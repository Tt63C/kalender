/**
 * In-memory DataStore for unit tests of repositories. Implements the same query semantics as the
 * SQLite and Supabase stores.
 */
import type { TableName } from '@/shared/models/tables';

import type { DataStore, Query } from '../DataStore';
import type { Row } from '../types';

type AnyRow = Record<string, unknown> & { id: string };

function matches(row: AnyRow, query: Query): boolean {
  const deleted = query.deleted ?? 'exclude';
  if (deleted === 'exclude' && row.deleted_at !== null) return false;
  if (deleted === 'only' && row.deleted_at === null) return false;
  for (const [column, value] of Object.entries(query.eq ?? {})) {
    if ((row[column] ?? null) !== value) return false;
  }
  if (query.overlaps !== undefined) {
    const isSeries = typeof row.rrule === 'string';
    const start = row.start_at as string;
    const end = row.end_at as string;
    if (!isSeries && !(start < query.overlaps.end && end >= query.overlaps.start)) return false;
  }
  if (query.since !== undefined) {
    const value = row[query.since.column];
    if (typeof value !== 'string' || value < query.since.value) return false;
  }
  if (query.search !== undefined) {
    const needle = query.search.text.toLowerCase();
    const hit = query.search.columns.some((c) => {
      const value = row[c];
      return typeof value === 'string' && value.toLowerCase().includes(needle);
    });
    if (!hit) return false;
  }
  return true;
}

export class MemoryStore implements DataStore {
  readonly tables = new Map<TableName, Map<string, AnyRow>>();

  constructor(readonly userId: string) {}

  private table(name: TableName): Map<string, AnyRow> {
    let t = this.tables.get(name);
    if (t === undefined) {
      t = new Map();
      this.tables.set(name, t);
    }
    return t;
  }

  async list<T extends TableName>(table: T, query: Query = {}): Promise<Row<T>[]> {
    let rows = [...this.table(table).values()].filter((r) => matches(r, query));
    if (query.orderBy !== undefined) {
      const { column, desc } = query.orderBy;
      rows = rows.sort((a, b) => {
        const x = a[column] as string | number;
        const y = b[column] as string | number;
        const cmp = x < y ? -1 : x > y ? 1 : 0;
        return desc === true ? -cmp : cmp;
      });
    }
    if (query.limit !== undefined) rows = rows.slice(0, query.limit);
    return structuredClone(rows) as unknown as Row<T>[];
  }

  async get<T extends TableName>(table: T, id: string): Promise<Row<T> | null> {
    const row = this.table(table).get(id);
    return row === undefined ? null : (structuredClone(row) as unknown as Row<T>);
  }

  async save<T extends TableName>(table: T, rows: Row<T>[]): Promise<void> {
    for (const row of rows) {
      const copy = structuredClone(row) as unknown as AnyRow;
      this.table(table).set(copy.id, copy);
    }
  }
}
