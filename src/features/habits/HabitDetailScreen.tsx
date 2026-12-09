/**
 * Habit details (PROMPT.md §7.6): current streak, best streak, weekly progress and a 26-week heatmap.
 * Tapping a past day in the heatmap cycles it: offen → erledigt → ausgesetzt → offen (catch up on a day
 * you forgot to tick). Pause/resume and delete (to the trash, with undo).
 */
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { useRepos } from '@/data/context';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, radius, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { FormScreen } from '@/shared/ui/FormScreen';
import { IconButton } from '@/shared/ui/IconButton';
import { Pencil } from '@/shared/ui/icons';
import { formatLongDate } from '@/shared/utils/date';
import { useNow } from '@/shared/utils/useNow';
import { startOfDay, today, type Day } from '@/shared/utils/wallTime';

import { CheckButton, useHabitOverview, useToggleHabit } from './HabitsScreen';
import { HabitIcon } from './HabitIcon';
import { CELL_LABELS, MODE_LABELS, scheduleText, streakAmount, WEEKDAY_SHORT } from './labels';
import { habitRules, logsByHabit, type Habit } from './repository';
import {
  computeStreak,
  heatmap,
  HEATMAP_WEEKS,
  isDueDay,
  weeklyProgress,
  type HabitLogStatus,
  type HeatCell,
  type LogMap,
} from './streaks';

const CELL_GAP = 3;
const LABEL_WIDTH = 22;

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="title">{value}</AppText>
      <AppText variant="label" muted>
        {label}
      </AppText>
    </View>
  );
}

function cellColor(cell: HeatCell, color: string): string {
  switch (cell.state) {
    case 'done':
      return color;
    case 'skipped':
    case 'freeze':
      return `${color}55`;
    case 'missed':
      return colors.surface2;
    case 'open':
      return colors.surface2;
    case 'rest':
      return colors.background;
    case 'before':
    case 'future':
      return 'transparent';
  }
}

function Heatmap({
  habit,
  logs,
  todayDay,
  onCycle,
}: {
  habit: Habit;
  logs: LogMap;
  todayDay: Day;
  onCycle: (day: Day, current: HabitLogStatus | undefined) => void;
}) {
  const [width, setWidth] = useState(0);
  const grid = useMemo(() => heatmap(habitRules(habit), logs, todayDay), [habit, logs, todayDay]);
  const cell = width > 0 ? Math.floor((width - LABEL_WIDTH - CELL_GAP * HEATMAP_WEEKS) / HEATMAP_WEEKS) : 0;

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {cell > 0 && (
        <View style={styles.heatmap}>
          <View style={[styles.weekdayLabels, { width: LABEL_WIDTH }]}>
            {WEEKDAY_SHORT.map((d, i) => (
              <AppText key={d} variant="label" muted style={{ height: cell, lineHeight: cell, fontSize: 9 }}>
                {i % 2 === 0 ? d : ''}
              </AppText>
            ))}
          </View>
          {grid.map((week) => (
            <View key={week[0]?.day} style={styles.heatColumn}>
              {week.map((c) => {
                const editable = c.state !== 'before' && c.state !== 'future';
                const status = logs.get(c.day);
                return (
                  <Pressable
                    key={c.day}
                    disabled={!editable}
                    accessibilityRole="button"
                    accessibilityLabel={`${formatLongDate(startOfDay(c.day))}: ${CELL_LABELS[c.state]}`}
                    accessibilityHint={editable ? 'Ändert den Status dieses Tages' : undefined}
                    onPress={() => onCycle(c.day, status)}
                    hitSlop={1}
                    style={[
                      {
                        width: cell,
                        height: cell,
                        borderRadius: Math.max(2, cell / 4),
                        backgroundColor: cellColor(c, habit.color),
                      },
                      c.state === 'rest' && styles.cellRest,
                      c.day === todayDay && styles.cellToday,
                    ]}
                  />
                );
              })}
            </View>
          ))}
        </View>
      )}
      <View style={styles.legend}>
        <Legend color={habit.color} label="erledigt" />
        <Legend color={`${habit.color}55`} label="ausgesetzt/Joker" />
        <Legend color={colors.surface2} label="offen" />
      </View>
    </View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <AppText variant="label" muted>
        {label}
      </AppText>
    </View>
  );
}

