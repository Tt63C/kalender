import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { CalendarDays, LayoutGrid, Settings, Sun, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, desktopMinWidth, fontSize, space, touchTarget } from '@/shared/theme';

import { AppText } from './AppText';

type TabDef = {
  name: string;
  href: '/' | '/calendar' | '/areas' | '/settings';
  label: string;
  icon: LucideIcon;
};

export const TABS: readonly TabDef[] = [
  { name: 'index', href: '/', label: 'Heute', icon: Sun },
  { name: 'calendar', href: '/calendar', label: 'Kalender', icon: CalendarDays },
  { name: 'areas', href: '/areas', label: 'Bereiche', icon: LayoutGrid },
  { name: 'settings', href: '/settings', label: 'Einstellungen', icon: Settings },
];

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & {
  label: string;
  icon: LucideIcon;
  vertical: boolean;
};

function TabButton({ label, icon: Icon, isFocused, vertical, ...rest }: TabButtonProps) {
  const tint = isFocused === true ? colors.accent : colors.textMuted;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused === true }}
      style={[styles.tabButton, vertical ? styles.tabButtonVertical : styles.tabButtonHorizontal]}
      {...rest}
    >
      <Icon color={tint} size={22} strokeWidth={isFocused === true ? 2.25 : 1.75} />
      <AppText style={[styles.tabLabel, vertical && styles.tabLabelVertical, { color: tint }]}>
        {label}
      </AppText>
    </Pressable>
  );
}

/**
 * Headless expo-router tabs so iOS and web behave identically.
 * Bottom bar on phones, left rail on desktop widths (PWA).
 */
export function AppTabs() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= desktopMinWidth;

  return (
    <Tabs style={isDesktop ? styles.rootDesktop : styles.rootMobile}>
      <TabSlot style={styles.slot} />
      <TabList
        style={[
          isDesktop ? styles.rail : styles.bottomBar,
          !isDesktop && { paddingBottom: Math.max(insets.bottom, space.sm) },
        ]}
      >
        {TABS.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
            <TabButton label={tab.label} icon={tab.icon} vertical={isDesktop} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  rootMobile: {
    flex: 1,
    flexDirection: 'column',
    backgroundColor: colors.background,
  },
  rootDesktop: {
    flex: 1,
    flexDirection: 'row-reverse',
    backgroundColor: colors.background,
  },
  slot: {
    flex: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: space.sm,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  rail: {
    width: 220,
    flexDirection: 'column',
    justifyContent: 'flex-start',
    gap: space.xs,
    padding: space.md,
    paddingTop: space.xl,
    backgroundColor: colors.surface,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.line,
  },
  tabButton: {
    minHeight: touchTarget,
    minWidth: touchTarget,
    alignItems: 'center',
  },
  tabButtonHorizontal: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
  },
  tabButtonVertical: {
    flexDirection: 'row',
    gap: space.md,
    paddingHorizontal: space.md,
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  tabLabelVertical: {
    fontSize: fontSize.body,
    lineHeight: 22,
  },
});
