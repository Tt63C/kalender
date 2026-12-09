/** One note in a list: title, preview, area dot, last edit. */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/shared/theme';
import { plainPreview } from '@/shared/markdown/parse';
import { AppText } from '@/shared/ui/AppText';
import { agoLabel } from '@/shared/utils/relativeTime';

import { noteTitle, type Note } from './repository';

export function NoteRow({ note, areaColor, now }: { note: Note; areaColor?: string; now: number }) {
  const preview = plainPreview(
    note.title.trim() === '' ? note.body_md.split('\n').slice(1).join('\n') : note.body_md,
  );
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/note/[id]', params: { id: note.id } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.head}>
        {areaColor !== undefined && <View style={[styles.dot, { backgroundColor: areaColor }]} />}
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.title}>
          {noteTitle(note)}
        </AppText>
        <AppText variant="label" muted>
          {agoLabel(note.updated_at, now)}
        </AppText>
      </View>
      {preview !== '' && (
        <AppText variant="small" muted numberOfLines={2}>
          {preview}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  pressed: { opacity: 0.7 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  title: { flex: 1 },
});
