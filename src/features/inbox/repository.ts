/**
 * Inbox (PROMPT.md §13.2, Phase 1 basis): quick capture, assign an area, delete, convert.
 */
import {
  baseColumns,
  commit,
  load,
  softDelete,
  touched,
  write,
  type ChangeSet,
  type RepoContext,
} from '@/data/rows';
import type { Row } from '@/data/types';
import type { INBOX_SOURCES } from '@/shared/models/enums';

export type InboxItem = Row<'inbox_items'>;
export type InboxSource = (typeof INBOX_SOURCES)[number];

export const INBOX_MAX_LENGTH = 2000;

export function createInboxRepository(ctx: RepoContext) {
  return {
    /** Open (unprocessed) items, newest first. */
    listOpen(): Promise<InboxItem[]> {
      return ctx.store.list('inbox_items', {
        eq: { processed_at: null },
        orderBy: { column: 'created_at', desc: true },
      });
    },

    async add(text: string, source: InboxSource): Promise<{ id: string; changes: ChangeSet } | null> {
      const trimmed = text.trim().slice(0, INBOX_MAX_LENGTH);
      if (trimmed === '') return null;
      const row: InboxItem = {
        ...baseColumns(ctx),
        text: trimmed,
        source,
        area_id: null,
        processed_at: null,
      };
      return { id: row.id, changes: await commit(ctx, [write('inbox_items', row)]) };
    },

    async assignArea(id: string, areaId: string | null): Promise<ChangeSet> {
      const row = await load(ctx, 'inbox_items', id);
      return commit(ctx, [write('inbox_items', touched(ctx, row, { area_id: areaId }))]);
    },

    /** Marks an item as converted (it leaves the inbox but stays in the history). */
    async markProcessed(id: string): Promise<ChangeSet> {
      const row = await load(ctx, 'inbox_items', id);
      return commit(ctx, [
        write('inbox_items', touched(ctx, row, { processed_at: ctx.now().toISOString() })),
      ]);
    },

    remove(id: string): Promise<ChangeSet> {
      return softDelete(ctx, 'inbox_items', [id]);
    },
  };
}

export type InboxRepository = ReturnType<typeof createInboxRepository>;
