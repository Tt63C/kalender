/**
 * Saving the event form to iCloud (EventKit via modules/calendar-ext) plus the app's overlay data
 * (area, travel, reminders). Only used on the iPhone.
 */
import { EMPTY_CHANGES, mergeChanges } from '@/data/rows';
import type { Repositories } from '@/data/repositories';
import type { EventFields, EventFormState } from '@/features/calendar/eventForm';
import type { FormTarget, SaveResult } from '@/features/calendar/formTargets';
import { FormError, icloudFields } from '@/features/calendar/formTargets';
import { parseRule } from '@/features/calendar/recurrence';

import { CalendarExt, type NativeCalendarEvent, type NativeEventFields } from '../../../modules/calendar-ext';

import { calendarAccess } from './eventKit';
import { deleteIcloudEvent, restoreIcloudEvent } from './icloudTrash';
import { externalKey } from './externalKey';
import { nativeRecurrence } from './nativeRecurrence';
import { toOccurrence } from './occurrences';

function moduleOrThrow() {
  if (CalendarExt === null) throw new Error('Das iCloud-Modul fehlt in diesem Build.');
  return CalendarExt;
}

export function nativeFields(fields: EventFields): NativeEventFields {
  return {
    title: fields.title,
    startMs: Date.parse(fields.start_at),
    endMs: Date.parse(fields.end_at),
    allDay: fields.all_day,
    location: fields.location_text,
    notes: fields.notes,
  };
}

/** The event's current values as module input (all-day end as exclusive midnight). */
export function fieldsOf(event: NativeCalendarEvent): NativeEventFields {
  const occ = toOccurrence(event);
  return {
    title: event.title,
    startMs: occ?.start.getTime() ?? event.startMs,
    endMs: occ?.end.getTime() ?? event.endMs,
    allDay: event.allDay,
    location: event.location,
    notes: event.notes,
  };
}

async function saveOverlay(
  repos: Repositories,
  key: string,
  externalId: string,
  form: EventFormState,
  fields: EventFields,
  areaId: string | null,
) {
  const meta = await repos.ical.setMeta(key, {
    area_id: areaId,
    travel_mode: fields.travel_mode,
    travel_minutes: fields.travel_minutes,
    prep_minutes: fields.prep_minutes,
    film_status: fields.film_status ?? null,
    call_at: fields.call_at ?? null,
    wrap_at: fields.wrap_at ?? null,
    shoot_day_no: fields.shoot_day_no ?? null,
    shoot_day_total: fields.shoot_day_total ?? null,
  });
  // Reminders of iCloud events apply to every occurrence, like those of app events.
  const reminders = await repos.reminders.setFor('external_event', externalId, form.reminders);
  return mergeChanges(meta, reminders);
}

/** New event in the iCloud calendar that is the write target of its area. */
export function createInIcloud(repos: Repositories) {
  return async (form: EventFormState, calendarId: string): Promise<SaveResult> => {
    const module = moduleOrThrow();
    const fields = icloudFields(form);
    if ((await calendarAccess()) !== 'granted') {
      throw new FormError(
        'Dieser Bereich speichert in einen iCloud-Kalender, aber der Kalenderzugriff fehlt. Erlaube ihn in den Einstellungen.',
      );
    }
    const recurrence = fields.rrule === null ? null : nativeRecurrence(parseRule(fields.rrule));
    const created = await module.createEvent(calendarId, nativeFields(fields), recurrence);
    const key = externalKey(created.externalId, created.recurring, new Date(created.occurrenceMs));
    // The calendar's mapping already gives the area; the overlay keeps travel data and reminders.
    const changes = await saveOverlay(repos, key, created.externalId, form, fields, null);
    return {
      label: 'Termin in iCloud angelegt',
      changes,
      revert: () => module.deleteEvent(created.externalId, null, created.calendarId, 'all'),
      undoable: true,
      created: { type: 'external_event', ref: created.externalId },
    };
  };
}

/**
 * Editing an iCloud event. `mappingAreaId` is the area of its calendar: choosing it again stores
 * no override. Only single changes can be undone (series edits in EventKit cannot be reverted
 * reliably). Deleting keeps a snapshot in the trash (PROMPT.md §13.6).
 */
export function icloudEventTarget(
  repos: Repositories,
  event: NativeCalendarEvent,
  mappingAreaId: string | null,
): FormTarget {
  const key = externalKey(event.externalId, event.recurring, new Date(event.occurrenceMs));
  const occurrenceMs = event.recurring ? event.occurrenceMs : null;
  return {
    recurring: event.recurring,
    recurrenceEditable: false,
    areaOptional: true,
    async save(form, scope) {
      const module = moduleOrThrow();
      const fields = icloudFields(form);
      const span = event.recurring ? scope : 'this';
      await module.updateEvent(event.externalId, occurrenceMs, event.calendarId, nativeFields(fields), span);
      const areaId = form.areaId === mappingAreaId ? null : form.areaId;
      const changes = await saveOverlay(repos, key, event.externalId, form, fields, areaId);
      const before = fieldsOf(event);
      return {
        label: 'iCloud-Termin geändert',
        changes,
        revert:
          span === 'this'
            ? async () => {
                await module.updateEvent(event.externalId, occurrenceMs, event.calendarId, before, 'this');
              }
            : null,
        undoable: span === 'this',
      };
    },
    async remove(scope) {
      const { trashId } = await deleteIcloudEvent(repos, event, scope);
      return {
        label: 'iCloud-Termin gelöscht',
        // The snapshot stays in the trash; undo restores from it (EventKit cannot undelete).
        changes: EMPTY_CHANGES,
        revert: async () => {
          await restoreIcloudEvent(repos, trashId);
        },
        undoable: true,
      };
    },
  };
}
