/**
 * App events (PROMPT.md §5 `events`, §7.2) including recurrence edit scopes:
 * - 'this':      only the chosen occurrence (exdate on the series + a detached single event)
 * - 'following': the chosen occurrence and all later ones (series is split)
 * - 'all':       the whole series
 */
import { rebaseFilm } from '@/features/film/logic';
import {
  baseColumns,
  commit,
  load,
  touched,
  write,
  type ChangeSet,
  type RepoContext,
  type Write,
} from '@/data/rows';
import type { Row } from '@/data/types';

import { continuationRule, splitExdates, truncatedRule, withExdate } from './recurrence';

export type AppEvent = Row<'events'>;

export const EDIT_SCOPES = ['this', 'following', 'all'] as const;
export type EditScope = (typeof EDIT_SCOPES)[number];

export const EDIT_SCOPE_LABELS: Record<EditScope, string> = {
  this: 'Nur dieser Termin',
  following: 'Dieser und alle folgenden',
  all: 'Alle Termine der Serie',
};

/** Fields the event form edits. */
export type EventInput = Pick<
  AppEvent,
  | 'area_id'
  | 'title'
  | 'start_at'
  | 'end_at'
  | 'all_day'
  | 'rrule'
  | 'location_text'
  | 'notes'
  | 'travel_mode'
  | 'travel_minutes'
  | 'prep_minutes'
> &
  Partial<
    Pick<
      AppEvent,
      | 'film_status'
      | 'call_at'
      | 'wrap_at'
      | 'shoot_day_no'
      | 'shoot_day_total'
      | 'template_id'
      | 'pending_ical_export'
    >
  >;

const EVENT_DEFAULTS = {
  exdates: [] as string[],
  smart_wake: true,
  film_status: null,
  call_at: null,
  wrap_at: null,
  shoot_day_no: null,
  shoot_day_total: null,
  pending_ical_export: false,
  template_id: null,
};

/** Identifies one occurrence of an event (the event itself when it does not repeat). */
export type OccurrenceRef = { eventId: string; originalStart: string };

function shiftIso(iso: string, deltaMs: number): string {
  return new Date(Date.parse(iso) + deltaMs).toISOString();
}

function shiftNullable(iso: string | null, deltaMs: number): string | null {
  return iso === null ? null : shiftIso(iso, deltaMs);
}

