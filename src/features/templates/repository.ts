/** Templates (PROMPT.md §13.4): created by the user only, none are preinstalled. */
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

import { MAX_DURATION_MIN, TEMPLATE_TITLE_MAX, type Template, type TemplateInput } from './logic';

function clean(input: TemplateInput): TemplateInput {
  return {
    ...input,
    title: input.title.trim().slice(0, TEMPLATE_TITLE_MAX),
    duration_min: Math.min(MAX_DURATION_MIN, Math.max(1, Math.round(input.duration_min))),
    checklist_items: input.checklist_items.map((c) => c.trim()).filter((c) => c !== ''),
  };
}

export function createTemplateRepository(ctx: RepoContext) {
  return {
    async list(): Promise<Template[]> {
      return (await ctx.store.list('templates')).sort((a, b) => a.title.localeCompare(b.title, 'de'));
    },

    get(id: string): Promise<Template | null> {
      return ctx.store.get('templates', id);
    },

    async create(input: TemplateInput): Promise<{ id: string; changes: ChangeSet }> {
      const next = clean(input);
      if (next.title === '') throw new Error('Template without title');
      const row: Template = { ...baseColumns(ctx), ...next };
      return { id: row.id, changes: await commit(ctx, [write('templates', row)]) };
    },

    async update(id: string, input: TemplateInput): Promise<ChangeSet> {
      const row = await load(ctx, 'templates', id);
      return commit(ctx, [write('templates', touched(ctx, row, clean(input)))]);
    },

    remove(id: string): Promise<ChangeSet> {
      return softDelete(ctx, 'templates', [id]);
    },
  };
}

export type TemplateRepository = ReturnType<typeof createTemplateRepository>;
