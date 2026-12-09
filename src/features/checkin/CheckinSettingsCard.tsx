/** Settings: evening check-in window (PROMPT.md §7.5, §7.16). */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { Stepper } from '@/shared/ui/Stepper';
import { TimeField } from '@/shared/ui/TimeField';
import { TimeWheel } from '@/shared/ui/TimeWheel';
import { ToggleRow } from '@/shared/ui/ToggleRow';
import { today } from '@/shared/utils/wallTime';

import type { CheckinSettings } from './time';

type Wheel = 'none' | 'window_start' | 'latest';

export function CheckinSettingsCard() {
  const repos = useRepos();
  const loaded = useData(['settings'], ['settings', 'checkin'], () => repos.settings.get('checkin'));
  const [wheel, setWheel] = useState<Wheel>('none');
  const [error, setError] = useState<string | null>(null);
  const settings = loaded.data;
  if (settings === undefined) return null;

  const save = (patch: Partial<CheckinSettings>) => {
    setError(null);
    repos.settings
      .set('checkin', { ...settings, ...patch })
      .catch(() => setError('Speichern hat nicht geklappt.'));
  };

  const timeRow = (key: 'window_start' | 'latest', label: string) => (
    <View key={key}>
      <View style={styles.row}>
        <AppText>{label}</AppText>
        <TimeField
          value={settings[key]}
          label={label}
          onChange={(t) => save({ [key]: t })}
          wheelOpen={wheel === key}
          onWheelOpenChange={(o) => setWheel(o ? key : 'none')}
        />
      </View>
      {wheel === key && (
        <TimeWheel day={today()} value={settings[key]} label={label} onChange={(t) => save({ [key]: t })} />
      )}
    </View>
  );

  return (
    <Card title="Abend-Check-in">
      <ToggleRow
        label="Erinnerung am Abend"
        description="Kommt nach deinem letzten Termin, frühestens zum Fensterbeginn, spätestens zur letzten Uhrzeit."
        value={settings.enabled}
        onChange={(enabled) => save({ enabled })}
      />
      {settings.enabled && (
        <>
          {timeRow('window_start', 'Frühestens')}
          {timeRow('latest', 'Spätestens')}
          <Stepper
            label="Nach letztem Termin"
            value={settings.buffer_minutes}
            min={0}
            max={180}
            step={15}
            format={(n) => `${n} Min.`}
            onChange={(buffer_minutes) => save({ buffer_minutes })}
          />
        </>
      )}
      {error !== null && (
        <AppText variant="small" style={styles.error}>
          {error}
        </AppText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  error: { color: colors.danger },
});
