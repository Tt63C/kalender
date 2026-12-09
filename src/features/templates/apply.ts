/**
 * After an appointment was created from a template: remember the template (habit link) and give the
 * appointment its own fresh packing list (PROMPT.md §13.5).
 */
import { mergeChanges, type ChangeSet } from '@/data/rows';
import type { Repositories } from '@/data/repositories';

import type { Template } from './logic';

export const PACKING_LIST_TITLE = 'Packliste';

export async function applyTemplate(
  repos: Repositories,
  created: { type: 'event' | 'external_event'; ref: string },
  template: Pick<Template, 'id' | 'area_id' | 'checklist_items'>,
  areaId: string,
): Promise<ChangeSet> {
  const marked =
    created.type === 'event'
      ? await repos.events.setTemplate(created.ref, template.id)
      : // Appointments from templates are single events: the overlay key is the external id.
        await repos.ical.setMeta(created.ref, { template_id: template.id });
  if (template.checklist_items.length === 0) return marked;
  const list = await repos.lists.create(areaId, PACKING_LIST_TITLE, 'checklist', created);
  return mergeChanges(marked, list.changes, await repos.lists.addItems(list.id, template.checklist_items));
}
