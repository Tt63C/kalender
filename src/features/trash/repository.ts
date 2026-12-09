/**
 * Papierkorb (PROMPT.md §13.6): everything deleted within the last 30 days – app events, inbox
 * entries and snapshots of deleted iCloud events. "Endgültig löschen" backdates deleted_at past the
 * 30-day window, so the regular cleanup removes the row on every device (works offline, syncs).
 */
import { baseColumns, commit, load, write, type ChangeSet, type RepoContext, type Write } from '@/data/rows';
import type { Row } from '@/data/types';
import { noteTitle } from '@/features/notes/repository';
import type { TableName } from '@/shared/models/tables';
import { formatLongDate } from '@/shared/utils/date';

import { icloudSnapshotSchema, snapshotDetail, type IcloudSnapshot } from './icloudSnapshot';

export const TRASH_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

type Relation = { table: TableName; fk: string };

/**
 * App rows in the trash: the kind, its table and how it is named in the list.
 * - `children`: rows deleted together with it (same deleted_at) come back and go with it.
 * - `parent`: such a row is hidden while it was deleted together with its parent.
 */
const SIMPLE_KINDS = {
  inbox: { table: 'inbox_items', label: 'Inbox', title: (r: Row<'inbox_items'>) => r.text },
  habit: { table: 'habits', label: 'Habit', title: (r: Row<'habits'>) => r.title },
  list: {
    table: 'lists',
    label: 'Liste',
    title: (r: Row<'lists'>) => r.title,
    children: { table: 'list_items', fk: 'list_id' },
  },
  note: { table: 'notes', label: 'Notiz', title: (r: Row<'notes'>) => noteTitle(r) },
  template: { table: 'templates', label: 'Vorlage', title: (r: Row<'templates'>) => r.title },
  person: {
    table: 'people',
    label: 'Person',
    title: (r: Row<'people'>) => r.name,
    children: { table: 'event_people', fk: 'person_id' },
  },
  attachment: { table: 'attachments', label: 'Anhang', title: (r: Row<'attachments'>) => r.file_name },
  list_item: {
    table: 'list_items',
    label: 'Listenpunkt',
    title: (r: Row<'list_items'>) => r.text,
    parent: { table: 'lists', fk: 'list_id' },
  },
} as const satisfies Record<
  string,
  { table: TableName; label: string; title: (r: never) => string; children?: Relation; parent?: Relation }
>;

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

  type AnyRow = Row<TableName> & Record<string, unknown>;

  /** Rows deleted together with `row` (same deleted_at) through the kind's `children` relation. */
  async function childrenOf(kind: SimpleKind, row: AnyRow): Promise<{ table: TableName; rows: AnyRow[] }> {
    const config = SIMPLE_KINDS[kind] as { children?: Relation };
    if (config.children === undefined || row.deleted_at === null)
      return { table: SIMPLE_KINDS[kind].table, rows: [] };
    const { table, fk } = config.children;
    const rows = (await ctx.store.list(table, { eq: { [fk]: row.id }, deleted: 'only' })) as AnyRow[];
    return { table, rows: rows.filter((r) => r.deleted_at === row.deleted_at) };
  }

  async function hiddenWithParent(kind: SimpleKind, row: AnyRow): Promise<boolean> {
    const config = SIMPLE_KINDS[kind] as { parent?: Relation };
    if (config.parent === undefined) return false;
    const parentId = row[config.parent.fk];
    if (typeof parentId !== 'string') return false;
    const parent = await ctx.store.get(config.parent.table, parentId);
    return parent !== null && parent.deleted_at !== null && parent.deleted_at === row.deleted_at;
  }

  return {
    async list(): Promise<TrashItem[]> {
      const since = { column: 'deleted_at', value: cutoff() };
      const [events, external, ...simple] = await Promise.all([
        ctx.store.list('events', { deleted: 'only', since }),
        ctx.store.list('trash_external', { since: { column: 'created_at', value: cutoff() } }),
        ...(Object.keys(SIMPLE_KINDS) as SimpleKind[]).map(async (kind) => {
          const { table, label, title } = SIMPLE_KINDS[kind];
          const all = (await ctx.store.list(table, { deleted: 'only', since })) as AnyRow[];
          const hidden = await Promise.all(all.map((r) => hiddenWithParent(kind, r)));
          const rows = all.filter((_, i) => !hidden[i]);
          return rows.map((r): TrashItem => ({
            kind,
            id: r.id,
            title: (title as (row: AnyRow) => string)(r),
            detail: label,
            deletedAt: r.deleted_at ?? r.updated_at,
          }));
        }),
      ]);
      const items: TrashItem[] = [
        // Forwarded to iCloud (ical/forward.ts) is not "deleted".
        ...events
          .filter((e) => !e.pending_ical_export)
          .map((e) => ({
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
        const row = (await load(ctx, table, id)) as AnyRow;
        const children = await childrenOf(kind, row);
        return commit(ctx, [
          write(table, { ...row, deleted_at: null, updated_at: ts }),
          ...children.rows.map((c) => write(children.table, { ...c, deleted_at: null, updated_at: ts })),
        ]);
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
        const row = (await load(ctx, table, id)) as AnyRow;
        const children = await childrenOf(kind, row);
        writes.push(write(table, { ...row, deleted_at: gone, updated_at: ts }));
        writes.push(
          ...children.rows.map((c) => write(children.table, { ...c, deleted_at: gone, updated_at: ts })),
        );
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
