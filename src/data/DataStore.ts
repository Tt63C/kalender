/**
 * Storage behind the repositories (PROMPT.md §4). Repositories hold the domain logic and only
 * talk to this interface:
 * - iOS: createStore.native.ts – local SQLite, writes mark rows dirty, the sync engine pushes them.
 * - Web: createStore.ts – Supabase directly, cached by TanStack Query (IndexedDB).
 * - Tests: testing/memoryStore.ts.
 */
import type { TableName } from '@/shared/models/tables';

import type { Row } from './types';

export type Scalar = string | number | boolean | null;

export type Query = {
  /** Column equals value (null → IS NULL). */
  eq?: Record<string, Scalar>;
  /** Soft-deleted rows: excluded by default. */
  deleted?: 'exclude' | 'only' | 'include';
  /**
   * Tables with start_at/end_at: rows that may overlap [start, end), plus every row with a
   * recurrence rule (the caller expands those). Bounds are toISOString() strings.
   */
  overlaps?: { start: string; end: string };
  /** Column ≥ value (ISO strings compare correctly after normalization). */
  since?: { column: string; value: string };
  /** Case-insensitive substring match on any of the columns. */
  search?: { columns: string[]; text: string };
  orderBy?: { column: string; desc?: boolean };
  limit?: number;
};

export interface DataStore {
  readonly userId: string;
  list<T extends TableName>(table: T, query?: Query): Promise<Row<T>[]>;
  get<T extends TableName>(table: T, id: string): Promise<Row<T> | null>;
  /**
   * Insert or replace by id. The caller sets updated_at. There is no hard delete: deleting is a soft
   * delete (deleted_at), "endgültig löschen" backdates deleted_at so the 30-day cleanup removes the
   * row everywhere – this works offline and syncs like any other change.
   */
  save<T extends TableName>(table: T, rows: Row<T>[]): Promise<void>;
}

/** Escapes % and _ for LIKE/ILIKE patterns. */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
