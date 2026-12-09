/** Saves a recognized quick entry as appointment, task or inbox note (PROMPT.md §13.2). */
import { mergeChanges } from '@/data/rows';
import type { Repositories } from '@/data/repositories';
import { newEventForm, nextFullHour, timeOf, type EventFormState } from '@/features/calendar/eventForm';
import { newEventTarget, type SaveResult } from '@/features/calendar/formTargets';
import type { INBOX_SOURCES } from '@/shared/models/enums';
import { dayOf } from '@/shared/utils/wallTime';

import type { CaptureKind, Recognized } from './parse';

export type CaptureOptions = {
  source: (typeof INBOX_SOURCES)[number];
  /** Area when no #area was given (the first area of the current mode). */
  defaultAreaId: string | null;
  reminders: number[];
  now: Date;
  createInIcloud: ((form: EventFormState, calendarId: string) => Promise<SaveResult>) | null;
};

export class CaptureError extends Error {}

/** Event form values for a recognized entry (also used for "Im Formular öffnen"). */
export function captureEventForm(
  rec: Recognized,
  areaId: string | null,
  reminders: number[],
  now: Date,
): EventFormState {
  const form = newEventForm({
    start: rec.start ?? nextFullHour(now),
    allDay: rec.allDay,
    areaId,
    title: rec.title,
    reminders,
  });
  if (rec.end === null) return form;
  return rec.allDay ? form : { ...form, endDay: dayOf(rec.end), endTime: timeOf(rec.end) };
}

export async function saveCapture(
  repos: Repositories,
  input: string,
  rec: Recognized,
  kind: CaptureKind,
  options: CaptureOptions,
): Promise<SaveResult> {
  const areaId = rec.areaId ?? options.defaultAreaId;

  if (kind === 'note') {
    const added = await repos.inbox.add(input, options.source);
    if (added === null) throw new CaptureError('Bitte gib etwas ein.');
    const changes =
      rec.areaId === null
        ? added.changes
        : mergeChanges(added.changes, await repos.inbox.assignArea(added.id, rec.areaId));
    return { label: 'In der Inbox', changes, revert: null, undoable: true };
  }

  if (rec.title === '') throw new CaptureError('Bitte gib einen Titel ein.');
  if (areaId === null) throw new CaptureError('Lege zuerst einen Bereich an.');

  if (kind === 'task') {
    const list = await repos.lists.ensureTaskList(areaId);
    const added = await repos.lists.addItem(list.id, rec.title, rec.dueDay);
    if (added === null) throw new CaptureError('Bitte gib einen Titel ein.');
    return { label: 'Aufgabe angelegt', changes: added.changes, revert: null, undoable: true };
  }

  const form = captureEventForm(rec, areaId, options.reminders, options.now);
  const saved = await newEventTarget(repos, null, options.createInIcloud).save(form, 'all');
  if (saved.created === undefined || rec.personIds.length === 0) return saved;
  let changes = saved.changes;
  for (const personId of rec.personIds) {
    changes = mergeChanges(changes, await repos.people.link(saved.created, personId));
  }
  return { ...saved, changes };
}
