/**
 * Floating glass bar at the bottom of every main screen (docs/DECISIONS.md "Design-System Phase 2").
 * iOS 26 with Liquid Glass → GlassView; otherwise (web, Reduce Transparency off) → BlurView;
 * Reduce Transparency on → solid fill.
 * Docs: https://docs.expo.dev/versions/v58.0.0/sdk/glass-effect/ ·
 * https://docs.expo.dev/versions/v58.0.0/sdk/blur-view/
 */
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/shared/theme';

import type { LucideIcon } from './icons';

export type GlassBarItem = {
  key: string;
  icon: LucideIcon;
  accessibilityLabel: string;
  onPress: () => void;
  /** The one highlighted action (the plus button). */
  primary?: boolean;
};

type GlassMode = 'liquid' | 'blur' | 'solid';

/** Diameter of one bar button (above the 44 pt minimum). */
export const GLASS_BUTTON = 52;
/** Total height of the bar including its padding. */
export const GLASS_BAR_HEIGHT = GLASS_BUTTON + space.sm * 2;

function useGlassMode(): GlassMode {
  const liquid = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  const [reduceTransparency, setReduceTransparency] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceTransparencyEnabled()
      .then((enabled) => {
        if (active) setReduceTransparency(enabled);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduceTransparency);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  if (reduceTransparency) return 'solid';
  return liquid ? 'liquid' : 'blur';
}

function BarButton({ item }: { item: GlassBarItem }) {
  const Icon = item.icon;
  const onPress = () => {
    if (item.primary === true && Platform.OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }
    item.onPress();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.accessibilityLabel}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.button,
        item.primary === true && styles.primary,
        pressed && styles.pressed,
      ]}
    >
      <Icon
        color={item.primary === true ? colors.onAccent : colors.text}
        size={item.primary === true ? 26 : 22}
        strokeWidth={item.primary === true ? 2.4 : 2}
      />
    </Pressable>
  );
}

export function GlassBar({ items }: { items: GlassBarItem[] }) {
  const mode = useGlassMode();
  const content = items.map((item) => <BarButton key={item.key} item={item} />);

  if (mode === 'liquid') {
    return (
      <GlassView
        glassEffectStyle="regular"
        colorScheme="dark"
        isInteractive
        style={[styles.bar, styles.shadow]}
      >
        {content}
      </GlassView>
    );
  }
  if (mode === 'blur') {
    return (
      <View style={[styles.shadow, styles.clip]}>
        <BlurView intensity={60} tint="dark" style={[styles.bar, styles.blurFill]}>
          {content}
        </BlurView>
      </View>
    );
  }
  return <View style={[styles.bar, styles.solid, styles.shadow]}>{content}</View>;
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    padding: space.sm - 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  clip: {
    borderRadius: radius.pill,
  },
  blurFill: {
    backgroundColor: colors.glassTint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
  },
  solid: {
    backgroundColor: colors.glassFallback,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
  },
  shadow: {
    boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
  },
  button: {
    width: GLASS_BUTTON,
    height: GLASS_BUTTON,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: colors.plus,
  },
  pressed: {
    opacity: 0.7,
  },
});