export function HabitDetailScreen({ habitId }: { habitId: string }) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const toggle = useToggleHabit();
  const overview = useHabitOverview();
  const todayDay = today(useNow());
  const habit = overview.data?.habits.find((h) => h.id === habitId);
  const logs = useMemo(
    () => logsByHabit(overview.data?.logs ?? []).get(habitId) ?? new Map<Day, HabitLogStatus>(),
    [overview.data, habitId],
  );

  if (overview.data === undefined || habit === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'Habit' }} />
        {overview.data === undefined && overview.error === null ? (
          <ActivityIndicator color={colors.accent} />
        ) : (
          <AppText>Dieses Habit gibt es nicht mehr.</AppText>
        )}
      </FormScreen>
    );
  }

  const rules = habitRules(habit);
  const streak = computeStreak(rules, logs, todayDay);
  const week = weeklyProgress(rules, logs, todayDay);
  const status = logs.get(todayDay);

  async function cycle(day: Day, current: HabitLogStatus | undefined) {
    if (habit === undefined) return;
    const next: HabitLogStatus | null =
      current === undefined ? 'done' : current === 'done' ? 'skipped' : null;
    await toggle(habit, day, current, next);
  }

  async function setActive(active: boolean) {
    if (habit === undefined) return;
    pushUndo(active ? 'Habit fortgesetzt' : 'Habit pausiert', await repos.habits.setActive(habit.id, active));
  }

  async function remove() {
    if (habit === undefined) return;
    pushUndo('Habit gelöscht', await repos.habits.remove(habit.id));
    router.back();
  }

  return (
    <FormScreen>
      <Stack.Screen
        options={{
          title: habit.title,
          headerRight: () => (
            <IconButton
              icon={Pencil}
              accessibilityLabel="Habit bearbeiten"
              onPress={() => router.push({ pathname: '/habit-edit', params: { id: habit.id } })}
            />
          ),
        }}
      />
      <View style={styles.head}>
        <View style={[styles.icon, { backgroundColor: `${habit.color}26` }]}>
          <HabitIcon name={habit.icon} color={habit.color} size={26} />
        </View>
        <View style={styles.headText}>
          <AppText variant="title">{habit.title}</AppText>
          <AppText variant="label" muted>
            {`${scheduleText(habit)} · ${MODE_LABELS[habit.streak_mode]}`}
            {habit.reminder_time !== null ? ` · ${habit.reminder_time}` : ''}
            {habit.active ? '' : ' · pausiert'}
          </AppText>
        </View>
        {habit.active && (
          <CheckButton
            habit={habit}
            status={status}
            due={isDueDay(rules, todayDay)}
            onToggle={() => void toggle(habit, todayDay, status, status === undefined ? 'done' : null)}
            onSkip={() => void toggle(habit, todayDay, status, 'skipped')}
          />
        )}
      </View>

      <View style={styles.stats}>
        <Stat value={streakAmount(streak.current, streak.unit)} label="SERIE" />
        <Stat value={streakAmount(streak.best, streak.unit)} label="REKORD" />
        <Stat value={`${week.done}/${week.target}`} label="DIESE WOCHE" />
      </View>

      <Card title="Letzte 26 Wochen">
        <Heatmap habit={habit} logs={logs} todayDay={todayDay} onCycle={(d, c) => void cycle(d, c)} />
        <AppText variant="small" muted>
          Tippe auf einen Tag, um ihn nachzutragen: erledigt → ausgesetzt → offen.
        </AppText>
      </Card>

      <Button
        label={habit.active ? 'Pausieren' : 'Fortsetzen'}
        variant="secondary"
        onPress={() => void setActive(!habit.active)}
      />
      <Button label="Löschen" variant="secondary" onPress={() => void remove()} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 52, height: 52, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  headText: { flex: 1, gap: 2 },
  stats: { flexDirection: 'row', gap: space.sm },
  stat: {
    flex: 1,
    gap: 2,
    padding: space.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  heatmap: { flexDirection: 'row', gap: CELL_GAP },
  weekdayLabels: { gap: CELL_GAP },
  heatColumn: { gap: CELL_GAP },
  cellRest: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  cellToday: { borderWidth: 1.5, borderColor: colors.accent },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  legendDot: { width: 10, height: 10, borderRadius: 3 },
});
