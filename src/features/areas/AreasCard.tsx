/** Settings: all areas, sortable with up/down (also on the PC), tap to edit, archived ones last. */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { IconButton } from '@/shared/ui/IconButton';
import { ChevronDown, ChevronUp } from '@/shared/ui/icons';

import { SCOPE_LABELS } from './labels';
import { moved } from './order';

export function AreasCard() {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const [error, setError] = useState<string | null>(null);
  const areas = useData(['areas'], ['areas', 'all'], () => repos.areas.list({ includeArchived: true }));

  const list = areas.data ?? [];
  const active = list.filter((a) => !a.archived);
  const archived = list.filter((a) => a.archived);

  const move = (id: string, step: -1 | 1) => {
    setError(null);
    const order = moved(
      active.map((a) => a.id),
      id,
      step,
    );
    repos.areas
      .reorder([...order, ...archived.map((a) => a.id)])
      .then((changes) => pushUndo('Reihenfolge geändert', changes))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  };

  return (
    <Card title="Bereiche">
      {[...active, ...archived].map((area) => {
        const index = active.indexOf(area);
        return (
          <View key={area.id} style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${area.name} bearbeiten`}
              onPress={() => router.push({ pathname: '/area-edit', params: { id: area.id } })}
              style={({ pressed }) => [styles.name, pressed && styles.pressed]}
            >
              <View style={[styles.dot, { backgroundColor: area.color }]} />
              <View style={styles.text}>
                <AppText numberOfLines={1}>{area.name}</AppText>
                <AppText variant="small" muted>
                  {SCOPE_LABELS[area.scope]}
                  {area.archived ? ' · archiviert' : ''}
                </AppText>
              </View>
            </Pressable>
            {!area.archived && (
              <>
                <IconButton
                  icon={ChevronUp}
                  accessibilityLabel={`${area.name} nach oben`}
                  disabled={index === 0}
                  onPress={() => move(area.id, -1)}
                />
                <IconButton
                  icon={ChevronDown}
                  accessibilityLabel={`${area.name} nach unten`}
                  disabled={index === active.length - 1}
                  onPress={() => move(area.id, 1)}
                />
              </>
            )}
          </View>
        );
      })}
      <Button label="Bereich hinzufügen" variant="secondary" onPress={() => router.push('/area-edit')} />
      {error !== null && <AppText style={{ color: colors.danger }}>{error}</AppText>}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  name: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touchTarget,
  },
  pressed: {
    opacity: 0.7,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  text: {
    flex: 1,
  },
});
