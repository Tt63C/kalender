import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/shared/theme';

import { AppText } from './AppText';

type CardProps = {
  title?: string;
  children: ReactNode;
};

export function Card({ title, children }: CardProps) {
  return (
    <View style={styles.card}>
      {title !== undefined && (
        <AppText variant="caption" muted style={styles.title}>
          {title.toUpperCase()}
        </AppText>
      )}
      {children}
    </View>
  );
}

type RowProps = {
  label: string;
  value: string;
};

export function InfoRow({ label, value }: RowProps) {
  return (
    <View style={styles.row}>
      <AppText muted>{label}</AppText>
      <AppText selectable style={styles.value}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  title: {
    letterSpacing: 0.8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.lg,
  },
  value: {
    flexShrink: 1,
    textAlign: 'right',
  },
});
