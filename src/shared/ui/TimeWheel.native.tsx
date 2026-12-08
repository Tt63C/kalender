/**
 * iOS wheel picker for a time of day, like the alarm editor of the Clock app (user wish, Phase 2).
 * Docs: https://docs.expo.dev/versions/v58.0.0/sdk/date-time-picker/ (@react-native-community/datetimepicker
 * 9.2.1; props checked against the installed typings: display "spinner", timeZoneName, themeVariant).
 */
import DateTimePicker from '@react-native-community/datetimepicker';

import { colors } from '@/shared/theme';
import { DISPLAY_TIME_ZONE } from '@/shared/utils/date';
import { atLocalTime, timeOf, type Day } from '@/shared/utils/wallTime';

export const TIME_WHEEL_AVAILABLE = true;

export function TimeWheel({
  day,
  value,
  label,
  onChange,
}: {
  day: Day;
  /** "HH:MM" */
  value: string;
  label: string;
  onChange: (time: string) => void;
}) {
  const [h, m] = value.split(':').map(Number);
  return (
    <DateTimePicker
      accessibilityLabel={label}
      value={atLocalTime(day, h ?? 0, m ?? 0)}
      mode="time"
      display="spinner"
      locale="de-DE"
      timeZoneName={DISPLAY_TIME_ZONE}
      themeVariant="dark"
      textColor={colors.text}
      onValueChange={(_event, date) => onChange(timeOf(date))}
    />
  );
}
