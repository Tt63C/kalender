/** "Packliste" on an existing appointment (PROMPT.md §13.5): its own checklists, or attach one by hand. */
import { StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { ListCard } from '@/features/lists/ListCard';
import type { ListTarget } from '@/features/lists/repository';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, space } from '@/shared/theme';
import { Button } from '@/shared/ui/Button';
import { useNow } from '@/shared/utils/useNow';
import { today } from '@/shared/utils/wallTime';

import { PACKING_LIST_TITLE } from './apply';

export function PackingLists({
  target,
  areaId,
  color,
}: {
  target: ListTarget;
  areaId: string | null;
  color?: string;
}) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const now = useNow();
  const data = useData(['lists', 'list_items'], ['packing', target.type, target.ref], async () => {
    const lists = await repos.lists.forTarget(target);
    const items = await repos.lists.itemsByList(lists.map((l) => l.id));
    return lists.map((list) => ({ list, items: items.get(list.id) ?? [] }));
  });
  const lists = data.data ?? [];
  return (
    <View style={styles.box}>
      {lists.map(({ list, items }) => (
        <ListCard key={list.id} list={list} items={items} color={color ?? colors.accent} today={today(now)} />
      ))}
      {lists.length === 0 && areaId !== null && (
        <Button
          label="Checkliste anhängen"
          variant="secondary"
          onPress={() =>
            void repos.lists
              .create(areaId, PACKING_LIST_TITLE, 'checklist', target)
              .then((r) => pushUndo('Checkliste angehängt', r.changes))
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ box: { gap: space.md } });
