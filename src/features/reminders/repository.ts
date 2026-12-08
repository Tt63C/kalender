/**
 * Reminders per appointment (PROMPT.md §7.3). Several per event; they apply to every occurrence
 * of a series.
 */
import { baseColumns, commit, write, type ChangeSet, type RepoContext } from '@/data/rows';
import type { Row } from '@/data/types';
import type { EVENT_TARGET_TYPES } from '@/shared/models/enums';

export type Reminder = Row<'reminders'>;
export type ReminderTargetType = (typeof EVENT_TARGET_TYPES)[number];

/** Presets in the event form: 0, 5, 15, 30, 60 min, 1 day (§7.3); custom values are allowed too. */
export const REMINDER_PRESETS = [0, 5, 15, 30, 60, 1440] as const;

export function reminderLabel(offsetMinutes: number): string {
  if (offsetMinutes === 0) return 'Zum Beginn';
  if (offsetMinutes % 1440 === 0) {
    const days = offsetMinutes / 1440;
    return days === 1 ? '1 Tag vorher' : `${days} Tage vorher`;
  }
  if (offsetMinutes % 60 === 0) {
    const hours = offsetMinutes / 60;
    return hours === 1 ? '1 Stunde vorher' : `${hours} Stunden vorher`;
  }
  return `${offsetMinutes} Minuten vorher`;
}

export function createReminderRepository(ctx: RepoContext) {
  return {
    listFor(targetType: ReminderTargetType, targetRef: string): Promise<Reminder[]> {
      return ctx.store.list('reminders', {
        eq: { target_type: targetType, target_ref: targetRef },
        orderBy: { column: 'offset_minutes' },
      });
    },

    /** All active reminders (input of the notification scheduler). */
    listAll(): Promise<Reminder[]> {
      return ctx.store.list('reminders');
    },

    /** Makes the notification reminders of a target equal to `offsets` (minutes before start). */
    async setFor(targetType: ReminderTargetType, targetRef: string, offsets: number[]): Promise<ChangeSet> {
      const wanted = [...new Set(offsets)].filter((o) => Number.isInteger(o) && o >= 0);
      const existing = (await this.listFor(targetType, targetRef)).filter((r) => r.kind === 'notification');
      const ts = ctx.now().toISOString();
      const writes = [
        ...existing
          .filter((r) => !wanted.includes(r.offset_minutes))
          .map((r) => write('reminders', { ...r, deleted_at: ts, updated_at: ts })),
        ...wanted
          .filter((o) => !existing.some((r) => r.offset_minutes === o))
          .map((o) =>
            write('reminders', {
              ...baseColumns(ctx),
              target_type: targetType,
              target_ref: targetRef,
              offset_minutes: o,
              kind: 'notification' as const,
            }),
          ),
      ];
      return commit(ctx, writes);
    },
  };
}

export type ReminderRepository = ReturnType<typeof createReminderRepository>;
