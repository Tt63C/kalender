/**
 * Time of day entry (user wish, Phase 2): type freely, slightly wrong input is corrected on leaving the
 * field (parseTimeInput), and on the iPhone a clock button opens a wheel like the Clock app's alarm editor.
 * The field only ever reports valid "HH:MM" values; unreadable text falls back to the last valid time.
 * The parent places the wheel (`TimeWheel`) where it has room, usually below its row, and controls
 * whether it is open; the field only renders the toggle.
 */
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { colors, fonts, fontSize, radius, space, touchTarget } from '@/shared/theme';
import { parseTimeInput } from '@/shared/utils/timeInput';

import { IconButton } from './IconButton';
import { Clock } from './icons';
import { TIME_WHEEL_AVAILABLE } from './TimeWheel';

type TimeFieldProps = {
  /** "HH:MM" */
  value: string;
  /** Spoken label, e.g. "Beginn Uhrzeit". */
  label: string;
  onChange: (time: string) => void;
  wheelOpen: boolean;
  onWheelOpenChange: (open: boolean) => void;
};

export function TimeField({ value, label, onChange, wheelOpen, onWheelOpenChange }: TimeFieldProps) {
  const [draft, setDraft] = useState(value);
  // Follow outside changes (wheel, start moved) without an effect: adjust state while rendering.
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setDraft(value);
  }

  const commit = () => {
    const corrected = parseTimeInput(draft);
    if (corrected === null) {
      setDraft(value);
      return;
    }
    setDraft(corrected);
    if (corrected !== value) onChange(corrected);
  };

  return (
    <View style={styles.row}>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onBlur={commit}
        onSubmitEditing={commit}
        onFocus={() => onWheelOpenChange(false)}
        accessibilityLabel={label}
        accessibilityHint="Uhrzeit eintippen, zum Beispiel 930 für 09:30"
        keyboardType="numbers-and-punctuation"
        returnKeyType="done"
        maxLength={9}
        placeholder="HH:MM"
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        selectTextOnFocus
        style={styles.input}
      />
      {TIME_WHEEL_AVAILABLE && (
        <IconButton
          icon={Clock}
          accessibilityLabel={wheelOpen ? `${label}: Drehrad schließen` : `${label}: Drehrad öffnen`}
          color={wheelOpen ? colors.accent : colors.textMuted}
          onPress={() => onWheelOpenChange(!wheelOpen)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    minHeight: touchTarget,
    minWidth: 76,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    color: colors.text,
    fontFamily: fonts.mono,
    fontSize: fontSize.body,
    textAlign: 'center',
  },
});
