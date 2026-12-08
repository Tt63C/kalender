/**
 * In-memory stand-ins for the sync engine tests: a local store with dirty flags and a server that
 * behaves like Supabase (server_updated_at with microseconds and ties, keep_newer_row, keyset paging).
 */
import type { Row } from '@/data/types';
import type { TableName } from '@/shared/models/tables';

import type { Cursor, LocalRow, LocalSyncStore, RemoteSyncStore, TableSyncState } from './types';

type AnyRow = Row<TableName>;

export class FakeLocal implements LocalSyncStore {
  readonly tables = new Map<TableName, Map<string, LocalRow>>();
  readonly states = new Map<TableName, TableSyncState>();
  lastPurge: string | null = null;
  /** Called inside applyRemote before the per-row check, to simulate concurrent UI edits. */
  beforeApply: (() => void) | null = null;

  table(name: TableName): Map<string, LocalRow> {
    let t = this.tables.get(name);
    if (t === undefined) {
      t = new Map();
      this.tables.set(name, t);
    }
    return t;
  }

  /** A write from the UI: marks the row dirty. */
  write(name: TableName, row: AnyRow): void {
    this.table(name).set(row.id, { row: { ...row }, dirty: true });
  }

  rowOf(name: TableName, id: string): LocalRow | undefined {
    return this.table(name).get(id);
  }

  async dirtyRows<T extends TableName>(name: T, afterId: string | null, limit: number): Promise<Row<T>[]> {
    return [...this.table(name).values()]
      .filter((r) => r.dirty && (afterId === null || r.row.id > afterId))
      .map((r) => ({ ...r.row }) as Row<T>)
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, limit);
  }

  async markClean(name: TableName, pushed: { id: string; updated_at: string }[]): Promise<void> {
    for (const p of pushed) {
      const local = this.table(name).get(p.id);
      if (local !== undefined && local.row.updated_at === p.updated_at) local.dirty = false;
    }
  }

  async countDirty(): Promise<number> {
    let n = 0;
    for (const t of this.tables.values()) for (const r of t.values()) if (r.dirty) n += 1;
    return n;
  }

  async applyRemote<T extends TableName>(
    name: T,
    rows: Row<T>[],
    shouldApply: (local: LocalRow<T> | null, remote: Row<T>) => boolean,
  ): Promise<number> {
    this.beforeApply?.();
    let written = 0;
    for (const row of rows) {
      const local = (this.table(name).get(row.id) ?? null) as LocalRow<T> | null;
      if (!shouldApply(local, row)) continue;
      this.table(name).set(row.id, { row: { ...row }, dirty: false });
      written += 1;
    }
    return written;
  }

  async removeMissing(name: TableName, keep: ReadonlySet<string>): Promise<number> {
    let n = 0;
    for (const [id, r] of this.table(name)) {
      if (!r.dirty && !keep.has(id)) {
        this.table(name).delete(id);
        n += 1;
      }
    }
    return n;
  }

  async purgeDeleted(name: TableName, before: string): Promise<number> {
    let n = 0;
    for (const [id, r] of this.table(name)) {
      if (!r.dirty && r.row.deleted_at !== null && r.row.deleted_at < before) {
        this.table(name).delete(id);
        n += 1;
      }
    }
    return n;
  }

  async getState(name: TableName): Promise<TableSyncState> {
    return this.states.get(name) ?? { cursor: null, lastPulledAt: null };
  }

  async setState(name: TableName, state: TableSyncState): Promise<void> {
    this.states.set(name, state);
  }

  async getLastPurge(): Promise<string | null> {
    return this.lastPurge;
  }

  async setLastPurge(at: string): Promise<void> {
    this.lastPurge = at;
  }
}

export class FakeServer implements RemoteSyncStore {
  readonly tables = new Map<TableName, Map<string, Record<string, unknown>>>();
  private tick = 0;
  /** Server clock for purge. */
  now = new Date('2026-12-08T12:00:00Z');
  /** When true, every call fails like a network error. */
  offline = false;
  /** Rows (by id) the server rejects, e.g. a constraint violation. */
  readonly rejectIds = new Set<string>();
  /** Fail the n-th pullPage call (1-based) once. */
  failPullAt: number | null = null;
  pullCalls = 0;
  /** Several rows per upsert get the same server_updated_at (ties, like a batch in one ms). */
  tieBatches = false;

  table(name: TableName): Map<string, Record<string, unknown>> {
    let t = this.tables.get(name);
    if (t === undefined) {
      t = new Map();
      this.tables.set(name, t);
    }
    return t;
  }

  private stamp(): string {
    this.tick += 1;
    const micros = String(this.tick).padStart(6, '0');
    return `2026-12-08T10:00:00.${micros}+00:00`;
  }

  /** A change made on the server side (e.g. by the PC). */
  put(name: TableName, row: AnyRow): void {
    this.table(name).set(row.id, { ...row, server_updated_at: this.stamp() });
  }

  async upsert<T extends TableName>(name: T, rows: Row<T>[]): Promise<void> {
    if (this.offline) throw new Error('Network request failed');
    const bad = rows.find((r) => this.rejectIds.has(r.id));
    if (bad !== undefined) throw new Error(`violates check constraint (${bad.id})`);
    const shared = this.tieBatches ? this.stamp() : null;
    for (const row of rows) {
      const existing = this.table(name).get(row.id);
      // keep_newer_row: an older updated_at does not overwrite.
      if (existing !== undefined && String(existing.updated_at) > row.updated_at) continue;
      this.table(name).set(row.id, { ...row, server_updated_at: shared ?? this.stamp() });
    }
  }

  async pullPage(name: TableName, after: Cursor | null, limit: number): Promise<Record<string, unknown>[]> {
    if (this.offline) throw new Error('Network request failed');
    this.pullCalls += 1;
    if (this.failPullAt === this.pullCalls) {
      this.failPullAt = null;
      throw new Error('Network request failed');
    }
    const key = (r: Record<string, unknown>) => [String(r.server_updated_at), String(r.id)] as const;
    return [...this.table(name).values()]
      .filter((r) => {
        if (after === null) return true;
        const [s, id] = key(r);
        return s > after.serverUpdatedAt || (s === after.serverUpdatedAt && id > after.id);
      })
      .sort((a, b) => {
        const [sa, ia] = key(a);
        const [sb, ib] = key(b);
        return sa === sb ? ia.localeCompare(ib) : sa.localeCompare(sb);
      })
      .slice(0, limit)
      .map((r) => ({ ...r }));
  }

  async purgeDeleted(): Promise<void> {
    if (this.offline) throw new Error('Network request failed');
    const before = new Date(this.now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    for (const t of this.tables.values()) {
      for (const [id, r] of t) {
        if (typeof r.deleted_at === 'string' && r.deleted_at < before) t.delete(id);
      }
    }
  }
}
