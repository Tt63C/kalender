import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, space } from '@/shared/theme';

import { AppText } from './AppText';

type ScreenProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
};

/** Standard screen frame: safe area, large title, scrollable content. */
export function Screen({ title, subtitle, children }: ScreenProps) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <AppText variant="headline" accessibilityRole="header">
            {title}
          </AppText>
          {subtitle !== undefined && <AppText muted>{subtitle}</AppText>}
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    padding: space.lg,
    gap: space.lg,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  header: {
    gap: space.xs,
    paddingTop: space.sm,
  },
});
