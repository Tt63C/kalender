/** Converting an inbox entry into a task or a note (PROMPT.md §13.2); appointments use the event form. */
import { mergeChanges, type ChangeSet } from '@/data/rows';
import type { Repositories } from '@/data/repositories';
import type { Recognized } from '@/features/capture/parse';

import type { InboxItem } from './repository';

export class ConvertError extends Error {}

function areaOf(item: InboxItem, rec: Recognized, fallback: string | null): string | null {
  return item.area_id ?? rec.areaId ?? fallback;
}

export async function inboxToTask(
  repos: Repositories,
  item: InboxItem,
  rec: Recognized,
  fallbackAreaId: string | null,
): Promise<ChangeSet> {
  const areaId = areaOf(item, rec, fallbackAreaId);
  if (areaId === null) throw new ConvertError('Lege zuerst einen Bereich an.');
  const list = await repos.lists.ensureTaskList(areaId);
  const added = await repos.lists.addItem(list.id, rec.title === '' ? item.text : rec.title, rec.dueDay);
  if (added === null) throw new ConvertError('Der Eintrag ist leer.');
  return mergeChanges(added.changes, await repos.inbox.markProcessed(item.id));
}

export async function inboxToNote(
  repos: Repositories,
  item: InboxItem,
  rec: Recognized,
): Promise<{ id: string; changes: ChangeSet }> {
  const created = await repos.notes.create({
    title: '',
    body_md: item.text,
    area_id: areaOf(item, rec, null),
    target: null,
  });
  return { id: created.id, changes: mergeChanges(created.changes, await repos.inbox.markProcessed(item.id)) };
}
