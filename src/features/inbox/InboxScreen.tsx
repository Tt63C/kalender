/**
 * Inbox (PROMPT.md §13.2, Phase 1): swipe right → assign area, swipe left → delete (with undo),
 * tap → convert into an appointment. On the desktop PWA the same actions are buttons on the row.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import type { Area } from '@/features/areas/repository';
import { MainScreen } from '@/features/navigation/MainScreen';
import { useIsDesktop } from '@/features/navigation/useIsDesktop';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { IconButton } from '@/shared/ui/IconButton';
import { FolderOpen, Inbox, Trash } from '@/shared/ui/icons';
import { useNow } from '@/shared/utils/useNow';

import type { InboxItem } from './repository';

const relative = new Intl.RelativeTimeFormat('de-DE', { numeric: 'auto' });

function ageLabel(createdAt: string, now: number): string {
  const minutes = Math.round((Date.parse(createdAt) - now) / 60000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, 'hour');
  return relative.format(Math.round(hours / 24), 'day');
}

function AreaChips({
  areas,
  selected,
  onPick,
}: {
  areas: Area[];
  selected: string | null;
  onPick: (id: string | null) => void;
}) {
  return (
    <View style={styles.chips}>
      {areas.map((area) => (
        <Pressable
          key={area.id}
          accessibilityRole="button"
          accessibilityState={{ selected: area.id === selected }}
          onPress={() => onPick(area.id === selected ? null : area.id)}
          style={[styles.chip, area.id === selected && { borderColor: area.color }]}
        >
          <View style={[styles.dot, { backgroundColor: area.color }]} />
          <AppText variant="small">{area.name}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

function InboxRow({
  item,
  area,
  areas,
  desktop,
}: {
  item: InboxItem;
  area: Area | undefined;
  areas: Area[];
  desktop: boolean;
}) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const [picking, setPicking] = useState(false);
  const now = useNow().getTime();

  async function remove() {
    pushUndo('Gelöscht', await repos.inbox.remove(item.id));
  }
  async function assign(areaId: string | null) {
    setPicking(false);
    pushUndo('Bereich zugewiesen', await repos.inbox.assignArea(item.id, areaId));
  }
  const convert = () =>
    router.push({
      pathname: '/event/new',
      params: {
        title: item.text,
        inboxId: item.id,
        ...(item.area_id !== null ? { areaId: item.area_id } : {}),
      },
    });

  const content = (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Öffnet die Umwandlung in einen Termin"
      onPress={convert}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowText}>
        <AppText>{item.text}</AppText>
        <View style={styles.meta}>
          {area !== undefined && (
            <>
              <View style={[styles.dot, { backgroundColor: area.color }]} />
              <AppText variant="caption" muted>
                {area.name} ·
              </AppText>
            </>
          )}
          <AppText variant="caption" muted>
            {ageLabel(item.created_at, now)}
          </AppText>
        </View>
      </View>
      {desktop && (
        <View style={styles.rowActions}>
          <IconButton
            icon={FolderOpen}
            accessibilityLabel="Bereich zuweisen"
            onPress={() => setPicking((p) => !p)}
          />
          <IconButton icon={Trash} accessibilityLabel="Löschen" onPress={() => void remove()} />
        </View>
      )}
    </Pressable>
  );

  return (
    <View style={styles.card}>
      {desktop ? (
        content
      ) : (
        <ReanimatedSwipeable
          friction={2}
          leftThreshold={80}
          rightThreshold={80}
          renderLeftActions={(_p, _t, methods) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                methods.close();
                setPicking(true);
              }}
              style={[styles.action, styles.actionArea]}
            >
              <FolderOpen color={colors.onAccent} size={20} />
              <AppText variant="small" style={styles.actionLabel}>
                Bereich
              </AppText>
            </Pressable>
          )}
          renderRightActions={(_p, _t, methods) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                methods.close();
                void remove();
              }}
              style={[styles.action, styles.actionDelete]}
            >
              <Trash color={colors.onAccent} size={20} />
              <AppText variant="small" style={styles.actionLabel}>
                Löschen
              </AppText>
            </Pressable>
          )}
        >
          {content}
        </ReanimatedSwipeable>
      )}
      {picking && <AreaChips areas={areas} selected={item.area_id} onPick={(id) => void assign(id)} />}
    </View>
  );
}

export function InboxScreen() {
  const repos = useRepos();
  const desktop = useIsDesktop();
  const items = useData(['inbox_items'], ['inbox'], () => repos.inbox.listOpen());
  const areas = useData(['areas'], ['areas'], () => repos.areas.list());
  const areaById = new Map((areas.data ?? []).map((a) => [a.id, a]));

  return (
    <MainScreen title="Inbox" subtitle={desktop ? undefined : 'Nach rechts: Bereich · Nach links: Löschen'}>
      {items.error !== null && (
        <AppText style={styles.error}>Die Inbox konnte nicht geladen werden. {items.error.message}</AppText>
      )}
      {items.data !== undefined && items.data.length === 0 && (
        <EmptyState
          icon={Inbox}
          title="Die Inbox ist leer"
          message="Halte Ideen und Aufgaben mit dem Plus-Button fest und sortiere sie später ein."
          action={<Button label="Etwas erfassen" onPress={() => router.push('/capture')} />}
        />
      )}
      {(items.data ?? []).map((item) => (
        <InboxRow
          key={item.id}
          item={item}
          area={item.area_id === null ? undefined : areaById.get(item.area_id)}
          areas={areas.data ?? []}
          desktop={desktop}
        />
      ))}
    </MainScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  row: {
    minHeight: touchTarget + space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    padding: space.md,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.8,
  },
  rowText: {
    flex: 1,
    gap: space.xs,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  rowActions: {
    flexDirection: 'row',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  action: {
    width: 96,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  actionArea: {
    backgroundColor: colors.accent,
  },
  actionDelete: {
    backgroundColor: colors.danger,
  },
  actionLabel: {
    color: colors.onAccent,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    padding: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  chip: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.line,
  },
  error: {
    color: colors.danger,
  },
});
