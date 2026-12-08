/**
 * Papierkorb (PROMPT.md §13.6): everything deleted in the last 30 days → restore or delete for
 * good (after a question). iCloud events come back from their snapshot – on the iPhone only.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { eventKitAvailable } from '@/features/ical/eventKit';
import { restoreIcloudEvent } from '@/features/ical/icloudTrash';
import { MainScreen } from '@/features/navigation/MainScreen';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, radius, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { ChoiceDialog } from '@/shared/ui/ChoiceDialog';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Trash } from '@/shared/ui/icons';
import { agoLabel } from '@/shared/utils/relativeTime';
import { useNow } from '@/shared/utils/useNow';

import { TRASH_DAYS, type TrashItem } from './repository';

export function TrashScreen() {
  const repos = useRepos();
  const now = useNow();
  const pushUndo = useUndoStore((s) => s.push);
  const items = useData(['events', 'inbox_items', 'trash_external'], ['trash'], () => repos.trash.list());
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<TrashItem | null>(null);

  const run = async (item: TrashItem, action: () => Promise<void>, failure: string) => {
    setBusy(item.id);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(`${failure}: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(null);
    }
  };

  const restore = (item: TrashItem) =>
    void run(
      item,
      async () => {
        if (item.kind === 'icloud') {
          await restoreIcloudEvent(repos, item.id);
        } else {
          pushUndo('Wiederhergestellt', await repos.trash.restore(item.kind, item.id));
        }
      },
      'Wiederherstellen hat nicht geklappt',
    );

  const list = items.data ?? [];
  return (
    <MainScreen title="Papierkorb" subtitle={`Gelöschtes der letzten ${TRASH_DAYS} Tage`}>
      {error !== null && <AppText style={{ color: colors.danger }}>{error}</AppText>}
      {items.data !== undefined && list.length === 0 && (
        <EmptyState
          icon={Trash}
          title="Papierkorb ist leer"
          message={`Gelöschte Termine und Inbox-Einträge bleiben hier ${TRASH_DAYS} Tage, dann verschwinden sie automatisch.`}
          action={
            <Button label="Zum Kalender" variant="secondary" onPress={() => router.navigate('/calendar')} />
          }
        />
      )}
      {list.length > 0 && (
        <View style={styles.card}>
          {list.map((item, index) => {
            const iphoneOnly = item.kind === 'icloud' && !eventKitAvailable;
            return (
              <View key={`${item.kind}:${item.id}`} style={[styles.row, index > 0 && styles.divider]}>
                <View style={styles.text}>
                  <AppText numberOfLines={2}>{item.title}</AppText>
                  <AppText variant="small" muted numberOfLines={2}>
                    {item.detail} · gelöscht {agoLabel(item.deletedAt, now.getTime())}
                  </AppText>
                  {iphoneOnly && (
                    <AppText variant="small" muted>
                      iCloud-Termine stellst du am iPhone wieder her.
                    </AppText>
                  )}
                </View>
                <View style={styles.actions}>
                  {!iphoneOnly && (
                    <Button
                      label="Wiederherstellen"
                      variant="secondary"
                      disabled={busy !== null}
                      onPress={() => restore(item)}
                    />
                  )}
                  <Button
                    label="Endgültig löschen"
                    variant="danger"
                    disabled={busy !== null}
                    onPress={() => setConfirm(item)}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}

      <ChoiceDialog
        visible={confirm !== null}
        title="Endgültig löschen?"
        message={
          confirm === null
            ? undefined
            : `„${confirm.title}“ wird auf allen Geräten gelöscht. Das lässt sich nicht rückgängig machen.`
        }
        choices={[{ value: 'purge', label: 'Endgültig löschen', variant: 'danger' }]}
        onCancel={() => setConfirm(null)}
        onChoose={() => {
          const item = confirm;
          setConfirm(null);
          if (item !== null) {
            void run(item, () => repos.trash.purge(item.kind, item.id), 'Löschen hat nicht geklappt');
          }
        }}
      />
    </MainScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  row: {
    padding: space.md,
    gap: space.sm,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  text: {
    gap: space.xs,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
});
