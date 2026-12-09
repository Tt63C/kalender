import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fonts, radius, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Cloud, Repeat } from '@/shared/ui/icons';

import { FILM_STATUS_LABELS, optionBadge } from '@/features/film/logic';
import { Hatch } from '@/features/film/Hatch';

import { timeLabel, type CalendarItem } from '../items';

import { openItem } from './openItem';

type EventChipProps = {
  item: CalendarItem;
  /** Compact = one line (all-day row, month grid). */
  compact?: boolean;
  showTime?: boolean;
  day?: string;
  style?: StyleProp<ViewStyle>;
};

/** An item in the area color: tinted background, solid left edge (PROMPT.md §7.1 "Farbe des Bereichs"). */
export function EventChip({ item, compact = false, showTime = true, day, style }: EventChipProps) {
  const cancelled = item.filmStatus === 'cancelled';
  const badge = optionBadge(item.filmStatus);
  const label = `${item.title}, ${timeLabel(item, day)}${badge !== null ? `, ${FILM_STATUS_LABELS[item.filmStatus ?? 'fix']}` : ''}${cancelled ? ', abgesagt' : ''}${item.source === 'icloud' ? ', iCloud' : ''}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => openItem(item)}
      style={({ pressed }) => [
        styles.base,
        { borderLeftColor: item.color, backgroundColor: `${item.color}26` },
        cancelled && styles.cancelled,
        pressed && styles.pressed,
        style,
      ]}
    >
      {badge !== null && <Hatch color={item.color} />}
      <View style={styles.titleRow}>
        <AppText
          variant={compact ? 'caption' : 'small'}
          numberOfLines={compact ? 1 : 2}
          style={[styles.title, cancelled && styles.strike]}
        >
          {item.title === '' ? 'Ohne Titel' : item.title}
        </AppText>
        {badge !== null && (
          <AppText variant="caption" style={[styles.badge, { color: item.color }]}>
            {badge}
          </AppText>
        )}
        {item.recurring && !compact && <Repeat color={colors.textMuted} size={12} />}
        {item.source === 'icloud' && !compact && <Cloud color={colors.textMuted} size={12} />}
      </View>
      {!compact && showTime && (
        <AppText variant="caption" muted numberOfLines={1}>
          {timeLabel(item, day)}
          {item.locationText !== null && item.locationText !== '' ? ` · ${item.locationText}` : ''}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderLeftWidth: 3,
    borderRadius: radius.sm,
    paddingHorizontal: space.xs,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  title: {
    flexShrink: 1,
    fontFamily: fonts.semibold,
  },
  cancelled: {
    opacity: 0.5,
    borderLeftColor: colors.textMuted,
    backgroundColor: colors.surface2,
  },
  badge: {
    fontFamily: fonts.mono,
  },
  strike: {
    textDecorationLine: 'line-through',
  },
  pressed: {
    opacity: 0.7,
  },
});
