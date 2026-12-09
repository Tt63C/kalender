/**
 * Papierkorb (PROMPT.md §13.6): everything deleted within the last 30 days – app events, inbox
 * entries and snapshots of deleted iCloud events. "Endgültig löschen" backdates deleted_at past the
 * 30-day window, so the regular cleanup removes the row on every device (works offline, syncs).
 */
import { baseColumns, commit, load, write, type ChangeSet, type RepoContext, type Write } from '@/data/rows';
import type { Row } from '@/data/types';
import { formatLongDate } from '@/shared/utils/date';

import { icloudSnapshotSchema, snapshotDetail, type IcloudSnapshot } from './icloudSnapshot';

export const TRASH_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Rows that come back alone (no dependent rows): the kind, its table, how it is named in the list.
 * Phase 2 tables join here as their screens arrive.
 */
const SIMPLE_KINDS = {
  inbox: { table: 'inbox_items', label: 'Inbox', title: (r: Row<'inbox_items'>) => r.text },
  habit: { table: 'habits', label: 'Habit', title: (r: Row<'habits'>) => r.title },
} as const;

type SimpleKind = keyof typeof SIMPLE_KINDS;

export type TrashKind = 'event' | 'icloud' | SimpleKind;

export type TrashItem = {
  kind: TrashKind;
  id: string;
  title: string;
  detail: string;
  deletedAt: string;
};

export function parseSnapshot(row: Row<'trash_external'>): IcloudSnapshot | null {
  const result = icloudSnapshotSchema.safeParse(row.snapshot);
  return result.success ? result.data : null;
}

export function createTrashRepository(ctx: RepoContext) {
  const cutoff = () => new Date(ctx.now().getTime() - TRASH_DAYS * DAY_MS).toISOString();
  /** deleted_at far enough back that the next cleanup removes the row. */
  const purgedAt = () => new Date(ctx.now().getTime() - (TRASH_DAYS + 1) * DAY_MS).toISOString();

  async function eventReminders(eventId: string, deletedAt: string): Promise<Row<'reminders'>[]> {
    const rows = await ctx.store.list('reminders', {
      eq: { target_type: 'event', target_ref: eventId },
      deleted: 'only',
    });
    // Only those deleted together with the event (same timestamp).
    return rows.filter((r) => r.deleted_at === deletedAt);
  }

  return {
    async list(): Promise<TrashItem[]> {
      const since = { column: 'deleted_at', value: cutoff() };
      const [events, external, ...simple] = await Promise.all([
        ctx.store.list('events', { deleted: 'only', since }),
        ctx.store.list('trash_external', { since: { column: 'created_at', value: cutoff() } }),
        ...(Object.keys(SIMPLE_KINDS) as SimpleKind[]).map(async (kind) => {
          const { table, label, title } = SIMPLE_KINDS[kind];
          const rows = (await ctx.store.list(table, { deleted: 'only', since })) as Row<typeof table>[];
          return rows.map((r): TrashItem => ({
            kind,
            id: r.id,
            title: (title as (row: Row<typeof table>) => string)(r),
            detail: label,
            deletedAt: r.deleted_at ?? r.updated_at,
          }));
        }),
      ]);
      const items: TrashItem[] = [
        ...events.map((e) => ({
          kind: 'event' as const,
          id: e.id,
          title: e.title === '' ? 'Termin' : e.title,
          detail: `Termin · ${formatLongDate(new Date(e.start_at))}${e.rrule !== null ? ' · Serie' : ''}`,
          deletedAt: e.deleted_at ?? e.updated_at,
        })),
        ...simple.flat(),
        ...external.flatMap((t) => {
          const snapshot = parseSnapshot(t);
          if (snapshot === null) return [];
          return [
            {
              kind: 'icloud' as const,
              id: t.id,
              title: snapshot.fields.title === '' ? 'Termin' : snapshot.fields.title,
              detail: `${formatLongDate(new Date(snapshot.fields.startMs))} · ${snapshotDetail(snapshot)}`,
              deletedAt: t.created_at,
            },
          ];
        }),
      ];
      return items.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
    },

    async getExternal(id: string): Promise<{ row: Row<'trash_external'>; snapshot: IcloudSnapshot } | null> {
      const row = await ctx.store.get('trash_external', id);
      if (row === null || row.deleted_at !== null) return null;
      const snapshot = parseSnapshot(row);
      return snapshot === null ? null : { row, snapshot };
    },

    async addExternal(
      snapshot: IcloudSnapshot,
      extra: Write[] = [],
    ): Promise<{ id: string; changes: ChangeSet }> {
      const row = { ...baseColumns(ctx), snapshot: icloudSnapshotSchema.parse(snapshot) };
      return { id: row.id, changes: await commit(ctx, [write('trash_external', row), ...extra]) };
    },

    /** Brings back an app row (iCloud: see restoreIcloudEvent in ical/icloudTrash). */
    async restore(kind: Exclude<TrashKind, 'icloud'>, id: string): Promise<ChangeSet> {
      const ts = ctx.now().toISOString();
      if (kind !== 'event') {
        const { table } = SIMPLE_KINDS[kind];
        const row = await load(ctx, table, id);
        return commit(ctx, [write(table, { ...row, deleted_at: null, updated_at: ts })]);
      }
      const event = await load(ctx, 'events', id);
      const reminders = event.deleted_at === null ? [] : await eventReminders(id, event.deleted_at);
      return commit(ctx, [
        write('events', { ...event, deleted_at: null, updated_at: ts }),
        ...reminders.map((r) => write('reminders', { ...r, deleted_at: null, updated_at: ts })),
      ]);
    },

    /** Deletes for good (after the user confirmed). */
    async purge(kind: TrashKind, id: string): Promise<void> {
      const ts = ctx.now().toISOString();
      const gone = purgedAt();
      const writes: Write[] = [];
      if (kind === 'event') {
        const event = await load(ctx, 'events', id);
        const reminders = event.deleted_at === null ? [] : await eventReminders(id, event.deleted_at);
        writes.push(write('events', { ...event, deleted_at: gone, updated_at: ts }));
        writes.push(...reminders.map((r) => write('reminders', { ...r, deleted_at: gone, updated_at: ts })));
      } else if (kind !== 'icloud') {
        const { table } = SIMPLE_KINDS[kind];
        writes.push(write(table, { ...(await load(ctx, table, id)), deleted_at: gone, updated_at: ts }));
      } else {
        writes.push(
          write('trash_external', {
            ...(await load(ctx, 'trash_external', id)),
            deleted_at: gone,
            updated_at: ts,
          }),
        );
      }
      await commit(ctx, writes);
    },

    /** Marks a used or expired snapshot as gone (cleaned up with the next purge). */
    async dropExternal(id: string): Promise<ChangeSet> {
      const ts = ctx.now().toISOString();
      const row = await load(ctx, 'trash_external', id);
      return commit(ctx, [write('trash_external', { ...row, deleted_at: ts, updated_at: ts })]);
    },

    /** Snapshots older than 30 days leave the trash (the events themselves are long gone). */
    async expire(): Promise<number> {
      const limit = cutoff();
      const old = (await ctx.store.list('trash_external')).filter((t) => t.created_at < limit);
      if (old.length === 0) return 0;
      const ts = ctx.now().toISOString();
      await commit(
        ctx,
        old.map((t) => write('trash_external', { ...t, deleted_at: ts, updated_at: ts })),
      );
      return old.length;
    },
  };
}

export type TrashRepository = ReturnType<typeof createTrashRepository>;
