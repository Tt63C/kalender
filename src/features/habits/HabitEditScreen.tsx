/**
 * Create or edit a habit (PROMPT.md §7.6): title, icon, color, area (optional), schedule, streak mode
 * and an optional reminder time (wheel on iOS, forgiving text entry everywhere).
 */
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { useUndoStore } from '@/features/undo/undoStore';
import { HABIT_SCHEDULE_TYPES, STREAK_MODES } from '@/shared/models/enums';
import { areaColors, colors, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Chip } from '@/shared/ui/Chip';
import { FormScreen } from '@/shared/ui/FormScreen';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { Stepper } from '@/shared/ui/Stepper';
import { TextField } from '@/shared/ui/TextField';
import { TimeField } from '@/shared/ui/TimeField';
import { TimeWheel } from '@/shared/ui/TimeWheel';
import { ToggleRow } from '@/shared/ui/ToggleRow';
import { today } from '@/shared/utils/wallTime';

import { HABIT_ICONS, type HabitIconKey } from './icons';
import { MODE_HINTS, MODE_LABELS, SCHEDULE_LABELS, WEEKDAY_SHORT } from './labels';
import type { HabitInput } from './repository';

const DEFAULT_REMINDER = '08:00';

const EMPTY: HabitInput = {
  title: '',
  icon: 'dumbbell',
  color: areaColors[0].hex,
  area_id: null,
  schedule_type: 'daily',
  weekdays: [1, 2, 3, 4, 5],
  target_per_week: null,
  streak_mode: 'strict',
  freezes_per_week: 1,
  reminder_time: null,
};

export function HabitEditScreen({ habitId }: { habitId: string | undefined }) {
  const repos = useRepos();
  const existing = useData(['habits'], ['habit', habitId], () =>
    habitId === undefined ? Promise.resolve(null) : repos.habits.get(habitId),
  );
  const title = habitId === undefined ? 'Neues Habit' : 'Habit bearbeiten';
  if (habitId !== undefined && existing.data === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        {existing.error !== null ? (
          <AppText>Das Habit konnte nicht geladen werden.</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </FormScreen>
    );
  }
  const habit = existing.data ?? null;
  if (habitId !== undefined && (habit === null || habit.deleted_at !== null)) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        <AppText>Dieses Habit gibt es nicht mehr.</AppText>
      </FormScreen>
    );
  }
  const initial: HabitInput =
    habit === null
      ? EMPTY
      : {
          title: habit.title,
          icon: habit.icon,
          color: habit.color,
          area_id: habit.area_id,
          schedule_type: habit.schedule_type,
          weekdays: habit.weekdays.length > 0 ? habit.weekdays : EMPTY.weekdays,
          target_per_week: habit.target_per_week,
          streak_mode: habit.streak_mode,
          freezes_per_week: habit.freezes_per_week,
          reminder_time: habit.reminder_time,
        };
  return <HabitForm key={habit?.id ?? 'new'} habitId={habitId} initial={initial} title={title} />;
}

