/**
 * Keeps the three schema definitions aligned (PROMPT.md §5):
 * zod models (reference) ↔ Drizzle SQLite schema ↔ Supabase SQL migrations.
 */
import { getTableColumns } from 'drizzle-orm';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { TABLE_NAMES, tableSchemas, type TableName } from '@/shared/models/tables';

import { syncedTables } from './schema';

const LOCAL_ONLY_COLUMNS = ['_dirty'];
/** Columns that are nullable locally (unknown before the first push) but always set on the server. */
const LOCALLY_NULLABLE = new Set(['server_updated_at']);

type SqlColumn = { name: string; notNull: boolean };

/** Minimal parser for the `create table public.x (...)` blocks of our own migrations. */
function parseServerTables(): Map<string, SqlColumn[]> {
  const dir = path.join(__dirname, '..', '..', 'supabase', 'migrations');
  const sql = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => readFileSync(path.join(dir, f), 'utf8'))
    .join('\n');

  const tables = new Map<string, SqlColumn[]>();
  const blockRe = /create table public\.(\w+) \(\n([\s\S]*?)\n\);/g;
  for (const match of sql.matchAll(blockRe)) {
    const [, name, body] = match;
    if (name === undefined || body === undefined) continue;
    const columns: SqlColumn[] = [];
    for (const rawLine of body.split('\n')) {
      const line = rawLine.trim();
      if (line === '' || /^(check|unique|primary key|foreign key|constraint)\b/.test(line)) continue;
      const colMatch = /^(\w+)\s/.exec(line);
      if (colMatch?.[1] === undefined) continue;
      columns.push({ name: colMatch[1], notNull: /\bnot null\b|\bprimary key\b/.test(line) });
    }
    tables.set(name, columns);
  }

  // Later migrations add columns with `alter table public.x\n  add column y ...;`
  const alterRe = /alter table public\.(\w+)\s+add column (\w+)([^;]*);/g;
  for (const match of sql.matchAll(alterRe)) {
    const [, name, column, rest] = match;
    if (name === undefined || column === undefined) continue;
    const columns = tables.get(name);
    if (columns === undefined) throw new Error(`alter table on unknown table ${name}`);
    columns.push({ name: column, notNull: /\bnot null\b/.test(rest ?? '') });
  }
  return tables;
}

const serverTables = parseServerTables();

function zodKeys(table: TableName): string[] {
  return Object.keys(tableSchemas[table].shape).sort();
}

function zodAcceptsNull(table: TableName, column: string): boolean {
  const shape = tableSchemas[table].shape as Record<
    string,
    { safeParse: (v: unknown) => { success: boolean } }
  >;
  const field = shape[column];
  if (field === undefined) throw new Error(`${table}.${column} missing in zod`);
  return field.safeParse(null).success;
}

describe('schema parity', () => {
  it('defines the same tables in zod, Drizzle and SQL', () => {
    expect(Object.keys(syncedTables).sort()).toEqual([...TABLE_NAMES].sort());
    expect([...serverTables.keys()].sort()).toEqual([...TABLE_NAMES].sort());
  });

  describe.each(TABLE_NAMES)('%s', (table) => {
    it('has the same columns in zod and Drizzle (plus local-only columns)', () => {
      const drizzleKeys = Object.keys(getTableColumns(syncedTables[table])).sort();
      expect(drizzleKeys).toEqual([...zodKeys(table), ...LOCAL_ONLY_COLUMNS].sort());
    });

    it('uses property names equal to the SQLite column names', () => {
      for (const [key, column] of Object.entries(getTableColumns(syncedTables[table]))) {
        expect(column.name).toBe(key);
      }
    });

    it('has the same columns in zod and the Supabase migration', () => {
      const sqlColumns = serverTables
        .get(table)
        ?.map((c) => c.name)
        .sort();
      expect(sqlColumns).toEqual(zodKeys(table));
    });

    it('agrees on nullability between zod and SQL', () => {
      for (const column of serverTables.get(table) ?? []) {
        expect({ column: column.name, nullable: zodAcceptsNull(table, column.name) }).toEqual({
          column: column.name,
          nullable: !column.notNull,
        });
      }
    });

    it('agrees on nullability between zod and Drizzle', () => {
      for (const [key, column] of Object.entries(getTableColumns(syncedTables[table]))) {
        if (LOCAL_ONLY_COLUMNS.includes(key) || LOCALLY_NULLABLE.has(key)) continue;
        expect({ column: key, nullable: !column.notNull }).toEqual({
          column: key,
          nullable: zodAcceptsNull(table, key),
        });
      }
    });
  });
});
