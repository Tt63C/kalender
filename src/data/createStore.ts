/**
 * Web (PWA) DataStore: Supabase directly (PROMPT.md §4). Offline reading on the PC comes from the
 * TanStack Query cache persisted in IndexedDB (DataProvider.web.tsx); writes need the network.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import { supabase } from '@/shared/supabase/client';
import type { TableName } from '@/shared/models/tables';

import { likePattern, type DataStore, type Query } from './DataStore';
import { normalizeRow } from './timestamps';
import type { Row } from './types';

/** PostgREST caps responses (default 1000 rows); page through larger results. */
const PAGE_SIZE = 1000;

function client(): SupabaseClient {
  if (supabase === null) throw new Error('Supabase is not configured');
  return supabase;
}

/** Quotes a value for PostgREST or()/and() filter strings. */
function quoted(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export class SupabaseError extends Error {
  constructor(
    readonly operation: string,
    readonly detail: unknown,
  ) {
    super(
      `Supabase ${operation} failed: ${detail instanceof Error ? detail.message : JSON.stringify(detail)}`,
    );
  }
}

export function createStore(userId: string): DataStore {
  async function list<T extends TableName>(table: T, query: Query = {}): Promise<Row<T>[]> {
    const rows: Row<T>[] = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      let q = client().from(table).select('*');
      const deleted = query.deleted ?? 'exclude';
      if (deleted === 'exclude') q = q.is('deleted_at', null);
      if (deleted === 'only') q = q.not('deleted_at', 'is', null);
      for (const [column, value] of Object.entries(query.eq ?? {})) {
        q = value === null ? q.is(column, null) : q.eq(column, value);
      }
      if (query.overlaps !== undefined) {
        const range = `and(start_at.lt.${quoted(query.overlaps.end)},end_at.gte.${quoted(query.overlaps.start)})`;
        q = table === 'events' ? q.or(`${range},rrule.not.is.null`) : q.or(range);
      }
      if (query.since !== undefined) q = q.gte(query.since.column, query.since.value);
      if (query.search !== undefined) {
        const pattern = quoted(likePattern(query.search.text));
        q = q.or(query.search.columns.map((c) => `${c}.ilike.${pattern}`).join(','));
      }
      q = q.order(query.orderBy?.column ?? 'id', { ascending: query.orderBy?.desc !== true });
      if (query.orderBy !== undefined) q = q.order('id', { ascending: true });

      const remaining = query.limit === undefined ? PAGE_SIZE : Math.min(PAGE_SIZE, query.limit - offset);
      const { data, error } = await q.range(offset, offset + remaining - 1);
      if (error !== null) throw new SupabaseError(`select ${table}`, error);
      const page = (data as Record<string, unknown>[]).map((r) => normalizeRow(r) as unknown as Row<T>);
      rows.push(...page);
      if (page.length < remaining || (query.limit !== undefined && rows.length >= query.limit)) break;
    }
    return rows;
  }

  return {
    userId,
    list,

    async get<T extends TableName>(table: T, id: string): Promise<Row<T> | null> {
      const { data, error } = await client().from(table).select('*').eq('id', id).maybeSingle();
      if (error !== null) throw new SupabaseError(`get ${table}`, error);
      return data === null ? null : (normalizeRow(data as Record<string, unknown>) as unknown as Row<T>);
    },

    async save<T extends TableName>(table: T, rows: Row<T>[]): Promise<void> {
      if (rows.length === 0) return;
      // server_updated_at is set by the server trigger.
      const payload = rows.map((r) => {
        const { server_updated_at: _server, ...rest } = r as Record<string, unknown>;
        return rest;
      });
      const { error } = await client().from(table).upsert(payload, { onConflict: 'id' });
      if (error !== null) throw new SupabaseError(`upsert ${table}`, error);
    },
  };
}
