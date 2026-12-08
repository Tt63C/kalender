/**
 * Side menu (PROMPT.md §13.1), top to bottom:
 * 1. mode switch · 2. Heute, Kalender, Inbox (open count), Habits · 3. areas + "Bereich hinzufügen"
 * 4. Notizen, Personen, Papierkorb · 5. Einstellungen
 */
import { router, usePathname, type Href } from 'expo-router';
import { DrawerContentScrollView, type DrawerContentComponentProps } from 'expo-router/drawer';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { MODE_LABELS, MODES } from '@/features/areas/mode';
import { useModeStore } from '@/features/areas/modeStore';
import { colors, fonts, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import {
  CalendarDays,
  CircleCheck,
  Contact,
  Inbox,
  Plus,
  Settings,
  StickyNote,
  Sun,
  Trash,
  type LucideIcon,
} from '@/shared/ui/icons';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';

type ItemProps = {
  label: string;
  href: Href;
  icon?: LucideIcon;
  dotColor?: string;
  badge?: number;
  active: boolean;
  onNavigate: (href: Href) => void;
};

function MenuItem({ label, href, icon: Icon, dotColor, badge, active, onNavigate }: ItemProps) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      accessibilityLabel={badge !== undefined && badge > 0 ? `${label}, ${badge} offen` : label}
      onPress={() => onNavigate(href)}
      style={({ pressed }) => [styles.item, active && styles.itemActive, pressed && styles.pressed]}
    >
      {Icon !== undefined && <Icon color={active ? colors.accent : colors.textMuted} size={20} />}
      {dotColor !== undefined && (
        <View style={styles.dotBox}>
          <View style={[styles.dot, { backgroundColor: dotColor }]} />
        </View>
      )}
      <AppText style={styles.itemLabel} numberOfLines={1}>
        {label}
      </AppText>
      {badge !== undefined && badge > 0 && (
        <View style={styles.badge}>
          <AppText variant="caption" style={styles.badgeText}>
            {badge}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title !== undefined && (
        <AppText variant="caption" muted style={styles.sectionTitle}>
          {title.toUpperCase()}
        </AppText>
      )}
      {children}
    </View>
  );
}

export function AppMenu(props: DrawerContentComponentProps & { footer?: ReactNode }) {
  const repos = useRepos();
  const pathname = usePathname();
  const mode = useModeStore((s) => s.mode);
  const setMode = useModeStore((s) => s.setMode);
  const areas = useData(['areas'], ['menu-areas'], () => repos.areas.list());
  const inboxCount = useData(
    ['inbox_items'],
    ['inbox-count'],
    async () => (await repos.inbox.listOpen()).length,
  );

  const navigate = (href: Href) => {
    props.navigation.dispatch({ type: 'CLOSE_DRAWER' });
    router.navigate(href);
  };
  const item = (label: string, href: Href & string, icon: LucideIcon, badge?: number) => (
    <MenuItem
      label={label}
      href={href}
      icon={icon}
      badge={badge}
      active={pathname === href}
      onNavigate={navigate}
    />
  );

  return (
    <DrawerContentScrollView {...props} contentContainerStyle={styles.content}>
      <SegmentedControl
        accessibilityLabel="Modus"
        options={MODES.map((m) => ({ value: m, label: MODE_LABELS[m] }))}
        value={mode}
        onChange={setMode}
      />

      <Section>
        {item('Heute', '/', Sun)}
        {item('Kalender', '/calendar', CalendarDays)}
        {item('Inbox', '/inbox', Inbox, inboxCount.data)}
        {item('Habits', '/habits', CircleCheck)}
      </Section>

      <Section title="Bereiche">
        {(areas.data ?? []).map((area) => (
          <MenuItem
            key={area.id}
            label={area.name}
            href={{ pathname: '/area/[id]', params: { id: area.id } }}
            dotColor={area.color}
            active={pathname === `/area/${area.id}`}
            onNavigate={navigate}
          />
        ))}
        <MenuItem
          label="Bereich hinzufügen"
          href="/area-edit"
          icon={Plus}
          active={false}
          onNavigate={navigate}
        />
      </Section>

      <Section>
        {item('Notizen', '/notes', StickyNote)}
        {item('Personen', '/people', Contact)}
        {item('Papierkorb', '/trash', Trash)}
      </Section>

      <Section>{item('Einstellungen', '/settings', Settings)}</Section>

      {props.footer}
    </DrawerContentScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.lg,
    gap: space.lg,
  },
  section: {
    gap: space.xs,
  },
  sectionTitle: {
    letterSpacing: 0.8,
    paddingHorizontal: space.sm,
    paddingBottom: space.xs,
  },
  item: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
  },
  itemActive: {
    backgroundColor: colors.surface2,
  },
  pressed: {
    opacity: 0.7,
  },
  itemLabel: {
    flex: 1,
  },
  dotBox: {
    width: 20,
    alignItems: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  badge: {
    minWidth: 22,
    paddingHorizontal: space.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
  },
  badgeText: {
    color: colors.onAccent,
    fontFamily: fonts.semibold,
  },
});
