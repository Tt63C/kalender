/** RemoteSyncStore on Supabase (PostgREST). */
import type { SupabaseClient } from '@supabase/supabase-js';

import { SupabaseError } from '@/data/supabaseError';
import type { TableName } from '@/shared/models/tables';

import type { RemoteSyncStore } from './types';

/** Quotes a value for PostgREST or()/and() filter strings. */
function quoted(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

const PURGE_DAYS = 30;
const REMOVE_BATCH = 100;

/**
 * Deletes the storage files of attachments that purge_deleted() is about to remove (deleted more than
 * 30 days ago), so no orphaned files fill the 1 GB. Files first: a failed removal keeps the rows, and the
 * next daily purge tries again.
 */
async function removeExpiredFiles(client: SupabaseClient): Promise<void> {
  const before = new Date(Date.now() - PURGE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await client
    .from('attachments')
    .select('storage_path')
    .lt('deleted_at', before)
    .limit(1000);
  if (error !== null) throw new SupabaseError('expired attachments', error);
  const paths = (data as { storage_path: string }[]).map((r) => r.storage_path);
  for (let i = 0; i < paths.length; i += REMOVE_BATCH) {
    const { error: removeError } = await client.storage
      .from('attachments')
      .remove(paths.slice(i, i + REMOVE_BATCH));
    if (removeError !== null) throw new Error(`Removing attachment files failed: ${removeError.message}`);
  }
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
      await removeExpiredFiles(client);
      const { error } = await client.rpc('purge_deleted');
      if (error !== null) throw new SupabaseError('purge_deleted', error);
    },
  };
}
