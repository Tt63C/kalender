/**
 * Areas (Bereiche, PROMPT.md §7.1). Areas are archived, not deleted: events keep their area.
 */
import { baseColumns, commit, load, touched, write, type ChangeSet, type RepoContext } from '@/data/rows';
import type { Row } from '@/data/types';
import { taskListRow } from '@/features/lists/repository';

import { defaultAreas } from './defaults';

export type Area = Row<'areas'>;
export type AreaInput = Pick<Area, 'name' | 'color' | 'icon' | 'scope' | 'film_enabled' | 'default_occasion'>;

export function createAreaRepository(ctx: RepoContext) {
  return {
    /** Active areas in menu order; archived ones only on request. */
    async list(options: { includeArchived?: boolean } = {}): Promise<Area[]> {
      const rows = await ctx.store.list('areas', { orderBy: { column: 'sort_order' } });
      const sorted = rows.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'de'));
      return options.includeArchived === true ? sorted : sorted.filter((a) => !a.archived);
    },

    get(id: string): Promise<Area | null> {
      return ctx.store.get('areas', id);
    },

    async create(input: AreaInput): Promise<{ id: string; changes: ChangeSet }> {
      const existing = await ctx.store.list('areas', { deleted: 'include' });
      const sortOrder = existing.reduce((max, a) => Math.max(max, a.sort_order), -1) + 1;
      const row: Area = {
        ...baseColumns(ctx),
        ...input,
        name: input.name.trim(),
        sort_order: sortOrder,
        archived: false,
      };
      // §13.2: every area gets its list "Aufgaben".
      return {
        id: row.id,
        changes: await commit(ctx, [write('areas', row), write('lists', taskListRow(ctx, row.id))]),
      };
    },

    async update(id: string, patch: Partial<AreaInput>): Promise<ChangeSet> {
      const row = await load(ctx, 'areas', id);
      const next = touched(
        ctx,
        row,
        patch.name === undefined ? patch : { ...patch, name: patch.name.trim() },
      );
      return commit(ctx, [write('areas', next)]);
    },

    async setArchived(id: string, archived: boolean): Promise<ChangeSet> {
      const row = await load(ctx, 'areas', id);
      return commit(ctx, [write('areas', touched(ctx, row, { archived }))]);
    },

    /** Saves a new order (ids from top to bottom). */
    async reorder(ids: string[]): Promise<ChangeSet> {
      const writes = [];
      for (const [index, id] of ids.entries()) {
        const row = await load(ctx, 'areas', id);
        if (row.sort_order !== index) writes.push(write('areas', touched(ctx, row, { sort_order: index })));
      }
      return commit(ctx, writes);
    },

    /** Creates "Arbeit" and "Privat" when this user has no areas at all (not even deleted ones). */
    async ensureDefaults(): Promise<boolean> {
      const any = await ctx.store.list('areas', { deleted: 'include', limit: 1 });
      if (any.length > 0) return false;
      const areas = defaultAreas(ctx.store.userId);
      await commit(ctx, [
        ...areas.map((a) => write('areas', a)),
        ...areas.map((a) => write('lists', taskListRow(ctx, a.id))),
      ]);
      return true;
    },
  };
}

export type AreaRepository = ReturnType<typeof createAreaRepository>;
