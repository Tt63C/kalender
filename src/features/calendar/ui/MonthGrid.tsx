/** Month view: full weeks, up to three items per day, tap a day to open it in the day view. */
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, fonts, radius, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { today, type Day } from '@/shared/utils/wallTime';
import { useNow } from '@/shared/utils/useNow';

import { itemsByDay, type CalendarItem } from '../items';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const MAX_LINES = 3;

type MonthGridProps = {
  days: Day[];
  month: string;
  items: CalendarItem[];
  onSelectDay: (day: Day) => void;
};

export function MonthGrid({ days, month, items, onSelectDay }: MonthGridProps) {
  const todayDay = today(useNow());
  const byDay = useMemo(() => itemsByDay(items, days), [items, days]);
  const weeks = Array.from({ length: days.length / 7 }, (_, w) => days.slice(w * 7, w * 7 + 7));

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {WEEKDAYS.map((d) => (
          <AppText key={d} variant="caption" muted style={styles.weekday}>
            {d}
          </AppText>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={[styles.row, styles.week]}>
          {week.map((day) => {
            const dayItems = byDay.get(day) ?? [];
            const inMonth = day.slice(0, 7) === month;
            const isToday = day === todayDay;
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityLabel={`${Number(day.slice(8, 10))}., ${dayItems.length} Termine`}
                onPress={() => onSelectDay(day)}
                style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
              >
                <View style={[styles.number, isToday && styles.today]}>
                  <AppText
                    variant="small"
                    style={isToday ? styles.todayText : inMonth ? undefined : styles.outside}
                  >
                    {Number(day.slice(8, 10))}
                  </AppText>
                </View>
                {dayItems.slice(0, MAX_LINES).map((item) => (
                  <View key={item.key} style={styles.line}>
                    <View style={[styles.dot, { backgroundColor: item.color }]} />
                    <AppText variant="caption" numberOfLines={1} style={styles.lineText}>
                      {item.title === '' ? 'Ohne Titel' : item.title}
                    </AppText>
                  </View>
                ))}
                {dayItems.length > MAX_LINES && (
                  <AppText variant="caption" muted>
                    +{dayItems.length - MAX_LINES}
                  </AppText>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
  },
  week: {
    flex: 1,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    paddingBottom: space.xs,
  },
  cell: {
    flex: 1,
    minHeight: 64,
    padding: 2,
    gap: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.line,
  },
  pressed: {
    backgroundColor: colors.surface,
  },
  number: {
    alignSelf: 'center',
    minWidth: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: {
    backgroundColor: colors.accent,
  },
  todayText: {
    color: colors.onAccent,
    fontFamily: fonts.semibold,
  },
  outside: {
    color: colors.textMuted,
    opacity: 0.6,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  lineText: {
    flex: 1,
  },
});
