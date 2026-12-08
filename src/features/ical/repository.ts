/**
 * iCloud data that the app keeps itself (PROMPT.md §7.2): calendar → area mapping (with write
 * target), the overlay with extra data per iCloud event, and the read-only mirror for the PC.
 * All rows have stable ids from their key, so iPhone and PC never create duplicates.
 */
import { stableId } from '@/data/stableId';
import { assertValid, commit, write, type ChangeSet, type RepoContext } from '@/data/rows';
import type { Row } from '@/data/types';
import type { ExternalOccurrence } from '@/features/calendar/externalItems';
import { addDays, startOfDay, today } from '@/shared/utils/wallTime';

export type CalendarMapping = Row<'calendar_mappings'>;
export type ExternalMeta = Row<'external_event_meta'>;
export type MirrorRow = Row<'external_event_mirror'>;

/** Mirror window (PROMPT.md §7.2): −30 to +180 days. */
export const MIRROR_PAST_DAYS = 30;
export const MIRROR_FUTURE_DAYS = 180;

export function mirrorWindow(now: Date): { start: Date; end: Date } {
  const day = today(now);
  return {
    start: startOfDay(addDays(day, -MIRROR_PAST_DAYS)),
    end: startOfDay(addDays(day, MIRROR_FUTURE_DAYS)),
  };
}

export type MetaPatch = Partial<
  Pick<
    ExternalMeta,
    | 'area_id'
    | 'travel_mode'
    | 'travel_minutes'
    | 'prep_minutes'
    | 'smart_wake'
    | 'film_status'
    | 'call_at'
    | 'wrap_at'
    | 'shoot_day_no'
    | 'shoot_day_total'
    | 'template_id'
  >
>;

function sameMirror(row: MirrorRow, occ: ExternalOccurrence): boolean {
  return (
    row.deleted_at === null &&
    row.calendar_title === occ.calendarTitle &&
    row.title === occ.title &&
    row.start_at === occ.start.toISOString() &&
    row.end_at === occ.end.toISOString() &&
    row.all_day === occ.allDay &&
    row.location_text === occ.locationText
  );
}

/**
 * Rows to save so the mirror equals `occurrences`: new and changed occurrences, and soft deletes
 * for rows that are no longer there. Unchanged rows are not touched (no needless sync traffic).
 */
export function mirrorWrites(
  existing: MirrorRow[],
  occurrences: ExternalOccurrence[],
  userId: string,
  now: Date,
): MirrorRow[] {
  const ts = now.toISOString();
  const byKey = new Map(existing.map((r) => [r.external_key, r]));
  const seen = new Set<string>();
  const out: MirrorRow[] = [];
  for (const occ of occurrences) {
    if (seen.has(occ.externalKey)) continue;
    seen.add(occ.externalKey);
    const row = byKey.get(occ.externalKey);
    if (row !== undefined && sameMirror(row, occ)) continue;
    out.push({
      id: row?.id ?? stableId(userId, 'external_event_mirror', occ.externalKey),
      user_id: userId,
      created_at: row?.created_at ?? ts,
      updated_at: ts,
      server_updated_at: row?.server_updated_at ?? null,
      deleted_at: null,
      external_key: occ.externalKey,
      calendar_title: occ.calendarTitle,
      title: occ.title,
      start_at: occ.start.toISOString(),
      end_at: occ.end.toISOString(),
      all_day: occ.allDay,
      location_text: occ.locationText,
      last_seen_at: ts,
    });
  }
  for (const row of existing) {
    if (row.deleted_at === null && !seen.has(row.external_key)) {
      out.push({ ...row, deleted_at: ts, updated_at: ts });
    }
  }
  return out;
}

