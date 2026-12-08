/** Compact month for picking a day (forms) and for the desktop sidebar (PROMPT.md §7.17). */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, fonts, radius } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { IconButton } from '@/shared/ui/IconButton';
import { ChevronLeft, ChevronRight } from '@/shared/ui/icons';
import { addMonths, startOfMonth, today, type Day } from '@/shared/utils/wallTime';
import { useNow } from '@/shared/utils/useNow';

import { viewTitle, visibleDays } from '../views';

const WEEKDAYS = ['M', 'D', 'M', 'D', 'F', 'S', 'S'];

type MiniMonthProps = {
  value: Day;
  onChange: (day: Day) => void;
  /** Days before this one cannot be picked. */
  minDay?: Day;
};

export function MiniMonth({ value, onChange, minDay }: MiniMonthProps) {
  const todayDay = today(useNow());
  const [month, setMonth] = useState(startOfMonth(value));
  const days = visibleDays('month', month);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel="Vorheriger Monat"
          onPress={() => setMonth(addMonths(month, -1))}
        />
        <AppText variant="bodyStrong" style={styles.title}>
          {viewTitle('month', month)}
        </AppText>
        <IconButton
          icon={ChevronRight}
          accessibilityLabel="Nächster Monat"
          onPress={() => setMonth(addMonths(month, 1))}
        />
      </View>
      <View style={styles.row}>
        {WEEKDAYS.map((d, i) => (
          <AppText key={i} variant="caption" muted style={styles.cellText}>
            {d}
          </AppText>
        ))}
      </View>
      {Array.from({ length: days.length / 7 }, (_, w) => (
        <View key={w} style={styles.row}>
          {days.slice(w * 7, w * 7 + 7).map((day) => {
            const selected = day === value;
            const disabled = minDay !== undefined && day < minDay;
            const outside = day.slice(0, 7) !== month.slice(0, 7);
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityLabel={day}
                accessibilityState={{ selected, disabled }}
                disabled={disabled}
                onPress={() => onChange(day)}
                style={[styles.cell, selected && styles.selected]}
              >
                <AppText
                  variant="small"
                  style={[
                    styles.cellText,
                    outside && styles.outside,
                    day === todayDay && !selected && styles.today,
                    selected && styles.selectedText,
                    disabled && styles.disabled,
                  ]}
                >
                  {Number(day.slice(8, 10))}
                </AppText>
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
    gap: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  cellText: {
    flex: 1,
    textAlign: 'center',
  },
  selected: {
    backgroundColor: colors.accent,
  },
  selectedText: {
    color: colors.onAccent,
    fontFamily: fonts.semibold,
  },
  today: {
    color: colors.accent,
    fontFamily: fonts.semibold,
  },
  outside: {
    opacity: 0.4,
  },
  disabled: {
    opacity: 0.2,
  },
});
