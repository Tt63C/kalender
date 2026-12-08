/**
 * Shared write helpers for repositories: id/timestamps for new rows, validation against the zod
 * models, change notifications and undo (PROMPT.md §13.6).
 *
 * Every write goes through commit(): it records the previous version of each row, so any user
 * action can be reverted with undoChanges() – including on the PC.
 */
import { tableSchemas, type TableName } from '@/shared/models/tables';

import { emitDataChange } from './changes';
import type { DataStore } from './DataStore';
import type { Row } from './types';

export type RepoContext = {
  store: DataStore;
  now: () => Date;
  newId: () => string;
};

export type Write = { table: TableName; row: Row<TableName> };

/** Typed constructor for a write (keeps table and row type in step). */
export function write<T extends TableName>(table: T, row: Row<T>): Write {
  return { table, row: row as Row<TableName> };
}

export type ChangeSet = {
  entries: { table: TableName; id: string; before: Row<TableName> | null }[];
};

export const EMPTY_CHANGES: ChangeSet = { entries: [] };

/** Shared columns for a new row. */
export function baseColumns(ctx: RepoContext) {
  const ts = ctx.now().toISOString();
  return {
    id: ctx.newId(),
    user_id: ctx.store.userId,
    created_at: ts,
    updated_at: ts,
    server_updated_at: null,
    deleted_at: null,
  };
}

export class InvalidRowError extends Error {
  constructor(
    readonly table: TableName,
    readonly issues: string,
  ) {
    super(`Invalid ${table} row: ${issues}`);
  }
}

/** Validates against the zod model (server_updated_at may still be null locally). */
export function assertValid(table: TableName, row: Row<TableName>): void {
  const candidate = { ...row, server_updated_at: row.server_updated_at ?? row.updated_at };
  const result = tableSchemas[table].safeParse(candidate);
  if (!result.success) {
    throw new InvalidRowError(
      table,
      result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    );
  }
}

/** Validates, saves and notifies. Returns what is needed to undo the writes. */
export async function commit(ctx: RepoContext, writes: Write[]): Promise<ChangeSet> {
  const byTable = new Map<TableName, Row<TableName>[]>();
  const entries: ChangeSet['entries'] = [];
  for (const { table, row } of writes) {
    assertValid(table, row);
    const before = await ctx.store.get(table, row.id);
    entries.push({ table, id: row.id, before });
    byTable.set(table, [...(byTable.get(table) ?? []), row]);
  }
  for (const [table, rows] of byTable) await ctx.store.save(table, rows);
  emitDataChange(byTable.keys(), 'local');
  return { entries };
}

/** Loads a row or throws (repositories only edit rows that exist). */
export async function load<T extends TableName>(ctx: RepoContext, table: T, id: string): Promise<Row<T>> {
  const row = await ctx.store.get(table, id);
  if (row === null) throw new Error(`${table} ${id} not found`);
  return row;
}

/** Row with changes applied and updated_at bumped. */
export function touched<T extends TableName>(ctx: RepoContext, row: Row<T>, patch: Partial<Row<T>>): Row<T> {
  return { ...row, ...patch, updated_at: ctx.now().toISOString() };
}

export async function softDelete<T extends TableName>(
  ctx: RepoContext,
  table: T,
  ids: string[],
): Promise<ChangeSet> {
  const ts = ctx.now().toISOString();
  const writes: Write[] = [];
  for (const id of ids) {
    const row = await load(ctx, table, id);
    writes.push(write(table, { ...row, deleted_at: ts, updated_at: ts }));
  }
  return commit(ctx, writes);
}

export async function restore<T extends TableName>(
  ctx: RepoContext,
  table: T,
  ids: string[],
): Promise<ChangeSet> {
  const writes: Write[] = [];
  for (const id of ids) {
    const row = await load(ctx, table, id);
    writes.push(write(table, touched(ctx, row, { deleted_at: null } as Partial<Row<T>>)));
  }
  return commit(ctx, writes);
}

/**
 * Reverts a change set: previous versions come back with a fresh updated_at (so they win
 * last-write-wins on every device), rows that did not exist before are soft-deleted.
 */
export async function undoChanges(ctx: RepoContext, changes: ChangeSet): Promise<void> {
  const ts = ctx.now().toISOString();
  const writes: Write[] = [];
  for (const entry of [...changes.entries].reverse()) {
    if (entry.before === null) {
      const current = await ctx.store.get(entry.table, entry.id);
      if (current !== null && current.deleted_at === null) {
        writes.push(write(entry.table, { ...current, deleted_at: ts, updated_at: ts }));
      }
    } else {
      writes.push(write(entry.table, { ...entry.before, updated_at: ts }));
    }
  }
  if (writes.length > 0) await commit(ctx, writes);
}

export function mergeChanges(...sets: ChangeSet[]): ChangeSet {
  return { entries: sets.flatMap((s) => s.entries) };
}
