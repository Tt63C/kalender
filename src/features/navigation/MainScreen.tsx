/**
 * Frame of every main screen (PROMPT.md §13.1, restyled in Phase 2): large title and a floating
 * glass bar at the bottom with menu (hidden when the desktop sidebar is permanent), search and
 * the plus button that opens the universal capture sheet. See docs/DECISIONS.md.
 */
import { router, useNavigation } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { GLASS_BAR_HEIGHT, GlassBar, type GlassBarItem } from '@/shared/ui/GlassBar';
import { Menu, Plus, Search } from '@/shared/ui/icons';

import { useIsDesktop } from './useIsDesktop';

type MainScreenProps = {
  title: string;
  /** Small timecode-style line above the title (DM Mono, accent), e.g. the date. */
  eyebrow?: string;
  subtitle?: string;
  /** Extra controls right of the title. */
  headerActions?: ReactNode;
  /** Content below the header that must not scroll with the page (e.g. a view switcher). */
  toolbar?: ReactNode;
  /** false for screens that manage their own scrolling (calendar grids, lists). */
  scroll?: boolean;
  children: ReactNode;
};

const BAR_OFFSET = space.lg;

/** Space the floating glass bar needs at the bottom of scrollable content. */
export const FLOATING_BAR_HEIGHT = GLASS_BAR_HEIGHT + BAR_OFFSET * 2;

export function MainScreen({
  title,
  eyebrow,
  subtitle,
  headerActions,
  toolbar,
  scroll = true,
  children,
}: MainScreenProps) {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();

  const barItems: GlassBarItem[] = [
    ...(desktop
      ? []
      : [
          {
            key: 'menu',
            icon: Menu,
            accessibilityLabel: 'Menü öffnen',
            onPress: () => navigation.dispatch({ type: 'OPEN_DRAWER' }),
          },
        ]),
    { key: 'search', icon: Search, accessibilityLabel: 'Suchen', onPress: () => router.push('/search') },
    {
      key: 'plus',
      icon: Plus,
      accessibilityLabel: 'Neu erfassen',
      onPress: () => router.push('/capture'),
      primary: true,
    },
  ];

  const header = (
    <View style={styles.header}>
      <View style={styles.titleBlock}>
        {eyebrow !== undefined && (
          <AppText variant="label" style={styles.eyebrow} numberOfLines={1}>
            {eyebrow}
          </AppText>
        )}
        <AppText variant="display" accessibilityRole="header" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle !== undefined && (
          <AppText muted numberOfLines={1}>
            {subtitle}
          </AppText>
        )}
      </View>
      {headerActions !== undefined && <View style={styles.actions}>{headerActions}</View>}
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

      <View pointerEvents="box-none" style={[styles.floating, { bottom: insets.bottom + BAR_OFFSET }]}>
        <GlassBar items={barItems} />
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
    gap: space.xs,
  },
  eyebrow: {
    color: colors.accent,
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
    left: 0,
    right: 0,
    alignItems: 'center',
  },
});
