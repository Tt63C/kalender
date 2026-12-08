import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRepos } from '@/data/context';
import { FLOATING_BAR_HEIGHT } from '@/features/navigation/MainScreen';
import { colors, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';

import { UNDO_BAR_MS, useUndoStore } from './undoStore';

/** Bar "<Aktion> · Rückgängig", visible for 6 s above the floating buttons. */
export function UndoBar() {
  const repos = useRepos();
  const insets = useSafeAreaInsets();
  const visible = useUndoStore((s) => s.visible);
  const hideBar = useUndoStore((s) => s.hideBar);
  const undo = useUndoStore((s) => s.undo);

  useEffect(() => {
    if (visible === null) return;
    const timer = setTimeout(hideBar, UNDO_BAR_MS);
    return () => clearTimeout(timer);
  }, [visible, hideBar]);

  if (visible === null) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: insets.bottom + FLOATING_BAR_HEIGHT }]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.bar}>
        <AppText style={styles.label} numberOfLines={1}>
          {visible.label}
        </AppText>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            undo(repos.ctx, visible.id).catch((error: unknown) => {
              console.error('Undo failed', error);
            });
          }}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <AppText variant="bodyStrong" style={styles.actionLabel}>
            Rückgängig
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  label: {
    flex: 1,
  },
  action: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
  },
  pressed: {
    opacity: 0.7,
  },
  actionLabel: {
    color: colors.accent,
  },
});
