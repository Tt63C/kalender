/**
 * Lists and checklists (PROMPT.md §7.10, §13.2, §13.5). Area lists have target_type/target_ref null;
 * packing lists hang on one event or iCloud event. Every area has a list "Aufgaben" whose id is derived
 * from the area (iPhone and PC create the same row, never two). Deleting a list deletes its items with the
 * same timestamp, so the trash can bring both back together.
 */
import {
  baseColumns,
  commit,
  load,
  touched,
  write,
  type ChangeSet,
  type RepoContext,
  type Write,
} from '@/data/rows';
import { stableId } from '@/data/stableId';
import type { Row } from '@/data/types';
import type { EVENT_TARGET_TYPES, LIST_KINDS } from '@/shared/models/enums';
import type { Day } from '@/shared/utils/wallTime';

export type List = Row<'lists'>;
export type ListItem = Row<'list_items'>;
export type ListKind = (typeof LIST_KINDS)[number];
export type ListTarget = { type: (typeof EVENT_TARGET_TYPES)[number]; ref: string };

export const TASK_LIST_TITLE = 'Aufgaben';
export const LIST_TITLE_MAX = 100;
export const ITEM_TEXT_MAX = 500;

export function taskListId(userId: string, areaId: string): string {
  return stableId(userId, 'task_list', areaId);
}

/** The "Aufgaben" list row for a new area (written together with the area). */
export function taskListRow(ctx: RepoContext, areaId: string): List {
  return {
    ...baseColumns(ctx),
    id: taskListId(ctx.store.userId, areaId),
    area_id: areaId,
    title: TASK_LIST_TITLE,
    kind: 'checklist',
    sort_order: 0,
    target_type: null,
    target_ref: null,
  };
}

const bySortOrder = <T extends { sort_order: number; created_at: string }>(a: T, b: T) =>
  a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at);

/** Moves `id` to `toIndex` within `ids`. */
export function moveTo(ids: string[], id: string, toIndex: number): string[] {
  const rest = ids.filter((x) => x !== id);
  const index = Math.max(0, Math.min(rest.length, toIndex));
  return [...rest.slice(0, index), id, ...rest.slice(index)];
}

