import { StyleSheet, Text, type TextProps } from 'react-native';

import { colors, fontSize, fontWeight } from '@/shared/theme';

type Variant = 'headline' | 'title' | 'body' | 'bodyStrong' | 'small' | 'caption';

export type AppTextProps = TextProps & {
  variant?: Variant;
  muted?: boolean;
};

export function AppText({ variant = 'body', muted = false, style, ...rest }: AppTextProps) {
  return <Text style={[styles.base, styles[variant], muted && styles.muted, style]} {...rest} />;
}

const styles = StyleSheet.create({
  base: {
    color: colors.text,
  },
  muted: {
    color: colors.textMuted,
  },
  headline: {
    fontSize: fontSize.headline,
    fontWeight: fontWeight.bold,
    lineHeight: 36,
  },
  title: {
    fontSize: fontSize.title,
    fontWeight: fontWeight.semibold,
    lineHeight: 28,
  },
  body: {
    fontSize: fontSize.body,
    lineHeight: 24,
  },
  bodyStrong: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    lineHeight: 24,
  },
  small: {
    fontSize: fontSize.small,
    lineHeight: 20,
  },
  caption: {
    fontSize: fontSize.caption,
    lineHeight: 16,
  },
});
