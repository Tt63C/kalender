/**
 * PC → iCloud forwarding (PROMPT.md §13.13 / §7.2 "Schreibziel"). The PC cannot reach EventKit: an event
 * it creates in an area with an iCloud write target is saved in the app with `pending_ical_export`. After
 * a sync the iPhone creates it in Apple Kalender, moves overlay data, reminders, people, notes, files and
 * packing lists to the iCloud event and removes the app event.
 *
 * Idempotent: an iCloud event with the same calendar, title and start is reused, so an interrupted run
 * never creates a duplicate. The removed app event keeps `pending_ical_export = true` as the marker
 * "forwarded" (hidden in the trash).
 */
import { commit, mergeChanges, touched, write, type ChangeSet, type Write } from '@/data/rows';
import type { Repositories } from '@/data/repositories';
import type { AppEvent } from '@/features/calendar/eventsRepository';
import { parseRule, type RecurrenceSpec } from '@/features/calendar/recurrence';

import { externalKey } from './externalKey';

export type ForwardDeps = {
  /** Calendar access granted (EventKit). */
  canWrite(): Promise<boolean>;
  /** External id of an existing iCloud event with this calendar, title and (first) start, else null. */
  findExisting(calendarId: string, title: string, start: Date, end: Date): Promise<string | null>;
  create(
    calendarId: string,
    event: AppEvent,
    recurrence: RecurrenceSpec | null,
  ): Promise<{ externalId: string; recurring: boolean; occurrenceMs: number }>;
};

export type ForwardReport = { forwarded: number; cleared: number; failed: number };

async function moveLinks(repos: Repositories, event: AppEvent, externalId: string): Promise<ChangeSet> {
  const ctx = repos.ctx;
  const from = { type: 'event' as const, ref: event.id };
  const to = { type: 'external_event' as const, ref: externalId };
  const writes: Write[] = [];
  for (const note of await repos.notes.list({ target: from })) {
    writes.push(
      write('notes', touched(ctx, note, { target_type: 'external_event', target_ref: externalId })),
    );
  }
  for (const file of await repos.attachments.forOwner(from)) {
    writes.push(
      write('attachments', touched(ctx, file, { owner_type: 'external_event', owner_ref: externalId })),
    );
  }
  for (const list of await repos.lists.forTarget(from)) {
    writes.push(
      write('lists', touched(ctx, list, { target_type: 'external_event', target_ref: externalId })),
    );
  }
  let changes = writes.length === 0 ? { entries: [] } : await commit(ctx, writes);
  for (const person of await repos.people.forTarget(from)) {
    changes = mergeChanges(
      changes,
      await repos.people.link(to, person.id),
      await repos.people.unlink(from, person.id),
    );
  }
  return changes;
}

async function forwardOne(
  repos: Repositories,
  event: AppEvent,
  calendarId: string,
  deps: ForwardDeps,
): Promise<void> {
  const start = new Date(event.start_at);
  const end = new Date(event.end_at);
  let externalId = await deps.findExisting(calendarId, event.title, start, end);
  let key: string;
  if (externalId === null) {
    const created = await deps.create(
      calendarId,
      event,
      event.rrule === null ? null : parseRule(event.rrule),
    );
    externalId = created.externalId;
    key = externalKey(created.externalId, created.recurring, new Date(created.occurrenceMs));
  } else {
    key = externalKey(externalId, event.rrule !== null, start);
  }
  await repos.ical.setMeta(key, {
    // The write target's mapping already gives this area.
    area_id: null,
    travel_mode: event.travel_mode,
    travel_minutes: event.travel_minutes,
    prep_minutes: event.prep_minutes,
    smart_wake: event.smart_wake,
    film_status: event.film_status,
    call_at: event.call_at,
    wrap_at: event.wrap_at,
    shoot_day_no: event.shoot_day_no,
    shoot_day_total: event.shoot_day_total,
    template_id: event.template_id,
  });
  const reminders = await repos.reminders.listFor('event', event.id);
  await repos.reminders.setFor(
    'external_event',
    externalId,
    reminders.filter((r) => r.kind === 'notification').map((r) => r.offset_minutes),
  );
  await moveLinks(repos, event, externalId);
  // Last step: the app event goes (with its reminders); pending_ical_export stays as the marker.
  const ts = repos.ctx.now().toISOString();
  await commit(repos.ctx, [
    write('events', { ...event, deleted_at: ts, updated_at: ts }),
    ...reminders.map((r) => write('reminders', { ...r, deleted_at: ts, updated_at: ts })),
  ]);
}

export async function forwardPendingEvents(repos: Repositories, deps: ForwardDeps): Promise<ForwardReport> {
  const report: ForwardReport = { forwarded: 0, cleared: 0, failed: 0 };
  const pending = await repos.ctx.store.list('events', { eq: { pending_ical_export: true } });
  if (pending.length === 0 || !(await deps.canWrite())) return report;
  for (const event of pending) {
    const target = await repos.ical.writeTarget(event.area_id);
    if (target === null) {
      // The area no longer writes to iCloud: the event simply stays in the app.
      await commit(repos.ctx, [write('events', touched(repos.ctx, event, { pending_ical_export: false }))]);
      report.cleared += 1;
      continue;
    }
    try {
      await forwardOne(repos, event, target.ical_calendar_id, deps);
      report.forwarded += 1;
    } catch (error) {
      console.warn('Forwarding to iCloud failed', error);
      report.failed += 1;
    }
  }
  return report;
}
