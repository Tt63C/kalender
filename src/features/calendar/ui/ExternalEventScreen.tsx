/**
 * iCloud event details. On the PC the data comes from the mirror the iPhone writes, so the event
 * is read-only there (PROMPT.md §7.2 "Am PC schreibgeschützt").
 */
import { router, Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { FormScreen } from '@/shared/ui/FormScreen';
import { formatLongDate } from '@/shared/utils/date';

import { externalItems, mirrorOccurrences } from '../externalItems';
import { timeLabel } from '../items';

export function ExternalEventScreen({ externalKey }: { externalKey: string }) {
  const { ctx, areas } = useRepos();
  const loaded = useData(
    ['external_event_mirror', 'external_event_meta', 'calendar_mappings', 'areas'],
    ['external-event', externalKey],
    async () => {
      const [mirror, meta, mappings, areaList] = await Promise.all([
        ctx.store.list('external_event_mirror', { eq: { external_key: externalKey } }),
        ctx.store.list('external_event_meta', { eq: { external_key: externalKey } }),
        ctx.store.list('calendar_mappings'),
        areas.list({ includeArchived: true }),
      ]);
      return { mirror, meta, mappings, areas: areaList };
    },
  );

  const data = loaded.data;
  if (data === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'iCloud-Termin' }} />
        {loaded.error !== null ? (
          <AppText>Der Termin konnte nicht geladen werden: {loaded.error.message}</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </FormScreen>
    );
  }

  const areaMap = new Map(data.areas.map((a) => [a.id, a]));
  const [item] = externalItems(mirrorOccurrences(data.mirror), {
    meta: new Map(data.meta.map((m) => [m.external_key, m])),
    mappings: data.mappings,
    areas: areaMap,
    mode: 'all',
    readOnly: true,
  });
  const calendarTitle = data.mirror[0]?.calendar_title;

  if (item === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'iCloud-Termin' }} />
        <AppText>Diesen Termin gibt es nicht mehr. Vielleicht wurde er am iPhone gelöscht.</AppText>
        <Button label="Zurück" variant="secondary" onPress={() => router.back()} />
      </FormScreen>
    );
  }

  const area = item.areaId === null ? undefined : areaMap.get(item.areaId);
  return (
    <FormScreen>
      <Stack.Screen options={{ title: 'iCloud-Termin' }} />
      <View style={styles.titleRow}>
        <View style={[styles.bar, { backgroundColor: item.color }]} />
        <View style={styles.flex}>
          <AppText variant="headline">{item.title === '' ? 'Ohne Titel' : item.title}</AppText>
          <AppText muted>
            {formatLongDate(item.start)} · {timeLabel(item)}
          </AppText>
        </View>
      </View>
      <Card>
        {item.locationText !== null && item.locationText !== '' && (
          <AppText>Ort: {item.locationText}</AppText>
        )}
        {calendarTitle !== undefined && <AppText>Kalender: {calendarTitle}</AppText>}
        <AppText>Bereich: {area?.name ?? 'nicht zugeordnet'}</AppText>
        {item.recurring && <AppText>Wiederholt sich</AppText>}
      </Card>
      <AppText muted>Dieser Termin kommt aus iCloud. Bearbeiten und Löschen gehen am iPhone.</AppText>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    gap: space.md,
  },
  bar: {
    width: 4,
    borderRadius: 2,
  },
  flex: {
    flex: 1,
    gap: space.xs,
  },
});
