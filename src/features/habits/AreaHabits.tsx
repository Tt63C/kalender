/** Area tab "Habits" (PROMPT.md §7.1): habits linked to this area, ticked off like on the Habits page. */
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors, space } from '@/shared/theme';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { CircleCheck } from '@/shared/ui/icons';
import { useNow } from '@/shared/utils/useNow';
import { today } from '@/shared/utils/wallTime';

import { HabitRow, useHabitOverview, useToggleHabit } from './HabitsScreen';
import { logsByHabit } from './repository';

export function AreaHabits({ areaId }: { areaId: string }) {
  const todayDay = today(useNow());
  const overview = useHabitOverview();
  const toggle = useToggleHabit();
  const byHabit = useMemo(() => logsByHabit(overview.data?.logs ?? []), [overview.data]);
  if (overview.data === undefined) return <ActivityIndicator color={colors.accent} />;
  const habits = overview.data.habits.filter((h) => h.area_id === areaId);
  if (habits.length === 0) {
    return (
      <EmptyState
        icon={CircleCheck}
        title="Keine Habits in diesem Bereich"
        message="Ordne ein Habit beim Anlegen oder Bearbeiten diesem Bereich zu."
        action={<Button label="Habit anlegen" onPress={() => router.push('/habit-edit')} />}
      />
    );
  }
  return (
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
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: space.sm } });
