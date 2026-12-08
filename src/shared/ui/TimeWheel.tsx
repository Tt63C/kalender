/** Web: no wheel picker exists, the TimeField's corrected text entry is used alone. */
import type { Day } from '@/shared/utils/wallTime';

export const TIME_WHEEL_AVAILABLE = false;

export function TimeWheel(_props: {
  day: Day;
  value: string;
  label: string;
  onChange: (time: string) => void;
}) {
  return null;
}