function HabitForm({
  habitId,
  initial,
  title,
}: {
  habitId: string | undefined;
  initial: HabitInput;
  title: string;
}) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const areas = useData(['areas'], ['areas', 'active'], () => repos.areas.list());
  const [form, setForm] = useState<HabitInput>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(false);

  const set = <K extends keyof HabitInput>(key: K, value: HabitInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const dueDays = form.schedule_type === 'weekdays' ? form.weekdays.length : 7;
  const weeklyTarget = form.target_per_week ?? (form.schedule_type === 'times_per_week' ? 3 : dueDays);

  function toggleWeekday(day: number) {
    setForm((f) => {
      const next = f.weekdays.includes(day) ? f.weekdays.filter((d) => d !== day) : [...f.weekdays, day];
      return { ...f, weekdays: next, target_per_week: null };
    });
  }

  async function save() {
    if (form.title.trim() === '') {
      setError('Bitte gib einen Namen ein.');
      return;
    }
    if (form.schedule_type === 'weekdays' && form.weekdays.length === 0) {
      setError('Bitte wähle mindestens einen Wochentag.');
      return;
    }
    setSaving(true);
    const input: HabitInput = {
      ...form,
      target_per_week:
        form.schedule_type === 'times_per_week' || form.streak_mode === 'weekly_target'
          ? Math.min(weeklyTarget, form.schedule_type === 'times_per_week' ? 7 : Math.max(dueDays, 1))
          : null,
    };
    try {
      if (habitId === undefined) {
        const { id } = await repos.habits.create(input);
        router.replace({ pathname: '/habit/[id]', params: { id } });
      } else {
        pushUndo('Habit geändert', await repos.habits.update(habitId, input));
        router.back();
      }
    } catch {
      setError('Speichern hat nicht geklappt. Bitte versuche es noch einmal.');
      setSaving(false);
    }
  }

  return (
    <FormScreen>
      <Stack.Screen options={{ title }} />
      <TextField
        label="Name"
        value={form.title}
        onChangeText={(v) => {
          set('title', v);
          setError(null);
        }}
        error={error}
        maxLength={100}
        autoFocus={habitId === undefined}
        placeholder="z. B. Laufen oder 10 Seiten lesen"
      />

      <Card title="Rhythmus">
        <SegmentedControl
          accessibilityLabel="Rhythmus"
          options={HABIT_SCHEDULE_TYPES.map((s) => ({ value: s, label: SCHEDULE_LABELS[s] }))}
          value={form.schedule_type}
          onChange={(v) => setForm((f) => ({ ...f, schedule_type: v, target_per_week: null }))}
        />
        {form.schedule_type === 'weekdays' && (
          <View style={styles.chips} accessibilityLabel="Wochentage">
            {WEEKDAY_SHORT.map((label, i) => (
              <Chip
                key={label}
                label={label}
                selected={form.weekdays.includes(i + 1)}
                color={form.color}
                onPress={() => {
                  toggleWeekday(i + 1);
                  setError(null);
                }}
              />
            ))}
          </View>
        )}
        {form.schedule_type === 'times_per_week' && (
          <Stepper
            label="Ziel"
            value={weeklyTarget}
            min={1}
            max={7}
            format={(n) => `${n}× / Woche`}
            onChange={(n) => set('target_per_week', n)}
          />
        )}
      </Card>

      <Card title="Serie">
        <SegmentedControl
          accessibilityLabel="Serien-Modus"
          options={STREAK_MODES.map((m) => ({ value: m, label: MODE_LABELS[m] }))}
          value={form.streak_mode}
          onChange={(v) =>
            setForm((f) => ({
              ...f,
              streak_mode: v,
              target_per_week: f.schedule_type === 'times_per_week' ? f.target_per_week : null,
            }))
          }
        />
        <AppText variant="small" muted>
          {form.schedule_type === 'times_per_week' && form.streak_mode !== 'freeze'
            ? MODE_HINTS.weekly_target
            : MODE_HINTS[form.streak_mode]}
        </AppText>
        {form.streak_mode === 'freeze' && (
          <Stepper
            label="Joker pro Woche"
            value={form.freezes_per_week}
            min={1}
            max={3}
            onChange={(n) => set('freezes_per_week', n)}
          />
        )}
        {form.streak_mode === 'weekly_target' && form.schedule_type !== 'times_per_week' && (
          <Stepper
            label="Wochenziel"
            value={Math.min(weeklyTarget, Math.max(dueDays, 1))}
            min={1}
            max={Math.max(dueDays, 1)}
            format={(n) => `${n}× / Woche`}
            onChange={(n) => set('target_per_week', n)}
          />
        )}
      </Card>

      <Card title="Erinnerung">
        <ToggleRow
          label="Täglich erinnern"
          description="Nur an fälligen Tagen, solange das Habit noch nicht abgehakt ist."
          value={form.reminder_time !== null}
          onChange={(on) => {
            set('reminder_time', on ? DEFAULT_REMINDER : null);
            setWheelOpen(false);
          }}
        />
        {form.reminder_time !== null && (
          <>
            <View style={styles.timeRow}>
              <AppText>Uhrzeit</AppText>
              <TimeField
                value={form.reminder_time}
                label="Erinnerung Uhrzeit"
                onChange={(t) => set('reminder_time', t)}
                wheelOpen={wheelOpen}
                onWheelOpenChange={setWheelOpen}
              />
            </View>
            {wheelOpen && (
              <TimeWheel
                day={today()}
                value={form.reminder_time}
                label="Erinnerung Uhrzeit"
                onChange={(t) => set('reminder_time', t)}
              />
            )}
          </>
        )}
      </Card>

      <Card title="Symbol">
        <View style={styles.grid} accessibilityRole="radiogroup">
          {(Object.keys(HABIT_ICONS) as HabitIconKey[]).map((key) => {
            const { icon: Icon, label } = HABIT_ICONS[key];
            const selected = form.icon === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ checked: selected }}
                onPress={() => set('icon', key)}
                style={[styles.iconCell, selected && { borderColor: form.color }]}
              >
                <Icon color={selected ? form.color : colors.textMuted} size={22} />
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card title="Farbe">
        <View style={styles.grid} accessibilityRole="radiogroup">
          {areaColors.map((c) => (
            <Pressable
              key={c.key}
              accessibilityRole="radio"
              accessibilityLabel={c.label}
              accessibilityState={{ checked: form.color === c.hex }}
              onPress={() => set('color', c.hex)}
              style={[
                styles.swatch,
                { backgroundColor: c.hex },
                form.color === c.hex && styles.swatchSelected,
              ]}
            />
          ))}
        </View>
      </Card>

      {(areas.data ?? []).length > 0 && (
        <Card title="Bereich (optional)">
          <View style={styles.chips}>
            {(areas.data ?? []).map((area) => (
              <Chip
                key={area.id}
                label={area.name}
                color={area.color}
                selected={form.area_id === area.id}
                onPress={() => set('area_id', form.area_id === area.id ? null : area.id)}
              />
            ))}
          </View>
        </Card>
      )}

      <Button label="Speichern" loading={saving} onPress={() => void save()} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  swatch: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  swatchSelected: { borderColor: colors.text },
  iconCell: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: 2,
    borderColor: 'transparent',
  },
});
