/**
 * Deleting an iCloud event through EventKit is final, so the app keeps a snapshot in
 * `trash_external` first (PROMPT.md §13.6): fields, rule, calendar, overlay rows and reminders.
 * Restoring creates a new event and moves the overlay to its new key. Pure functions, tested.
 */
import { z } from 'zod';

import { EDIT_SCOPES, type EditScope } from '@/features/calendar/eventsRepository';
import { continuationRule, formatRule, parseRule, type RecurrenceSpec } from '@/features/calendar/recurrence';
import { nativeRecurrence } from '@/features/ical/nativeRecurrence';
import { externalKey, parseExternalKey } from '@/features/ical/externalKey';
import { toOccurrence } from '@/features/ical/occurrences';
import type { ExternalMeta, MetaPatch } from '@/features/ical/repository';
import { externalEventMetaSchema } from '@/shared/models/tables';
import { dayOf } from '@/shared/utils/wallTime';

import type { NativeCalendarEvent, NativeEventFields, NativeRecurrence } from '../../../modules/calendar-ext';

const metaDataSchema = externalEventMetaSchema
  .omit({
    id: true,
    user_id: true,
    created_at: true,
    updated_at: true,
    server_updated_at: true,
    deleted_at: true,
    external_key: true,
  })
  // Snapshots written before Phase 2 have no template_id.
  .extend({ template_id: z.uuid().nullable().default(null) });

const recurrenceSchema = z.strictObject({
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  interval: z.int().min(1),
  weekdays: z.array(z.int().min(1).max(7)),
  count: z.int().min(1).nullable(),
  untilMs: z.number().nullable(),
});

export const icloudSnapshotSchema = z.strictObject({
  version: z.literal(1),
  calendarId: z.string().min(1),
  calendarTitle: z.string(),
  externalId: z.string().min(1),
  /** What was deleted: one occurrence, this and following, or everything (single events: 'all'). */
  scope: z.enum(EDIT_SCOPES),
  fields: z.strictObject({
    title: z.string(),
    startMs: z.number(),
    endMs: z.number(),
    allDay: z.boolean(),
    location: z.string().nullable(),
    notes: z.string().nullable(),
  }),
  recurrence: recurrenceSchema.nullable(),
  /** A series whose rule the app cannot recreate: restoring brings back only its first occurrence. */
  ruleLost: z.boolean(),
  /** Overlay rows; occurrenceMs null = the restored event itself (single event). */
  meta: z.array(z.strictObject({ occurrenceMs: z.number().nullable(), data: metaDataSchema })),
  /** Reminder offsets in minutes, they apply to the restored event (series-wide). */
  reminders: z.array(z.int().min(0)),
});

export type IcloudSnapshot = z.infer<typeof icloudSnapshotSchema>;

export type SnapshotInput = {
  event: NativeCalendarEvent;
  scope: EditScope;
  /** All overlay rows (the function picks those of this event). */
  metas: ExternalMeta[];
  reminders: number[];
};

export type DeletePlan = {
  snapshot: IcloudSnapshot;
  /** Overlay rows that belong to the deleted part. */
  metaIds: string[];
  /** Series-wide reminders go only when the whole event goes. */
  deleteReminders: boolean;
};

function specOf(rec: NativeRecurrence): RecurrenceSpec {
  return {
    freq: rec.frequency,
    interval: rec.interval,
    weekdays: rec.frequency === 'weekly' ? rec.weekdays : [],
    end:
      rec.count !== null
        ? { kind: 'count', count: rec.count }
        : rec.untilMs !== null
          ? { kind: 'until', until: dayOf(new Date(rec.untilMs)) }
          : { kind: 'never' },
  };
}

/** Values of an event as module input (all-day end as exclusive midnight). */
function fieldsAt(event: NativeCalendarEvent, startMs: number, endMs: number): NativeEventFields {
  const occ = toOccurrence({ ...event, startMs, endMs, occurrenceMs: startMs });
  return {
    title: event.title,
    startMs: occ?.start.getTime() ?? startMs,
    endMs: occ?.end.getTime() ?? endMs,
    allDay: event.allDay,
    location: event.location,
    notes: event.notes,
  };
}

