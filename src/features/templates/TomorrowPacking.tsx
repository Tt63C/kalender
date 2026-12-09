/** Evening: packing lists of tomorrow's appointments with progress, e.g. "Packliste Drehtag: 3/12" (§13.5). */
import { StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { gatherItems } from '@/features/reminders/gatherItems';
import { parseExternalKey } from '@/features/ical/externalKey';
import { openItem } from '@/features/calendar/ui/openItem';
import { space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { addDays, startOfDay, type Day } from '@/shared/utils/wallTime';

export function TomorrowPacking({ day }: { day: Day }) {
  const repos = useRepos();
  const data = useData(
    ['lists', 'list_items', 'events', 'external_event_meta'],
    ['packing-tomorrow', day],
    async () => {
      const tomorrow = addDays(day, 1);
      const items = await gatherItems(repos, {
        start: startOfDay(tomorrow),
        end: startOfDay(addDays(tomorrow, 1)),
      });
      const rows = [];
      for (const item of items) {
        const target =
          item.source === 'app'
            ? { type: 'event' as const, ref: item.ref }
            : { type: 'external_event' as const, ref: parseExternalKey(item.ref).externalId };
        const lists = await repos.lists.forTarget(target);
        if (lists.length === 0) continue;
        const byList = await repos.lists.itemsByList(lists.map((l) => l.id));
        const all = lists.flatMap((l) => byList.get(l.id) ?? []);
        if (all.length === 0) continue;
        rows.push({ item, done: all.filter((i) => i.done).length, total: all.length });
      }
      return rows;
    },
  );
  const rows = data.data ?? [];
  if (rows.length === 0) return null;
  return (
    <Card title="Packen für morgen">
      {rows.map(({ item, done, total }) => (
        <View key={item.key} style={styles.row}>
          <AppText style={styles.text} numberOfLines={1}>
            Packliste {item.title === '' ? 'Termin' : item.title}: {done}/{total}
          </AppText>
          <Button label="Öffnen" variant="secondary" onPress={() => openItem(item)} />
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  text: { flex: 1 },
});
