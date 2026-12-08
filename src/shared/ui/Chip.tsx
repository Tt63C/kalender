import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/shared/theme';

import { AppText } from './AppText';

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  color?: string;
};

/** Toggle chip (multi- or single-select groups). */
export function Chip({ label, selected, onPress, color }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && { borderColor: color ?? colors.accent, backgroundColor: `${color ?? colors.accent}33` },
        pressed && styles.pressed,
      ]}
    >
      {color !== undefined && <View style={[styles.dot, { backgroundColor: color }]} />}
      <AppText variant="small">{label}</AppText>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  chip: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.line,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pressed: {
    opacity: 0.7,
  },
});
