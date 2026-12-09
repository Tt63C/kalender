/**
 * Attachment rows (PROMPT.md §7.13). The file itself lives in Supabase Storage under `storage_path`
 * (and, on the iPhone, in the app's documents folder while offline or pinned). Rows are soft-deleted
 * like everything else; the daily purge removes expired files before their rows (sync/remote.ts).
 */
import { commit, load, softDelete, touched, write, type ChangeSet, type RepoContext } from '@/data/rows';
import type { ATTACHMENT_OWNER_TYPES } from '@/shared/models/enums';

import { safeFileName, storagePath, type Attachment } from './logic';

export type AttachmentOwner = { type: (typeof ATTACHMENT_OWNER_TYPES)[number]; ref: string };
export type NewAttachment = { fileName: string; mimeType: string; sizeBytes: number };

export function createAttachmentRepository(ctx: RepoContext) {
  return {
    /** Attachments of one owner, newest first. */
    async forOwner(owner: AttachmentOwner): Promise<Attachment[]> {
      const rows = await ctx.store.list('attachments', {
        eq: { owner_type: owner.type, owner_ref: owner.ref },
      });
      return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
    },

    /** All live attachments (offline cache, storage meter). */
    listAll(): Promise<Attachment[]> {
      return ctx.store.list('attachments');
    },

    get(id: string): Promise<Attachment | null> {
      return ctx.store.get('attachments', id);
    },

    /** The row for a file that is about to be uploaded; its id is part of the storage path. */
    draft(owner: AttachmentOwner, file: NewAttachment): Attachment {
      const id = ctx.newId();
      const ts = ctx.now().toISOString();
      const fileName = safeFileName(file.fileName);
      return {
        id,
        user_id: ctx.store.userId,
        created_at: ts,
        updated_at: ts,
        server_updated_at: null,
        deleted_at: null,
        owner_type: owner.type,
        owner_ref: owner.ref,
        storage_path: storagePath(ctx.store.userId, id, fileName),
        file_name: fileName,
        mime_type: file.mimeType,
        size_bytes: Math.max(0, Math.round(file.sizeBytes)),
        pinned_offline: false,
      };
    },

    save(row: Attachment): Promise<ChangeSet> {
      return commit(ctx, [write('attachments', row)]);
    },

    async setPinned(id: string, pinned: boolean): Promise<ChangeSet> {
      const row = await load(ctx, 'attachments', id);
      return commit(ctx, [write('attachments', touched(ctx, row, { pinned_offline: pinned }))]);
    },

    remove(id: string): Promise<ChangeSet> {
      return softDelete(ctx, 'attachments', [id]);
    },

    /** Bytes of all live attachments (what counts against the 1 GB). */
    async totalBytes(): Promise<number> {
      return (await ctx.store.list('attachments')).reduce((sum, a) => sum + a.size_bytes, 0);
    },
  };
}

export type AttachmentRepository = ReturnType<typeof createAttachmentRepository>;
