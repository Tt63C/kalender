/**
 * Evening check-ins (PROMPT.md §7.5): one row per local day with rating 1–5 and free text. The id is
 * derived from the day, so iPhone and PC write the same row. A saved row marks the evening as done.
 */
import { commit, write, type ChangeSet, type RepoContext } from '@/data/rows';
import { stableId } from '@/data/stableId';
import type { Row } from '@/data/types';
import type { Day } from '@/shared/utils/wallTime';

export type Checkin = Row<'checkins'>;

export const CHECKIN_TEXT_MAX = 5000;

export function createCheckinRepository(ctx: RepoContext) {
  const idOf = (day: Day) => stableId(ctx.store.userId, 'checkin', day);

  return {
    async get(day: Day): Promise<Checkin | null> {
      const row = await ctx.store.get('checkins', idOf(day));
      return row === null || row.deleted_at !== null ? null : row;
    },

    /** Check-ins since `fromDay`, newest first. */
    listSince(fromDay: Day): Promise<Checkin[]> {
      return ctx.store.list('checkins', {
        since: { column: 'day', value: fromDay },
        orderBy: { column: 'day', desc: true },
      });
    },

    async save(day: Day, input: { rating: number | null; text: string }): Promise<ChangeSet> {
      const id = idOf(day);
      const existing = await ctx.store.get('checkins', id);
      const ts = ctx.now().toISOString();
      const text = input.text.trim().slice(0, CHECKIN_TEXT_MAX);
      const row: Checkin = {
        id,
        user_id: ctx.store.userId,
        created_at: existing?.created_at ?? ts,
        updated_at: ts,
        server_updated_at: existing?.server_updated_at ?? null,
        deleted_at: null,
        day,
        rating: input.rating,
        text: text === '' ? null : text,
      };
      return commit(ctx, [write('checkins', row)]);
    },
  };
}

export type CheckinRepository = ReturnType<typeof createCheckinRepository>;