export function createEventRepository(ctx: RepoContext) {
  async function remindersOf(eventId: string): Promise<Row<'reminders'>[]> {
    return ctx.store.list('reminders', { eq: { target_type: 'event', target_ref: eventId } });
  }

  /** Copies the reminders of a series to a new event (detached occurrence or split series). */
  async function copyReminders(fromId: string, toId: string): Promise<Write[]> {
    return (await remindersOf(fromId)).map((r) =>
      write('reminders', { ...r, ...baseColumns(ctx), target_ref: toId }),
    );
  }

  async function deleteWithReminders(event: AppEvent): Promise<ChangeSet> {
    const ts = ctx.now().toISOString();
    const reminders = await remindersOf(event.id);
    return commit(ctx, [
      write('events', { ...event, deleted_at: ts, updated_at: ts }),
      ...reminders.map((r) => write('reminders', { ...r, deleted_at: ts, updated_at: ts })),
    ]);
  }

  /** Splits a series at an occurrence and applies `input` to the new part. */
  async function splitSeries(series: AppEvent, occStart: Date, input: EventInput): Promise<ChangeSet> {
    const truncated = truncatedRule(series, occStart);
    if (truncated === null) return updateAll(series, occStart, input);
    const { before, after } = splitExdates(series.exdates, occStart);
    const timeShift = Date.parse(input.start_at) - occStart.getTime();
    const continuation: AppEvent = {
      ...series,
      ...input,
      ...baseColumns(ctx),
      rrule: input.rrule === series.rrule ? continuationRule(series, occStart) : input.rrule,
      exdates: input.rrule === series.rrule ? after.map((d) => shiftIso(d, timeShift)) : [],
    };
    return commit(ctx, [
      write('events', touched(ctx, series, { rrule: truncated, exdates: before })),
      write('events', continuation),
      ...(await copyReminders(series.id, continuation.id)),
    ]);
  }

  /** Applies `input` to the whole series; a moved occurrence moves the series by the same amount. */
  async function updateAll(series: AppEvent, occStart: Date, input: EventInput): Promise<ChangeSet> {
    if (series.rrule === null) return commit(ctx, [write('events', touched(ctx, series, input))]);
    const shift = Date.parse(input.start_at) - occStart.getTime();
    const duration = Date.parse(input.end_at) - Date.parse(input.start_at);
    const start = shiftIso(series.start_at, shift);
    return commit(ctx, [
      write(
        'events',
        touched(ctx, series, {
          ...rebaseFilm(input, input.start_at, start),
          start_at: start,
          end_at: shiftIso(start, duration),
          exdates: input.rrule === series.rrule ? series.exdates.map((d) => shiftIso(d, shift)) : [],
        }),
      ),
    ]);
  }

  return {
    get(id: string): Promise<AppEvent | null> {
      return ctx.store.get('events', id);
    },

    /** Events that may overlap the range; series are returned whole and expanded by the caller. */
    listInRange(range: { start: Date; end: Date }): Promise<AppEvent[]> {
      return ctx.store.list('events', {
        overlaps: { start: range.start.toISOString(), end: range.end.toISOString() },
      });
    },

    async create(input: EventInput): Promise<{ id: string; changes: ChangeSet }> {
      const row: AppEvent = { ...baseColumns(ctx), ...EVENT_DEFAULTS, ...input, title: input.title.trim() };
      return { id: row.id, changes: await commit(ctx, [write('events', row)]) };
    },

    async update(ref: OccurrenceRef, input: EventInput, scope: EditScope): Promise<ChangeSet> {
      const event = await load(ctx, 'events', ref.eventId);
      const occStart = new Date(ref.originalStart);
      const normalized = { ...input, title: input.title.trim() };
      if (event.rrule === null || scope === 'all') return updateAll(event, occStart, normalized);

      if (scope === 'this') {
        const detached: AppEvent = {
          ...event,
          ...normalized,
          ...baseColumns(ctx),
          rrule: null,
          exdates: [],
        };
        return commit(ctx, [
          write('events', touched(ctx, event, { exdates: withExdate(event.exdates, occStart) })),
          write('events', detached),
          ...(await copyReminders(event.id, detached.id)),
        ]);
      }
      return splitSeries(event, occStart, normalized);
    },

    async remove(ref: OccurrenceRef, scope: EditScope): Promise<ChangeSet> {
      const event = await load(ctx, 'events', ref.eventId);
      const occStart = new Date(ref.originalStart);
      if (event.rrule === null || scope === 'all') return deleteWithReminders(event);
      if (scope === 'this') {
        return commit(ctx, [
          write('events', touched(ctx, event, { exdates: withExdate(event.exdates, occStart) })),
        ]);
      }
      const truncated = truncatedRule(event, occStart);
      if (truncated === null) return deleteWithReminders(event);
      const { before } = splitExdates(event.exdates, occStart);
      return commit(ctx, [write('events', touched(ctx, event, { rrule: truncated, exdates: before }))]);
    },

    async setTemplate(id: string, templateId: string | null): Promise<ChangeSet> {
      const event = await load(ctx, 'events', id);
      return commit(ctx, [write('events', touched(ctx, event, { template_id: templateId }))]);
    },

    /** Moves a single event or the whole series by drag (keeps duration). */
    async move(ref: OccurrenceRef, newStart: Date, scope: EditScope): Promise<ChangeSet> {
      const event = await load(ctx, 'events', ref.eventId);
      const occStart = new Date(ref.originalStart);
      const occEnd =
        event.rrule === null
          ? new Date(event.end_at)
          : new Date(occStart.getTime() + Date.parse(event.end_at) - Date.parse(event.start_at));
      // Call and wrap of the moved occurrence, kept at their distance to the new start.
      const film = rebaseFilm(
        {
          call_at: shiftNullable(event.call_at, occStart.getTime() - Date.parse(event.start_at)),
          wrap_at: shiftNullable(event.wrap_at, occStart.getTime() - Date.parse(event.start_at)),
        },
        occStart.toISOString(),
        newStart.toISOString(),
      );
      const input: EventInput = {
        area_id: event.area_id,
        title: event.title,
        start_at: newStart.toISOString(),
        end_at: new Date(newStart.getTime() + occEnd.getTime() - occStart.getTime()).toISOString(),
        all_day: event.all_day,
        rrule: event.rrule,
        location_text: event.location_text,
        notes: event.notes,
        travel_mode: event.travel_mode,
        travel_minutes: event.travel_minutes,
        prep_minutes: event.prep_minutes,
        film_status: event.film_status,
        shoot_day_no: event.shoot_day_no,
        shoot_day_total: event.shoot_day_total,
        ...film,
      };
      return this.update(ref, input, scope);
    },
  };
}

export type EventRepository = ReturnType<typeof createEventRepository>;
