/** Bottom of the menu: sync status (iOS) and, in the desktop sidebar, a mini month (PROMPT.md §7.17). */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useCalendarViewStore } from '@/features/calendar/viewStore';
import { MiniMonth } from '@/features/calendar/ui/MiniMonth';
import { SyncStatusLine } from '@/features/sync/SyncStatus';
import { space } from '@/shared/theme';

import { useIsDesktop } from './useIsDesktop';

export function MenuFooter() {
  const desktop = useIsDesktop();
  const anchor = useCalendarViewStore((s) => s.anchor);
  const setAnchor = useCalendarViewStore((s) => s.setAnchor);
  const setView = useCalendarViewStore((s) => s.setView);
  return (
    <View style={styles.footer}>
      {desktop && (
        <MiniMonth
          // Follows the calendar when it moves to another month.
          key={anchor.slice(0, 7)}
          value={anchor}
          onChange={(day) => {
            setAnchor(day);
            setView('day');
            router.navigate('/calendar');
          }}
        />
      )}
      <SyncStatusLine />
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    gap: space.md,
  },
});
