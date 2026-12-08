/**
 * Day / 3-day / week view: hour grid with side-by-side overlapping events, an all-day row and a
 * line at the current time (PROMPT.md §7.2). Tapping an empty slot creates an event there.
 */
import { useEffect, useMemo, useRef } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type ScrollViewInstance,
} from 'react-native';

import { colors, radius, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { atLocalTime, isoWeekday, today, wallMinutesInDay, type Day } from '@/shared/utils/wallTime';
import { useNow } from '@/shared/utils/useNow';

import { isAllDayRow, itemsByDay, minutesInDay, type CalendarItem } from '../items';
import { layoutDay } from '../layout';

import { EventChip } from './EventChip';
import { openNewEvent } from './openItem';

export const HOUR_HEIGHT = 48;
const GUTTER = 44;
const MIN_EVENT_HEIGHT = 20;
/** Without events the grid opens at 07:00. */
const DEFAULT_SCROLL_HOUR = 7;

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

type TimeGridProps = { days: Day[]; items: CalendarItem[]; areaId?: string };

export function TimeGrid({ days, items, areaId }: TimeGridProps) {
  const now = useNow();
  const todayDay = today(now);
  const nowMinutes = Math.floor(wallMinutesInDay(now, todayDay));
  const scrollRef = useRef<ScrollViewInstance>(null);
  const byDay = useMemo(() => itemsByDay(items, days), [items, days]);

  const firstTimedHour = useMemo(() => {
    let min = Infinity;
    for (const day of days) {
      for (const item of byDay.get(day) ?? []) {
        if (!isAllDayRow(item)) min = Math.min(min, minutesInDay(item, day).startMin / 60);
      }
    }
    return Number.isFinite(min) ? Math.floor(min) : DEFAULT_SCROLL_HOUR;
  }, [byDay, days]);

  const daysKey = days.join(',');
  useEffect(() => {
    const hour = Math.min(firstTimedHour, DEFAULT_SCROLL_HOUR);
    scrollRef.current?.scrollTo({ y: Math.max(0, hour * HOUR_HEIGHT - space.lg), animated: false });
  }, [daysKey, firstTimedHour]);

  const hasAllDay = days.some((d) => (byDay.get(d) ?? []).some(isAllDayRow));

  function onSlotPress(day: Day, event: GestureResponderEvent) {
    const minutes = Math.floor(event.nativeEvent.locationY / HOUR_HEIGHT / 0.5) * 30;
    openNewEvent({ start: atLocalTime(day, Math.floor(minutes / 60), minutes % 60), areaId });
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={{ width: GUTTER }} />
        {days.map((day) => {
          const isToday = day === todayDay;
          return (
            <View key={day} style={styles.dayHeader} accessibilityRole="header">
              <AppText variant="caption" muted>
                {WEEKDAYS[isoWeekday(day) - 1]}
              </AppText>
              <View style={[styles.dayNumber, isToday && styles.dayNumberToday]}>
                <AppText variant="bodyStrong" style={isToday ? styles.todayText : undefined}>
                  {Number(day.slice(8, 10))}
                </AppText>
              </View>
            </View>
          );
        })}
      </View>

      {hasAllDay && (
        <View style={styles.allDayRow}>
          <View style={[styles.gutterLabel, { width: GUTTER }]}>
            <AppText variant="caption" muted>
              ganzt.
            </AppText>
          </View>
          {days.map((day) => (
            <View key={day} style={styles.allDayCell}>
              {(byDay.get(day) ?? []).filter(isAllDayRow).map((item) => (
                <EventChip key={item.key} item={item} compact day={day} />
              ))}
            </View>
          ))}
        </View>
      )}

      <ScrollView ref={scrollRef} style={styles.scroll}>
        <View style={[styles.grid, { height: 24 * HOUR_HEIGHT }]}>
          <View style={{ width: GUTTER }}>
            {Array.from({ length: 24 }, (_, h) => (
              <View key={h} style={[styles.hourLabel, { top: h * HOUR_HEIGHT - 8 }]}>
                {h > 0 && (
                  <AppText variant="label" muted>
                    {pad(h)}:00
                  </AppText>
                )}
              </View>
            ))}
            {days.includes(todayDay) && (
              <View
                pointerEvents="none"
                style={[styles.hourLabel, styles.nowLabel, { top: (nowMinutes / 60) * HOUR_HEIGHT - 8 }]}
              >
                <AppText variant="label" style={styles.nowText}>
                  {pad(Math.floor(nowMinutes / 60))}:{pad(nowMinutes % 60)}
                </AppText>
              </View>
            )}
          </View>
          {days.map((day) => {
            const timed = (byDay.get(day) ?? []).filter((i) => !isAllDayRow(i));
            const placed = layoutDay(timed.map((i) => ({ id: i.key, ...minutesInDay(i, day) })));
            const byKey = new Map(timed.map((i) => [i.key, i]));
            return (
              <View key={day} style={styles.column}>
                <Pressable
                  accessibilityLabel={`Neuer Termin am ${day}`}
                  style={StyleSheet.absoluteFill}
                  onPress={(e) => onSlotPress(day, e)}
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <View key={h} style={[styles.hourLine, { top: h * HOUR_HEIGHT }]} />
                  ))}
                </Pressable>
                {placed.map((p) => {
                  const item = byKey.get(p.id);
                  if (item === undefined) return null;
                  const top = (p.startMin / 60) * HOUR_HEIGHT;
                  const height = Math.max(((p.endMin - p.startMin) / 60) * HOUR_HEIGHT, MIN_EVENT_HEIGHT);
                  return (
                    <EventChip
                      key={p.id}
                      item={item}
                      day={day}
                      compact={height < 40}
                      style={{
                        position: 'absolute',
                        top,
                        height: height - 1,
                        left: `${(p.column / p.columns) * 100}%`,
                        width: `${100 / p.columns}%`,
                      }}
                    />
                  );
                })}
                {day === todayDay && (
                  <View
                    pointerEvents="none"
                    style={[styles.nowLine, { top: (wallMinutesInDay(now, day) / 60) * HOUR_HEIGHT }]}
                  >
                    <View style={styles.nowDot} />
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    paddingBottom: space.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  dayHeader: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  dayNumber: {
    minWidth: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumberToday: {
    backgroundColor: colors.accent,
  },
  todayText: {
    color: colors.onAccent,
  },
  allDayRow: {
    flexDirection: 'row',
    paddingVertical: space.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  gutterLabel: {
    justifyContent: 'center',
  },
  allDayCell: {
    flex: 1,
    gap: 2,
    paddingHorizontal: 1,
  },
  scroll: {
    flex: 1,
  },
  grid: {
    flexDirection: 'row',
  },
  hourLabel: {
    position: 'absolute',
    left: 0,
    right: space.xs,
    alignItems: 'flex-end',
  },
  column: {
    flex: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.line,
  },
  hourLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
  },
  nowLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: colors.accent,
  },
  nowLabel: {
    backgroundColor: colors.background,
  },
  nowText: {
    color: colors.accent,
  },
  nowDot: {
    position: 'absolute',
    left: -4,
    top: -3,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
});
