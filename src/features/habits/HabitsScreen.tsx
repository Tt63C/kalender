/**
 * Habits overview (PROMPT.md §7.6): today's habits to tick off, with streak and weekly progress.
 * Tap the circle → done (haptic, undo); again → cleared. Long press → "heute aussetzen" (pause, keeps
 * the streak). Tap the row → details with heatmap.
 */
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { MainScreen } from '@/features/navigation/MainScreen';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { IconButton } from '@/shared/ui/IconButton';
import { Check, CircleCheck, Minus, Plus } from '@/shared/ui/icons';
import { useNow } from '@/shared/utils/useNow';
import { today, type Day } from '@/shared/utils/wallTime';

import { HabitIcon } from './HabitIcon';
import { scheduleText, streakText } from './labels';
import { habitRules, logsByHabit, type Habit } from './repository';
import { computeStreak, isDueDay, weeklyProgress, type HabitLogStatus, type LogMap } from './streaks';

export function useHabitOverview() {
  const repos = useRepos();
  return useData(['habits', 'habit_logs'], ['habit-overview'], () => repos.habits.loadOverview());
}

export function useToggleHabit() {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  return async (habit: Habit, day: Day, current: HabitLogStatus | undefined, next: HabitLogStatus | null) => {
    const status = current === next ? null : next;
    const changes = await repos.habits.setLog(habit.id, day, status);
    if (status === 'done' && Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
    const label =
      status === 'done'
        ? `${habit.title} erledigt`
        : status === 'skipped'
          ? `${habit.title} heute ausgesetzt`
          : `${habit.title} zurückgesetzt`;
    pushUndo(label, changes);
  };
}

export function CheckButton({
  habit,
  status,
  due,
  onToggle,
  onSkip,
}: {
  habit: Habit;
  status: HabitLogStatus | undefined;
  due: boolean;
  onToggle: () => void;
  onSkip: () => void;
}) {
  const done = status === 'done';
  const skipped = status === 'skipped';
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={habit.title}
      accessibilityState={{ checked: done }}
      accessibilityHint={skipped ? 'Heute ausgesetzt' : due ? undefined : 'Heute nicht fällig'}
      accessibilityActions={[{ name: 'skip', label: 'Heute aussetzen' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'skip') onSkip();
      }}
      onPress={onToggle}
      onLongPress={onSkip}
      hitSlop={6}
      style={({ pressed }) => [
        styles.check,
        { borderColor: done ? habit.color : due ? colors.textMuted : colors.line },
        done && { backgroundColor: habit.color },
        skipped && styles.checkSkipped,
        pressed && styles.pressed,
      ]}
    >
      {done && <Check color={colors.onAccent} size={22} strokeWidth={3} />}
      {skipped && <Minus color={colors.textMuted} size={20} />}
    </Pressable>
  );
}

export function HabitRow({
  habit,
  logs,
  todayDay,
  onToggle,
}: {
  habit: Habit;
  logs: LogMap;
  todayDay: Day;
  onToggle: (next: HabitLogStatus | null) => void;
}) {
  const rules = habitRules(habit);
  const streak = computeStreak(rules, logs, todayDay);
  const week = weeklyProgress(rules, logs, todayDay);
  const status = logs.get(todayDay);
  const due = habit.active && isDueDay(rules, todayDay);

  return (
    <View style={[styles.row, !habit.active && styles.paused]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${habit.title}, ${scheduleText(habit)}, Serie ${streakText(streak)}, diese Woche ${week.done} von ${week.target}`}
        onPress={() => router.push({ pathname: '/habit/[id]', params: { id: habit.id } })}
        style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
      >
        <View style={[styles.icon, { backgroundColor: `${habit.color}26` }]}>
          <HabitIcon name={habit.icon} color={habit.color} size={20} />
        </View>
        <View style={styles.text}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {habit.title}
          </AppText>
          <AppText variant="label" muted numberOfLines={1}>
            {habit.active ? `${streakText(streak)} · ${week.done}/${week.target} diese Woche` : 'Pausiert'}
          </AppText>
          {habit.active && <WeekBar done={week.done} target={week.target} color={habit.color} />}
        </View>
      </Pressable>
      {habit.active && (
        <CheckButton
          habit={habit}
          status={status}
          due={due}
          onToggle={() => onToggle(status === undefined ? 'done' : null)}
          onSkip={() => onToggle('skipped')}
        />
      )}
    </View>
  );
}

function WeekBar({ done, target, color }: { done: number; target: number; color: string }) {
  return (
    <View style={styles.weekBar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: target }, (_, i) => (
        <View key={i} style={[styles.weekSegment, i < done && { backgroundColor: color }]} />
      ))}
    </View>
  );
}

export function HabitsScreen() {
  const now = useNow();
  const todayDay = today(now);
  const overview = useHabitOverview();
  const toggle = useToggleHabit();
  const byHabit = useMemo(() => logsByHabit(overview.data?.logs ?? []), [overview.data]);
  const habits = overview.data?.habits ?? [];
  const active = habits.filter((h) => h.active);
  const doneToday = active.filter((h) => byHabit.get(h.id)?.get(todayDay) === 'done').length;

  const addButton = (
    <IconButton icon={Plus} accessibilityLabel="Neues Habit" onPress={() => router.push('/habit-edit')} />
  );

  return (
    <MainScreen
      title="Habits"
      eyebrow={active.length > 0 ? `HEUTE ${doneToday}/${active.length}` : undefined}
      headerActions={addButton}
    >
      {overview.data === undefined ? (
        overview.error !== null ? (
          <AppText muted>Habits konnten nicht geladen werden.</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )
      ) : habits.length === 0 ? (
        <EmptyState
          icon={CircleCheck}
          title="Noch keine Habits"
          message="Lege eine Gewohnheit an und hake sie jeden Tag ab. Serien, Wochenziel und Heatmap zeigen deinen Fortschritt."
          action={<Button label="Habit anlegen" onPress={() => router.push('/habit-edit')} />}
        />
      ) : (
        <View style={styles.list}>
          {habits.map((habit) => (
            <HabitRow
              key={habit.id}
              habit={habit}
              logs={byHabit.get(habit.id) ?? new Map()}
              todayDay={todayDay}
              onToggle={(next) => void toggle(habit, todayDay, byHabit.get(habit.id)?.get(todayDay), next)}
            />
          ))}
          <AppText variant="small" muted style={styles.hint}>
            Tippen hakt ab, lange drücken setzt heute aus, ohne die Serie zu brechen.
          </AppText>
        </View>
      )}
    </MainScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  paused: { opacity: 0.55 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: touchTarget },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 4 },
  weekBar: { flexDirection: 'row', gap: 3, marginTop: 2 },
  weekSegment: { flex: 1, maxWidth: 28, height: 3, borderRadius: 2, backgroundColor: colors.line },
  check: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSkipped: { borderStyle: 'dashed', borderColor: colors.textMuted },
  pressed: { opacity: 0.6 },
  hint: { marginTop: space.sm, textAlign: 'center' },
});
