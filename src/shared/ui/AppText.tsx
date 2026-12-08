import { StyleSheet, Text, type TextProps } from 'react-native';

import { colors, fonts, fontSize } from '@/shared/theme';

type Variant =
  | 'display'
  | 'headline'
  | 'title'
  | 'body'
  | 'bodyStrong'
  | 'small'
  | 'caption'
  /** Times and numbers in the timecode style (DM Mono). */
  | 'mono'
  /** Small upper-case section labels (DM Mono, tracked). Pass the text in upper case. */
  | 'label';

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
    fontFamily: fonts.regular,
  },
  muted: {
    color: colors.textMuted,
  },
  display: {
    fontFamily: fonts.extrabold,
    fontSize: fontSize.display,
    lineHeight: 40,
    letterSpacing: -1,
  },
  headline: {
    fontFamily: fonts.extrabold,
    fontSize: fontSize.headline,
    lineHeight: 34,
    letterSpacing: -0.6,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: fontSize.title,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: fontSize.body,
    lineHeight: 22,
  },
  bodyStrong: {
    fontFamily: fonts.medium,
    fontSize: fontSize.body,
    lineHeight: 22,
  },
  small: {
    fontSize: fontSize.small,
    lineHeight: 20,
  },
  caption: {
    fontSize: fontSize.caption,
    lineHeight: 16,
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: fontSize.mono,
    lineHeight: 18,
  },
  label: {
    fontFamily: fonts.mono,
    fontSize: fontSize.label,
    lineHeight: 14,
    letterSpacing: 1.3,
  },
});
