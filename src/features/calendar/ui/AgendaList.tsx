/** Agenda: list of the coming days that have items, grouped by day. */
import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, fonts, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { today, type Day } from '@/shared/utils/wallTime';
import { useNow } from '@/shared/utils/useNow';

import { itemsByDay, type CalendarItem } from '../items';

import { EventChip } from './EventChip';

const dayTitle = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

export function agendaDayLabel(day: Day, todayDay: Day): string {
  const label = dayTitle.format(new Date(`${day}T00:00:00Z`));
  return day === todayDay ? `Heute · ${label}` : label;
}

type AgendaListProps = {
  days: Day[];
  items: CalendarItem[];
  /** Shown when no day has items. */
  empty: ReactNode;
  footer?: ReactNode;
};

export function AgendaList({ days, items, empty, footer }: AgendaListProps) {
  const todayDay = today(useNow());
  const byDay = useMemo(() => itemsByDay(items, days), [items, days]);
  const filled = days.filter((d) => (byDay.get(d) ?? []).length > 0);

  return (
    <View style={styles.list}>
      {filled.length === 0 && empty}
      {filled.map((day) => (
        <View key={day} style={styles.day}>
          <AppText
            variant="small"
            accessibilityRole="header"
            style={day === todayDay ? styles.today : styles.dayLabel}
          >
            {agendaDayLabel(day, todayDay)}
          </AppText>
          {(byDay.get(day) ?? []).map((item) => (
            <EventChip key={item.key} item={item} day={day} style={styles.chip} />
          ))}
        </View>
      ))}
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: space.lg,
  },
  day: {
    gap: space.xs,
  },
  dayLabel: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
  },
  today: {
    color: colors.accent,
    fontFamily: fonts.semibold,
  },
  chip: {
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
  },
});
