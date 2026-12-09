/**
 * Shoot day card on "Heute" (design decision Phase 2: slate for shoot days). Shows today's or tomorrow's
 * film appointment with call, wrap, shoot day X/Y and location in the timecode style.
 */
import { useId } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

import { formatTime, type CalendarItem } from '@/features/calendar/items';
import { openItem } from '@/features/calendar/ui/openItem';
import { colors, fonts, radius, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { dayOf, today } from '@/shared/utils/wallTime';

import { FILM_STATUS_LABELS, shootDayLabel, slateItem } from './logic';

const STRIPE = 12;

function SlateStripes({ color }: { color: string }) {
  const id = `slate-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <Svg height={18} width="100%" accessible={false}>
      <Defs>
        <Pattern
          id={id}
          patternUnits="userSpaceOnUse"
          width={STRIPE * 2}
          height={18}
          patternTransform="skewX(-35)"
        >
          <Rect x={0} y={0} width={STRIPE} height={18} fill={colors.text} />
          <Rect x={STRIPE} y={0} width={STRIPE} height={18} fill={color} />
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width="100%" height={18} fill={`url(#${id})`} />
    </Svg>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <AppText variant="label" muted>
        {label}
      </AppText>
      <AppText style={styles.fieldValue}>{value}</AppText>
    </View>
  );
}

export function SlateCard({ items, now }: { items: CalendarItem[]; now: Date }) {
  const item = slateItem(items, now);
  if (item === null || item.film === null) return null;
  const film = item.film;
  const when = dayOf(film.callAt ?? item.start) === today(now) ? 'HEUTE' : 'MORGEN';
  const day = shootDayLabel(film.shootDayNo, film.shootDayTotal);
  const status =
    item.filmStatus !== null && item.filmStatus !== 'fix' ? FILM_STATUS_LABELS[item.filmStatus] : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Drehtag ${when.toLowerCase()}: ${item.title}${film.callAt !== null ? `, Call ${formatTime(film.callAt)}` : ''}`}
      onPress={() => openItem(item)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <SlateStripes color={item.color} />
      <View style={styles.body}>
        <View style={styles.head}>
          <AppText variant="label" style={{ color: item.color }}>
            {[when, day?.toUpperCase(), status?.toUpperCase()]
              .filter((v) => v !== undefined && v !== null)
              .join(' · ')}
          </AppText>
          <AppText variant="title" numberOfLines={2}>
            {item.title === '' ? 'Dreh' : item.title}
          </AppText>
        </View>
        <View style={styles.fields}>
          <Field label="CALL" value={formatTime(film.callAt ?? item.start)} />
          {film.wrapAt !== null && <Field label="WRAP" value={formatTime(film.wrapAt)} />}
        </View>
        {item.locationText !== null && item.locationText !== '' && (
          <View style={styles.location}>
            <AppText variant="label" muted>
              MOTIV
            </AppText>
            <AppText numberOfLines={2}>{item.locationText}</AppText>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  pressed: { opacity: 0.8 },
  body: { padding: space.lg, gap: space.md },
  head: { gap: space.xs },
  fields: { flexDirection: 'row', gap: space.xl },
  field: { gap: 2 },
  fieldValue: { fontFamily: fonts.monoMedium, fontSize: 28, lineHeight: 34, color: colors.text },
  location: { gap: 2 },
});
