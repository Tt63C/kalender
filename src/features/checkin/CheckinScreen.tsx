/**
 * Evening check-in (PROMPT.md §7.5): tick off the day's habits, rate the day 1–5, a few words.
 * "Fertig" saves the check-in (one per day, editable later) and marks the evening as done.
 * The text never leaves the user's own data (no AI, see §2).
 */
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { HabitIcon } from '@/features/habits/HabitIcon';
import { CheckButton, useHabitOverview, useToggleHabit } from '@/features/habits/HabitsScreen';
import { habitRules, logsByHabit } from '@/features/habits/repository';
import { isDueDay } from '@/features/habits/streaks';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { TomorrowPacking } from '@/features/templates/TomorrowPacking';
import { FormScreen } from '@/shared/ui/FormScreen';
import { TextField } from '@/shared/ui/TextField';
import { formatLongDate } from '@/shared/utils/date';
import { startOfDay, type Day } from '@/shared/utils/wallTime';

import { CHECKIN_TEXT_MAX, type Checkin } from './repository';

export const RATING_LABELS = ['Schwer', 'Mäßig', 'Okay', 'Gut', 'Super'] as const;

export function CheckinScreen({ day }: { day: Day }) {
  const repos = useRepos();
  const existing = useData(['checkins'], ['checkin', day], () => repos.checkins.get(day));
  return (
    <FormScreen>
      <Stack.Screen options={{ title: 'Abend-Check-in' }} />
      {existing.data === undefined ? (
        existing.error !== null ? (
          <AppText>Der Check-in konnte nicht geladen werden.</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )
      ) : (
        <CheckinForm key={existing.data?.id ?? 'new'} day={day} existing={existing.data} />
      )}
    </FormScreen>
  );
}

function CheckinForm({ day, existing }: { day: Day; existing: Checkin | null }) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const overview = useHabitOverview();
  const toggle = useToggleHabit();
  const [rating, setRating] = useState<number | null>(existing?.rating ?? null);
  const [text, setText] = useState(existing?.text ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const logs = useMemo(() => logsByHabit(overview.data?.logs ?? []), [overview.data]);
  const habits = (overview.data?.habits ?? []).filter((h) => {
    if (!h.active) return false;
    const rules = habitRules(h);
    return day >= rules.startDay && (isDueDay(rules, day) || logs.get(h.id)?.has(day) === true);
  });

  async function finish() {
    setSaving(true);
    setError(null);
    try {
      pushUndo('Check-in gespeichert', await repos.checkins.save(day, { rating, text }));
      router.back();
    } catch {
      setError('Speichern hat nicht geklappt. Bitte versuche es noch einmal.');
      setSaving(false);
    }
  }

  return (
    <>
      <AppText variant="label" style={styles.eyebrow}>
        {formatLongDate(startOfDay(day)).toUpperCase()}
      </AppText>

      {habits.length > 0 && (
        <Card title="Habits heute">
          {habits.map((habit) => {
            const status = logs.get(habit.id)?.get(day);
            return (
              <View key={habit.id} style={styles.habitRow}>
                <HabitIcon name={habit.icon} color={habit.color} size={20} />
                <AppText style={styles.habitTitle} numberOfLines={1}>
                  {habit.title}
                </AppText>
                <CheckButton
                  habit={habit}
                  status={status}
                  due
                  onToggle={() => void toggle(habit, day, status, status === undefined ? 'done' : null)}
                  onSkip={() => void toggle(habit, day, status, 'skipped')}
                />
              </View>
            );
          })}
        </Card>
      )}

      <TomorrowPacking day={day} />

      <Card title="Wie war dein Tag?">
        <View style={styles.ratings} accessibilityRole="radiogroup" accessibilityLabel="Bewertung">
          {RATING_LABELS.map((label, i) => {
            const value = i + 1;
            const selected = rating === value;
            return (
              <Pressable
                key={label}
                accessibilityRole="radio"
                accessibilityLabel={`${value} von 5, ${label}`}
                accessibilityState={{ checked: selected }}
                onPress={() => setRating(selected ? null : value)}
                style={({ pressed }) => [
                  styles.rating,
                  selected && styles.ratingSelected,
                  pressed && styles.pressed,
                ]}
              >
                <AppText variant="title" style={selected ? styles.ratingTextSelected : undefined}>
                  {value}
                </AppText>
                <AppText variant="label" style={selected ? styles.ratingTextSelected : styles.ratingLabel}>
                  {label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <TextField
          label="Notiz zum Tag (optional)"
          value={text}
          onChangeText={setText}
          multiline
          maxLength={CHECKIN_TEXT_MAX}
          placeholder="Was war gut, was nimmst du mit?"
          style={styles.text}
          error={error}
        />
      </Card>

      <Button label="Fertig" loading={saving} onPress={() => void finish()} />
    </>
  );
}

const styles = StyleSheet.create({
  eyebrow: { color: colors.accent },
  habitRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  habitTitle: { flex: 1 },
  ratings: { flexDirection: 'row', gap: space.sm },
  rating: {
    flex: 1,
    minHeight: touchTarget + 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: radius.lg,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.line,
  },
  ratingSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  ratingTextSelected: { color: colors.onAccent },
  ratingLabel: { color: colors.textMuted, fontSize: 9 },
  pressed: { opacity: 0.6 },
  text: { minHeight: 96, textAlignVertical: 'top' },
});
