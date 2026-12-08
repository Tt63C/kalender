/**
 * Frame of every main screen (PROMPT.md §13.1): title, search (magnifier, top right), menu button
 * bottom left (one-handed; hidden when the desktop sidebar is permanent) and the plus button bottom
 * right that opens the universal capture sheet.
 */
import { router, useNavigation } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { IconButton } from '@/shared/ui/IconButton';
import { Menu, Plus, Search } from '@/shared/ui/icons';

import { useIsDesktop } from './useIsDesktop';

type MainScreenProps = {
  title: string;
  subtitle?: string;
  /** Extra controls left of the search button. */
  headerActions?: ReactNode;
  /** Content below the header that must not scroll with the page (e.g. a view switcher). */
  toolbar?: ReactNode;
  /** false for screens that manage their own scrolling (calendar grids, lists). */
  scroll?: boolean;
  children: ReactNode;
};

/** Space the floating buttons need at the bottom of scrollable content. */
export const FLOATING_BAR_HEIGHT = touchTarget + space.lg * 2;

export function MainScreen({
  title,
  subtitle,
  headerActions,
  toolbar,
  scroll = true,
  children,
}: MainScreenProps) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();

  const header = (
    <View style={styles.header}>
      <View style={styles.titleBlock}>
        <AppText variant="headline" accessibilityRole="header" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle !== undefined && (
          <AppText muted numberOfLines={1}>
            {subtitle}
          </AppText>
        )}
      </View>
      <View style={styles.actions}>
        {headerActions}
        <IconButton icon={Search} accessibilityLabel="Suchen" onPress={() => router.push('/search')} />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.top}>
        {header}
        {toolbar}
      </View>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: FLOATING_BAR_HEIGHT + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={styles.fill}>{children}</View>
      )}

      <View pointerEvents="box-none" style={[styles.floating, { bottom: insets.bottom + space.lg }]}>
        {desktop ? (
          <View />
        ) : (
          <IconButton
            icon={Menu}
            variant="filled"
            accessibilityLabel="Menü öffnen"
            onPress={() => navigation.dispatch({ type: 'OPEN_DRAWER' })}
          />
        )}
        <IconButton
          icon={Plus}
          variant="accent"
          size={26}
          accessibilityLabel="Neu erfassen"
          onPress={() => router.push('/capture')}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  top: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    gap: space.md,
    width: '100%',
    maxWidth: 1400,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  titleBlock: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  content: {
    flexGrow: 1,
    padding: space.lg,
    gap: space.lg,
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  fill: {
    flex: 1,
  },
  floating: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
