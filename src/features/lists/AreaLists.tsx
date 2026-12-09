/** Area tab "Listen" (PROMPT.md §7.1, §7.10): the area's lists, "Aufgaben" first, plus "Neue Liste". */
import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { useNow } from '@/shared/utils/useNow';
import { today } from '@/shared/utils/wallTime';

import { ListCard } from './ListCard';

export function AreaLists({ areaId, color }: { areaId: string; color: string }) {
  const repos = useRepos();
  const todayDay = today(useNow());
  const data = useData(['lists', 'list_items'], ['area-lists', areaId], async () => {
    const lists = await repos.lists.forArea(areaId);
    const items = await repos.lists.itemsByList(lists.map((l) => l.id));
    return { lists, items: Object.fromEntries(items) };
  });

  // Areas created before Phase 2 get their "Aufgaben" list when the tab is first opened.
  useEffect(() => {
    void repos.lists.ensureTaskList(areaId);
  }, [repos, areaId]);

  if (data.data === undefined) {
    return data.error !== null ? (
      <AppText style={styles.error}>Listen konnten nicht geladen werden.</AppText>
    ) : (
      <ActivityIndicator color={colors.accent} />
    );
  }
  return (
    <View style={styles.container}>
      {data.data.lists.map((list) => (
        <ListCard
          key={list.id}
          list={list}
          items={data.data?.items[list.id] ?? []}
          color={color}
          today={todayDay}
        />
      ))}
      <Button
        label="Neue Liste"
        variant="secondary"
        onPress={() => router.push({ pathname: '/list-edit', params: { areaId } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.md },
  error: { color: colors.danger },
});
