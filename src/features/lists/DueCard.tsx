/**
 * "Heute": open list items due today or overdue (PROMPT.md §7.7 "heute fällige Listenpunkte"),
 * filtered by the global mode through the item's area.
 */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { matchesMode } from '@/features/areas/mode';
import { useModeStore } from '@/features/areas/modeStore';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import type { Day } from '@/shared/utils/wallTime';

import { DueText, ItemCheckbox, useToggleItem } from './ListCard';

export function DueCard({ day }: { day: Day }) {
  const repos = useRepos();
  const mode = useModeStore((s) => s.mode);
  const toggle = useToggleItem();
  const data = useData(['list_items', 'lists', 'areas'], ['due-items', day], async () => {
    const [due, areas] = await Promise.all([
      repos.lists.dueItems(day),
      repos.areas.list({ includeArchived: true }),
    ]);
    return { due, areas };
  });
  if (data.data === undefined) return null;
  const areas = new Map(data.data.areas.map((a) => [a.id, a]));
  const due = data.data.due.filter(({ list }) => matchesMode(areas.get(list.area_id)?.scope ?? null, mode));
  if (due.length === 0) return null;

  return (
    <Card title="Fällig">
      {due.map(({ item, list }) => {
        const area = areas.get(list.area_id);
        return (
          <View key={item.id} style={styles.row}>
            <ItemCheckbox
              item={item}
              color={area?.color ?? colors.accent}
              onToggle={() => void toggle(item)}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/list-item/[id]', params: { id: item.id } })}
              style={styles.text}
            >
              <AppText numberOfLines={2}>{item.text}</AppText>
              <View style={styles.meta}>
                {item.due_date !== null && <DueText due={item.due_date} today={day} />}
                <AppText variant="label" muted numberOfLines={1}>
                  {[area?.name, list.title].filter(Boolean).join(' · ')}
                </AppText>
              </View>
            </Pressable>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1, paddingVertical: space.xs, gap: 2 },
  meta: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
});