function metaData(row: ExternalMeta): MetaPatch & z.infer<typeof metaDataSchema> {
  const { id, user_id, created_at, updated_at, server_updated_at, deleted_at, external_key, ...data } = row;
  return metaDataSchema.parse(data);
}

export function planIcloudDelete({ event, scope: requested, metas, reminders }: SnapshotInput): DeletePlan {
  if (event.calendarId === null) throw new Error('Event without calendar');
  const scope: EditScope = event.recurring ? requested : 'all';
  const ownMetas = metas
    .filter((m) => m.deleted_at === null)
    .map((m) => ({ row: m, ...parseExternalKey(m.external_key) }))
    .filter((m) => m.externalId === event.externalId);

  const occurrence = fieldsAt(event, event.startMs, event.endMs);
  let fields = occurrence;
  let recurrence: NativeRecurrence | null = null;
  let ruleLost = false;
  let picked: typeof ownMetas;
  let restoredRecurring = false;

  if (!event.recurring || scope === 'this') {
    // The occurrence comes back as a standalone event.
    const ownKey = externalKey(event.externalId, event.recurring, new Date(event.occurrenceMs));
    picked = ownMetas.filter((m) => m.row.external_key === ownKey);
  } else {
    const rec = event.recurrence ?? null;
    const seriesStartMs = event.seriesStartMs;
    if (rec === null || seriesStartMs === undefined) {
      ruleLost = true;
    } else if (scope === 'all') {
      recurrence = rec;
      fields = fieldsAt(
        event,
        seriesStartMs,
        event.seriesEndMs ?? seriesStartMs + (event.endMs - event.startMs),
      );
    } else {
      const seriesStart = new Date(seriesStartMs).toISOString();
      const rule = continuationRule(
        { start_at: seriesStart, end_at: seriesStart, rrule: formatRule(specOf(rec)), exdates: [] },
        new Date(event.occurrenceMs),
      );
      recurrence = nativeRecurrence(parseRule(rule));
    }
    restoredRecurring = recurrence !== null;
    picked = ownMetas.filter(
      (m) =>
        scope === 'all' || (m.occurrenceStart !== null && m.occurrenceStart.getTime() >= event.occurrenceMs),
    );
  }

  return {
    snapshot: {
      version: 1,
      calendarId: event.calendarId,
      calendarTitle: event.calendarTitle,
      externalId: event.externalId,
      scope,
      fields,
      recurrence,
      ruleLost,
      meta: picked.map((m) => ({
        occurrenceMs: restoredRecurring ? (m.occurrenceStart?.getTime() ?? null) : null,
        data: metaData(m.row),
      })),
      reminders: [...new Set(reminders)].sort((a, b) => a - b),
    },
    metaIds: picked.map((m) => m.row.id),
    deleteReminders: scope === 'all',
  };
}

/** Overlay rows for the restored event, keyed by its new identifier. */
export function restoredMetas(
  snapshot: IcloudSnapshot,
  created: { externalId: string; recurring: boolean; occurrenceMs: number },
): { key: string; data: MetaPatch }[] {
  return snapshot.meta.map((m) => ({
    key: externalKey(created.externalId, created.recurring, new Date(m.occurrenceMs ?? created.occurrenceMs)),
    data: m.data,
  }));
}

const SCOPE_TEXT: Record<EditScope, string> = {
  this: '',
  following: ' · Serie ab diesem Termin',
  all: ' · ganze Serie',
};

/** Second line in the trash list. */
export function snapshotDetail(snapshot: IcloudSnapshot): string {
  const series = snapshot.recurrence !== null || snapshot.ruleLost ? SCOPE_TEXT[snapshot.scope] : '';
  return `iCloud · ${snapshot.calendarTitle}${series}`;
}
