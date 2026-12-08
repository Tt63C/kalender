import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { colors, radius, touchTarget } from '@/shared/theme';

import type { LucideIcon } from './icons';

type IconButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  icon: LucideIcon;
  /** Required: icon-only buttons need a spoken label. */
  accessibilityLabel: string;
  variant?: 'plain' | 'filled' | 'accent';
  size?: number;
  color?: string;
};

/** Icon-only button with a 44 pt touch target. */
export function IconButton({
  icon: Icon,
  variant = 'plain',
  size = 22,
  color,
  disabled,
  ...rest
}: IconButtonProps) {
  const tint = color ?? (variant === 'accent' ? colors.onAccent : colors.text);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true }}
      disabled={disabled}
      hitSlop={4}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && styles.pressed,
        disabled === true && styles.disabled,
      ]}
      {...rest}
    >
      <Icon color={tint} size={size} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  plain: {},
  disabled: {
    opacity: 0.35,
  },
  filled: {
    backgroundColor: colors.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  accent: {
    backgroundColor: colors.accent,
  },
  pressed: {
    opacity: 0.7,
  },
});
