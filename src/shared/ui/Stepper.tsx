import { StyleSheet, View } from 'react-native';

import { colors, space } from '@/shared/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { Minus, Plus } from './icons';

type StepperProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  /** Amount per tap (default 1). */
  step?: number;
  /** Shown value, e.g. "3× pro Woche". */
  format?: (value: number) => string;
  onChange: (value: number) => void;
};

/** Small number picker: label left, − value + right. Adjustable for VoiceOver. */
export function Stepper({ label, value, min, max, step = 1, format = String, onChange }: StepperProps) {
  const text = format(value);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + step));
        if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(min, value - step));
      }}
    >
      <AppText style={styles.label}>{label}</AppText>
      <View style={styles.controls}>
        <IconButton
          icon={Minus}
          accessibilityLabel={`${label} verringern`}
          variant="filled"
          size={18}
          disabled={value <= min}
          onPress={() => onChange(Math.max(min, value - step))}
        />
        <AppText variant="mono" style={styles.value}>
          {text}
        </AppText>
        <IconButton
          icon={Plus}
          accessibilityLabel={`${label} erhöhen`}
          variant="filled"
          size={18}
          disabled={value >= max}
          onPress={() => onChange(Math.min(max, value + step))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  label: { flexShrink: 1 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  value: { minWidth: 40, textAlign: 'center', color: colors.text },
});
