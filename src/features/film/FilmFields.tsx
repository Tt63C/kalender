/** "Film" card of the event form (PROMPT.md §7.14): status, call, wrap, shoot day X/Y. */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { EventFormState } from '@/features/calendar/eventForm';
import { FILM_STATUSES } from '@/shared/models/enums';
import { space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { Chip, ChipRow } from '@/shared/ui/Chip';
import { TextField } from '@/shared/ui/TextField';
import { TimeField } from '@/shared/ui/TimeField';
import { TimeWheel } from '@/shared/ui/TimeWheel';
import type { Day } from '@/shared/utils/wallTime';

import { FILM_STATUS_LABELS } from './logic';

type FilmState = Pick<
  EventFormState,
  'filmStatus' | 'callTime' | 'wrapTime' | 'shootDayNo' | 'shootDayTotal'
>;

export function hasFilmData(state: FilmState): boolean {
  return (
    state.filmStatus !== null ||
    state.callTime !== '' ||
    state.wrapTime !== '' ||
    state.shootDayNo !== '' ||
    state.shootDayTotal !== ''
  );
}

export function FilmFields({
  value,
  startDay,
  endDay,
  onChange,
}: {
  value: FilmState;
  startDay: Day;
  endDay: Day;
  onChange: (patch: Partial<FilmState>) => void;
}) {
  const [wheel, setWheel] = useState<'none' | 'call' | 'wrap'>('none');
  return (
    <Card title="Film">
      <ChipRow>
        {FILM_STATUSES.map((status) => (
          <Chip
            key={status}
            label={FILM_STATUS_LABELS[status]}
            selected={value.filmStatus === status}
            onPress={() => onChange({ filmStatus: value.filmStatus === status ? null : status })}
          />
        ))}
      </ChipRow>
      <View style={styles.row}>
        <AppText style={styles.label}>Call</AppText>
        <TimeField
          value={value.callTime}
          label="Call"
          onChange={(callTime) => onChange({ callTime })}
          wheelOpen={wheel === 'call'}
          onWheelOpenChange={(open) => setWheel(open ? 'call' : 'none')}
        />
      </View>
      {wheel === 'call' && (
        <TimeWheel
          day={startDay}
          value={value.callTime === '' ? '07:00' : value.callTime}
          label="Call"
          onChange={(callTime) => onChange({ callTime })}
        />
      )}
      <View style={styles.row}>
        <AppText style={styles.label}>Wrap</AppText>
        <TimeField
          value={value.wrapTime}
          label="Wrap"
          onChange={(wrapTime) => onChange({ wrapTime })}
          wheelOpen={wheel === 'wrap'}
          onWheelOpenChange={(open) => setWheel(open ? 'wrap' : 'none')}
        />
      </View>
      {wheel === 'wrap' && (
        <TimeWheel
          day={endDay}
          value={value.wrapTime === '' ? '19:00' : value.wrapTime}
          label="Wrap"
          onChange={(wrapTime) => onChange({ wrapTime })}
        />
      )}
      <View style={styles.days}>
        <View style={styles.day}>
          <TextField
            label="Drehtag"
            value={value.shootDayNo}
            onChangeText={(shootDayNo) => onChange({ shootDayNo })}
            keyboardType="number-pad"
            maxLength={3}
          />
        </View>
        <View style={styles.day}>
          <TextField
            label="von"
            value={value.shootDayTotal}
            onChangeText={(shootDayTotal) => onChange({ shootDayTotal })}
            keyboardType="number-pad"
            maxLength={3}
          />
        </View>
      </View>
      <AppText variant="small" muted>
        Optionen erscheinen schraffiert, Abgesagtes grau und durchgestrichen. Ein Wrap vor dem Call zählt zum
        nächsten Tag.
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  label: { width: 56 },
  days: { flexDirection: 'row', gap: space.md },
  day: { flex: 1 },
});
