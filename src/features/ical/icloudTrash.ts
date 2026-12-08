/**
 * Deleting and restoring iCloud events (PROMPT.md §13.6). EventKit deletes for good, so a snapshot
 * goes to trash_external first; restoring creates a new event and moves overlay and reminders to
 * its new identifier. iPhone only (the PC shows the snapshot read-only).
 */
import { mergeChanges, undoChanges, write, type ChangeSet } from '@/data/rows';
import type { Repositories } from '@/data/repositories';
import type { EditScope } from '@/features/calendar/eventsRepository';
import { planIcloudDelete, restoredMetas } from '@/features/trash/icloudSnapshot';

import { CalendarExt, type NativeCalendarEvent } from '../../../modules/calendar-ext';

function moduleOrThrow() {
  if (CalendarExt === null) throw new Error('Das iCloud-Modul fehlt in diesem Build.');
  return CalendarExt;
}

export async function deleteIcloudEvent(
  repos: Repositories,
  event: NativeCalendarEvent,
  scope: EditScope,
): Promise<{ trashId: string; changes: ChangeSet }> {
  const module = moduleOrThrow();
  const [metas, reminders] = await Promise.all([
    repos.ical.listMeta(),
    repos.reminders.listFor('external_event', event.externalId),
  ]);
  const plan = planIcloudDelete({
    event,
    scope,
    metas,
    reminders: reminders.filter((r) => r.kind === 'notification').map((r) => r.offset_minutes),
  });
  const ts = repos.ctx.now().toISOString();
  const gone = [
    ...metas
      .filter((m) => plan.metaIds.includes(m.id))
      .map((m) => write('external_event_meta', { ...m, deleted_at: ts, updated_at: ts })),
    ...(plan.deleteReminders ? reminders : []).map((r) =>
      write('reminders', { ...r, deleted_at: ts, updated_at: ts }),
    ),
  ];
  // Snapshot first: if EventKit fails afterwards, the snapshot is dropped again.
  const saved = await repos.trash.addExternal(plan.snapshot, gone);
  try {
    await module.deleteEvent(
      event.externalId,
      event.recurring ? event.occurrenceMs : null,
      event.calendarId,
      plan.snapshot.scope,
    );
  } catch (e) {
    await undoChanges(repos.ctx, saved.changes);
    throw e;
  }
  return { trashId: saved.id, changes: saved.changes };
}

export async function restoreIcloudEvent(repos: Repositories, trashId: string): Promise<ChangeSet> {
  const module = moduleOrThrow();
  const entry = await repos.trash.getExternal(trashId);
  if (entry === null) throw new Error('Dieser Eintrag ist nicht mehr im Papierkorb.');
  const { snapshot } = entry;
  const created = await module.createEvent(snapshot.calendarId, snapshot.fields, snapshot.recurrence);
  let changes = await repos.trash.dropExternal(trashId);
  for (const meta of restoredMetas(snapshot, created)) {
    changes = mergeChanges(changes, await repos.ical.setMeta(meta.key, meta.data));
  }
  if (snapshot.reminders.length > 0) {
    changes = mergeChanges(
      changes,
      await repos.reminders.setFor('external_event', created.externalId, snapshot.reminders),
    );
  }
  return changes;
}
