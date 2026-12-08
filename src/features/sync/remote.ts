/** RemoteSyncStore on Supabase (PostgREST). */
import type { SupabaseClient } from '@supabase/supabase-js';

import { SupabaseError } from '@/data/supabaseError';
import type { TableName } from '@/shared/models/tables';

import type { RemoteSyncStore } from './types';

/** Quotes a value for PostgREST or()/and() filter strings. */
function quoted(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export function createRemoteSyncStore(client: SupabaseClient): RemoteSyncStore {
  return {
    async upsert(table, rows) {
      if (rows.length === 0) return;
      // server_updated_at is set by the server trigger.
      const payload = rows.map((r) => {
        const { server_updated_at: _server, ...rest } = r as Record<string, unknown>;
        return rest;
      });
      const { error } = await client.from(table).upsert(payload, { onConflict: 'id' });
      if (error !== null) throw new SupabaseError(`upsert ${table}`, error);
    },

    async pullPage(table: TableName, after, limit) {
      let q = client.from(table).select('*');
      if (after !== null) {
        const s = quoted(after.serverUpdatedAt);
        q = q.or(`server_updated_at.gt.${s},and(server_updated_at.eq.${s},id.gt.${quoted(after.id)})`);
      }
      const { data, error } = await q
        .order('server_updated_at', { ascending: true })
        .order('id', { ascending: true })
        .limit(limit);
      if (error !== null) throw new SupabaseError(`pull ${table}`, error);
      return data as Record<string, unknown>[];
    },

    async purgeDeleted() {
      const { error } = await client.rpc('purge_deleted');
      if (error !== null) throw new SupabaseError('purge_deleted', error);
    },
  };
}
