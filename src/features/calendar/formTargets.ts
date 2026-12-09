/**
 * Where the event form saves to. The same form edits app events (SQLite/Supabase) and, on the
 * iPhone, iCloud events (EventKit + overlay). New events go to iCloud when their area has a write
 * target (PROMPT.md §7.2 "Schreibziel"), otherwise into the app.
 */
import { mergeChanges, type ChangeSet } from '@/data/rows';
import type { Repositories } from '@/data/repositories';

import { applyTemplate } from '@/features/templates/apply';
import type { Template } from '@/features/templates/logic';

import type { EventFormState } from './eventForm';
import { formToFields, formToInput } from './eventForm';
import type { AppEvent, EditScope } from './eventsRepository';

export type SaveResult = {
  label: string;
  changes: ChangeSet;
  /** Reverts changes outside the app database (EventKit), before `changes` are undone. */
  revert: (() => Promise<void>) | null;
  /** false: the change cannot be undone completely, so no undo is offered. */
  undoable: boolean;
  /** New events: what was created (people can be linked to it). */
  created?: { type: 'event' | 'external_event'; ref: string };
};

export type FormTarget = {
  /** Existing series: ask "nur dieser / folgende / alle". */
  recurring: boolean;
  /** iCloud series rules are edited in Apple's Kalender app. */
  recurrenceEditable: boolean;
  /** iCloud events may keep the area of their calendar ("Wie Kalender"). */
  areaOptional: boolean;
  save(form: EventFormState, scope: EditScope): Promise<SaveResult>;
  remove: ((scope: EditScope) => Promise<SaveResult>) | null;
};

export class FormError extends Error {}

/** Creates the event in the app, or in iCloud if the area has a write target. */
export function newEventTarget(
  repos: Repositories,
  inboxId: string | null,
  createInIcloud: ((form: EventFormState, calendarId: string) => Promise<SaveResult>) | null,
  template: Pick<Template, 'id' | 'area_id' | 'checklist_items'> | null = null,
): FormTarget {
  return {
    recurring: false,
    recurrenceEditable: true,
    areaOptional: false,
    async save(form) {
      const result = formToInput(form);
      if (!result.ok) throw new FormError(result.error);
      const target = await repos.ical.writeTarget(result.input.area_id);
      let saved: SaveResult;
      if (target !== null && createInIcloud !== null) {
        saved = await createInIcloud(form, target.ical_calendar_id);
      } else {
        // Without EventKit (PC) the iPhone forwards it to iCloud after the next sync (ical/forward.ts).
        const forward = target !== null && createInIcloud === null;
        const created = await repos.events.create({ ...result.input, pending_ical_export: forward });
        const reminders = await repos.reminders.setFor('event', created.id, form.reminders);
        saved = {
          label: forward ? 'Termin angelegt · kommt über das iPhone in iCloud' : 'Termin angelegt',
          changes: mergeChanges(created.changes, reminders),
          revert: null,
          undoable: true,
          created: { type: 'event', ref: created.id },
        };
      }
      if (template !== null && saved.created !== undefined) {
        const applied = await applyTemplate(repos, saved.created, template, result.input.area_id);
        saved = { ...saved, changes: mergeChanges(saved.changes, applied) };
      }
      if (inboxId !== null) {
        saved = { ...saved, changes: mergeChanges(saved.changes, await repos.inbox.markProcessed(inboxId)) };
      }
      return saved;
    },
    remove: null,
  };
}

export function appEventTarget(repos: Repositories, event: AppEvent, originalStart: string): FormTarget {
  const ref = { eventId: event.id, originalStart };
  return {
    recurring: event.rrule !== null,
    recurrenceEditable: true,
    areaOptional: false,
    async save(form, scope) {
      const result = formToInput(form);
      if (!result.ok) throw new FormError(result.error);
      const changes = await repos.events.update(ref, result.input, scope);
      // 'this' / 'following' create a new event: the reminders belong to it.
      const createdEvent = changes.entries.find((e) => e.table === 'events' && e.before === null);
      const reminders = await repos.reminders.setFor('event', createdEvent?.id ?? event.id, form.reminders);
      return {
        label: 'Termin geändert',
        changes: mergeChanges(changes, reminders),
        revert: null,
        undoable: true,
      };
    },
    async remove(scope) {
      return {
        label: 'Termin gelöscht',
        changes: await repos.events.remove(ref, scope),
        revert: null,
        undoable: true,
      };
    },
  };
}

/** Validates the form for an iCloud event (area optional). */
export function icloudFields(form: EventFormState) {
  const result = formToFields(form);
  if (!result.ok) throw new FormError(result.error);
  return result.fields;
}