export function createIcalRepository(ctx: RepoContext) {
  const userId = () => ctx.store.userId;

  async function getMapping(calendarId: string): Promise<CalendarMapping | null> {
    const row = await ctx.store.get('calendar_mappings', stableId(userId(), 'calendar_mapping', calendarId));
    return row !== null && row.deleted_at === null ? row : null;
  }

  return {
    listMappings(): Promise<CalendarMapping[]> {
      return ctx.store.list('calendar_mappings');
    },

    /** Changes one calendar's mapping. A write target is unique per area. */
    async setMapping(
      calendar: { id: string; title: string },
      patch: Partial<Pick<CalendarMapping, 'area_id' | 'include' | 'is_write_target'>>,
    ): Promise<ChangeSet> {
      const ts = ctx.now().toISOString();
      const current = await getMapping(calendar.id);
      const next: CalendarMapping = {
        id: stableId(userId(), 'calendar_mapping', calendar.id),
        user_id: userId(),
        created_at: current?.created_at ?? ts,
        updated_at: ts,
        server_updated_at: current?.server_updated_at ?? null,
        deleted_at: null,
        ical_calendar_id: calendar.id,
        calendar_title: calendar.title,
        area_id: current?.area_id ?? null,
        include: current?.include ?? true,
        is_write_target: current?.is_write_target ?? false,
        ...patch,
      };
      // Without an area or hidden, a calendar cannot be a write target.
      if (next.area_id === null || !next.include) next.is_write_target = false;
      const writes = [write('calendar_mappings', next)];
      if (next.is_write_target) {
        const others = (await this.listMappings()).filter(
          (m) => m.id !== next.id && m.area_id === next.area_id && m.is_write_target,
        );
        for (const m of others)
          writes.push(write('calendar_mappings', { ...m, is_write_target: false, updated_at: ts }));
      }
      return commit(ctx, writes);
    },

    /** The iCloud calendar new events of this area are created in, if any (PROMPT.md §7.2 "Schreibziel"). */
    async writeTarget(areaId: string): Promise<CalendarMapping | null> {
      const mappings = await this.listMappings();
      return mappings.find((m) => m.area_id === areaId && m.is_write_target && m.include) ?? null;
    },

    async getMeta(key: string): Promise<ExternalMeta | null> {
      const row = await ctx.store.get('external_event_meta', stableId(userId(), 'external_event_meta', key));
      return row !== null && row.deleted_at === null ? row : null;
    },

    listMeta(): Promise<ExternalMeta[]> {
      return ctx.store.list('external_event_meta');
    },

    async setMeta(key: string, patch: MetaPatch): Promise<ChangeSet> {
      const ts = ctx.now().toISOString();
      const current = await this.getMeta(key);
      const row: ExternalMeta = {
        id: stableId(userId(), 'external_event_meta', key),
        user_id: userId(),
        created_at: current?.created_at ?? ts,
        updated_at: ts,
        server_updated_at: current?.server_updated_at ?? null,
        deleted_at: null,
        external_key: key,
        area_id: current?.area_id ?? null,
        travel_minutes: current?.travel_minutes ?? null,
        prep_minutes: current?.prep_minutes ?? null,
        smart_wake: current?.smart_wake ?? true,
        film_status: current?.film_status ?? null,
        call_at: current?.call_at ?? null,
        wrap_at: current?.wrap_at ?? null,
        shoot_day_no: current?.shoot_day_no ?? null,
        shoot_day_total: current?.shoot_day_total ?? null,
        travel_mode: current?.travel_mode ?? null,
        template_id: current?.template_id ?? null,
        ...patch,
      };
      return commit(ctx, [write('external_event_meta', row)]);
    },

    /**
     * Makes the mirror equal to the given occurrences of the mirror window. Saved without a change
     * event: the sync run that calls this pushes the rows right away.
     */
    async refreshMirror(occurrences: ExternalOccurrence[]): Promise<number> {
      const existing = await ctx.store.list('external_event_mirror');
      const rows = mirrorWrites(existing, occurrences, userId(), ctx.now());
      for (const row of rows) assertValid('external_event_mirror', row);
      await ctx.store.save('external_event_mirror', rows);
      return rows.length;
    },
  };
}
