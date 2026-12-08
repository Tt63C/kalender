/** Settings: default means of travel, manual travel times (§13.12) and default reminders (§7.3). */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import type { TravelMode } from '@/features/calendar/eventForm';
import { TRAVEL_MODE_LABELS } from '@/features/calendar/ui/EventFormScreen';
import { REMINDER_PRESETS, reminderLabel } from '@/features/reminders/repository';
import { TRAVEL_MODES } from '@/shared/models/enums';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { Chip, ChipRow } from '@/shared/ui/Chip';
import { TextField } from '@/shared/ui/TextField';

import type { SettingValue } from './repository';

type Loaded = {
  mode: TravelMode;
  minutes: SettingValue<'travel_minutes_by_mode'>;
  reminders: number[];
};

function MinutesField({
  mode,
  value,
  onSave,
}: {
  mode: TravelMode;
  value: number;
  onSave: (minutes: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const parsed = Number(text);
  const valid = /^\d{1,4}$/.test(text) && parsed <= 24 * 60;
  return (
    <View style={styles.field}>
      <TextField
        label={`${TRAVEL_MODE_LABELS[mode]} (Min.)`}
        value={text}
        keyboardType="number-pad"
        onChangeText={setText}
        onBlur={() => (valid ? onSave(parsed) : setText(String(value)))}
        error={valid ? null : '0 bis 1440'}
      />
    </View>
  );
}

export function TravelSettingsCard() {
  const repos = useRepos();
  const [error, setError] = useState<string | null>(null);
  const loaded = useData(['settings'], ['settings', 'travel'], async (): Promise<Loaded> => {
    const [mode, minutes, reminders] = await Promise.all([
      repos.settings.get('default_travel_mode'),
      repos.settings.get('travel_minutes_by_mode'),
      repos.settings.get('default_reminders'),
    ]);
    return { mode, minutes, reminders };
  });

  const save = (action: () => Promise<unknown>) => {
    setError(null);
    action().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  };

  const data = loaded.data;
  if (data === undefined) return null;
  return (
    <>
      <Card title="Anreise">
        <AppText variant="small" muted>
          Standard für neue Termine, im Termin änderbar.
        </AppText>
        <ChipRow>
          {TRAVEL_MODES.map((m) => (
            <Chip
              key={m}
              label={TRAVEL_MODE_LABELS[m]}
              selected={data.mode === m}
              onPress={() => save(() => repos.settings.set('default_travel_mode', m))}
            />
          ))}
        </ChipRow>
        <AppText variant="small" muted>
          Fahrzeit, wenn am Termin keine eingetragen ist:
        </AppText>
        <View style={styles.grid}>
          {TRAVEL_MODES.map((m) => (
            <MinutesField
              key={`${m}:${data.minutes[m]}`}
              mode={m}
              value={data.minutes[m]}
              onSave={(minutes) =>
                save(() => repos.settings.set('travel_minutes_by_mode', { ...data.minutes, [m]: minutes }))
              }
            />
          ))}
        </View>
      </Card>
      <Card title="Standard-Erinnerungen">
        <AppText variant="small" muted>
          Vorausgewählt bei neuen Terminen.
        </AppText>
        <ChipRow>
          {REMINDER_PRESETS.map((minutes) => {
            const selected = data.reminders.includes(minutes);
            return (
              <Chip
                key={minutes}
                label={reminderLabel(minutes)}
                selected={selected}
                onPress={() =>
                  save(() =>
                    repos.settings.set(
                      'default_reminders',
                      selected
                        ? data.reminders.filter((r) => r !== minutes)
                        : [...data.reminders, minutes].sort((a, b) => a - b),
                    ),
                  )
                }
              />
            );
          })}
        </ChipRow>
      </Card>
      {error !== null && (
        <AppText style={{ color: colors.danger }}>Speichern fehlgeschlagen: {error}</AppText>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
  },
  field: {
    flexBasis: 140,
    flexGrow: 1,
  },
});