export function createListRepository(ctx: RepoContext) {
  async function itemsOf(listId: string, deleted: 'exclude' | 'only' = 'exclude'): Promise<ListItem[]> {
    const rows = await ctx.store.list('list_items', { eq: { list_id: listId }, deleted });
    return rows.sort(bySortOrder);
  }

  async function nextSortOrder(listId: string): Promise<number> {
    const rows = await ctx.store.list('list_items', { eq: { list_id: listId }, deleted: 'include' });
    return rows.reduce((max, r) => Math.max(max, r.sort_order), -1) + 1;
  }

  return {
    /** Lists of an area (not packing lists), "Aufgaben" first. */
    async forArea(areaId: string): Promise<List[]> {
      const rows = await ctx.store.list('lists', { eq: { area_id: areaId, target_type: null } });
      return rows.sort(bySortOrder);
    },

    /** Checklists attached to one appointment (packing lists, §13.5). */
    async forTarget(target: ListTarget): Promise<List[]> {
      const rows = await ctx.store.list('lists', {
        eq: { target_type: target.type, target_ref: target.ref },
      });
      return rows.sort(bySortOrder);
    },

    get(id: string): Promise<List | null> {
      return ctx.store.get('lists', id);
    },

    /** Creates the "Aufgaben" list of an area if it does not exist yet (also restores a deleted one). */
    async ensureTaskList(areaId: string): Promise<List> {
      const id = taskListId(ctx.store.userId, areaId);
      const existing = await ctx.store.get('lists', id);
      if (existing !== null && existing.deleted_at === null) return existing;
      const row = existing === null ? taskListRow(ctx, areaId) : touched(ctx, existing, { deleted_at: null });
      await commit(ctx, [write('lists', row)]);
      return row;
    },

    async create(
      areaId: string,
      title: string,
      kind: ListKind,
      target: ListTarget | null = null,
    ): Promise<{ id: string; changes: ChangeSet }> {
      const siblings = await ctx.store.list('lists', { eq: { area_id: areaId }, deleted: 'include' });
      const row: List = {
        ...baseColumns(ctx),
        area_id: areaId,
        title: title.trim().slice(0, LIST_TITLE_MAX),
        kind,
        sort_order: siblings.reduce((max, l) => Math.max(max, l.sort_order), 0) + 1,
        target_type: target?.type ?? null,
        target_ref: target?.ref ?? null,
      };
      return { id: row.id, changes: await commit(ctx, [write('lists', row)]) };
    },

    async update(id: string, patch: { title?: string; kind?: ListKind }): Promise<ChangeSet> {
      const row = await load(ctx, 'lists', id);
      const title = patch.title === undefined ? row.title : patch.title.trim().slice(0, LIST_TITLE_MAX);
      return commit(ctx, [write('lists', touched(ctx, row, { ...patch, title }))]);
    },

    /** Soft-deletes the list and its items with one timestamp (restored together from the trash). */
    async remove(id: string): Promise<ChangeSet> {
      const ts = ctx.now().toISOString();
      const row = await load(ctx, 'lists', id);
      const items = await itemsOf(id);
      return commit(ctx, [
        write('lists', { ...row, deleted_at: ts, updated_at: ts }),
        ...items.map((i) => write('list_items', { ...i, deleted_at: ts, updated_at: ts })),
      ]);
    },

    items: (listId: string) => itemsOf(listId),

    /** Items of several lists at once (one query), keyed by list id. */
    async itemsByList(listIds: string[]): Promise<Map<string, ListItem[]>> {
      const out = new Map<string, ListItem[]>(listIds.map((id) => [id, []]));
      if (listIds.length === 0) return out;
      const wanted = new Set(listIds);
      const rows = await ctx.store.list('list_items');
      for (const r of rows.sort(bySortOrder)) if (wanted.has(r.list_id)) out.get(r.list_id)?.push(r);
      return out;
    },

    async addItem(
      listId: string,
      text: string,
      dueDate: Day | null = null,
    ): Promise<{ id: string; changes: ChangeSet } | null> {
      const trimmed = text.trim().slice(0, ITEM_TEXT_MAX);
      if (trimmed === '') return null;
      const row: ListItem = {
        ...baseColumns(ctx),
        list_id: listId,
        text: trimmed,
        done: false,
        sort_order: await nextSortOrder(listId),
        due_date: dueDate,
      };
      return { id: row.id, changes: await commit(ctx, [write('list_items', row)]) };
    },

    /** Several items at once (packing lists from a template). */
    async addItems(listId: string, texts: string[]): Promise<ChangeSet> {
      let order = await nextSortOrder(listId);
      const writes: Write[] = [];
      for (const text of texts) {
        const trimmed = text.trim().slice(0, ITEM_TEXT_MAX);
        if (trimmed === '') continue;
        writes.push(
          write('list_items', {
            ...baseColumns(ctx),
            list_id: listId,
            text: trimmed,
            done: false,
            sort_order: order,
            due_date: null,
          }),
        );
        order += 1;
      }
      return commit(ctx, writes);
    },

    getItem(id: string): Promise<ListItem | null> {
      return ctx.store.get('list_items', id);
    },

    async updateItem(
      id: string,
      patch: { text?: string; done?: boolean; due_date?: Day | null },
    ): Promise<ChangeSet> {
      const row = await load(ctx, 'list_items', id);
      const text = patch.text === undefined ? row.text : patch.text.trim().slice(0, ITEM_TEXT_MAX);
      return commit(ctx, [
        write('list_items', touched(ctx, row, { ...patch, text: text === '' ? row.text : text })),
      ]);
    },

    async removeItem(id: string): Promise<ChangeSet> {
      const ts = ctx.now().toISOString();
      const row = await load(ctx, 'list_items', id);
      return commit(ctx, [write('list_items', { ...row, deleted_at: ts, updated_at: ts })]);
    },

    /** Removes all done items of a list (to the trash). */
    async clearDone(listId: string): Promise<ChangeSet> {
      const ts = ctx.now().toISOString();
      const done = (await itemsOf(listId)).filter((i) => i.done);
      return commit(
        ctx,
        done.map((i) => write('list_items', { ...i, deleted_at: ts, updated_at: ts })),
      );
    },

    /** Saves a new order of a list's items (ids from top to bottom; ids not given keep their place after). */
    async reorderItems(listId: string, ids: string[]): Promise<ChangeSet> {
      const items = await itemsOf(listId);
      const given = new Set(ids);
      const order = [...ids, ...items.filter((i) => !given.has(i.id)).map((i) => i.id)];
      const byId = new Map(items.map((i) => [i.id, i]));
      const writes: Write[] = [];
      order.forEach((id, index) => {
        const row = byId.get(id);
        if (row !== undefined && row.sort_order !== index) {
          writes.push(write('list_items', touched(ctx, row, { sort_order: index })));
        }
      });
      return commit(ctx, writes);
    },

    /** Open items due on or before `day` from area lists, with their list (for "Heute"). */
    async dueItems(day: Day): Promise<{ item: ListItem; list: List }[]> {
      const [items, lists] = await Promise.all([
        ctx.store.list('list_items', { eq: { done: false } }),
        ctx.store.list('lists'),
      ]);
      const byId = new Map(lists.map((l) => [l.id, l]));
      return items
        .filter((i) => i.due_date !== null && i.due_date <= day)
        .flatMap((item) => {
          const list = byId.get(item.list_id);
          return list === undefined ? [] : [{ item, list }];
        })
        .sort(
          (a, b) =>
            (a.item.due_date ?? '').localeCompare(b.item.due_date ?? '') || bySortOrder(a.item, b.item),
        );
    },
  };
}

export type ListRepository = ReturnType<typeof createListRepository>;
