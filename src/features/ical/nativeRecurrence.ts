/** Recurrence spec of the event form → input of the Swift module (modules/calendar-ext). */
import type { RecurrenceSpec } from '@/features/calendar/recurrence';
import { addDays, startOfDay } from '@/shared/utils/wallTime';

import type { NativeRecurrence } from '../../../modules/calendar-ext';

export function nativeRecurrence(spec: RecurrenceSpec | null): NativeRecurrence | null {
  if (spec === null) return null;
  return {
    frequency: spec.freq,
    interval: spec.interval,
    weekdays: spec.freq === 'weekly' ? spec.weekdays : [],
    count: spec.end.kind === 'count' ? spec.end.count : null,
    // Last moment of the last local day.
    untilMs: spec.end.kind === 'until' ? startOfDay(addDays(spec.end.until, 1)).getTime() - 1 : null,
  };
}
