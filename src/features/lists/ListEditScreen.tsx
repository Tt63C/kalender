/** Create, rename or delete a list (PROMPT.md §7.10). "Aufgaben" can be renamed but not deleted. */
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { AttachmentsCard } from '@/features/attachments/AttachmentsCard';
import { useUndoStore } from '@/features/undo/undoStore';
import { LIST_KINDS } from '@/shared/models/enums';
import { colors } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { FormScreen } from '@/shared/ui/FormScreen';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { TextField } from '@/shared/ui/TextField';

import { KIND_LABELS } from './labels';
import { LIST_TITLE_MAX, taskListId, type List, type ListKind } from './repository';

export function ListEditScreen({ listId, areaId }: { listId?: string; areaId?: string }) {
  const repos = useRepos();
  const existing = useData(['lists'], ['list', listId], () =>
    listId === undefined ? Promise.resolve(null) : repos.lists.get(listId),
  );
  const title = listId === undefined ? 'Neue Liste' : 'Liste bearbeiten';
  if (listId !== undefined && existing.data === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        {existing.error !== null ? (
          <AppText>Die Liste konnte nicht geladen werden.</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </FormScreen>
    );
  }
  const list = existing.data ?? null;
  if (
    (listId !== undefined && (list === null || list.deleted_at !== null)) ||
    (listId === undefined && areaId === undefined)
  ) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        <AppText>Diese Liste gibt es nicht mehr.</AppText>
      </FormScreen>
    );
  }
  return (
    <ListForm key={list?.id ?? 'new'} list={list} areaId={list?.area_id ?? areaId ?? ''} title={title} />
  );
}

function ListForm({ list, areaId, title }: { list: List | null; areaId: string; title: string }) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const [name, setName] = useState(list?.title ?? '');
  const [kind, setKind] = useState<ListKind>(list?.kind ?? 'checklist');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isTaskList = list !== null && list.id === taskListId(repos.ctx.store.userId, list.area_id);

  async function save() {
    if (name.trim() === '') {
      setError('Bitte gib einen Namen ein.');
      return;
    }
    setSaving(true);
    try {
      if (list === null) await repos.lists.create(areaId, name, kind);
      else pushUndo('Liste geändert', await repos.lists.update(list.id, { title: name, kind }));
      router.back();
    } catch {
      setError('Speichern hat nicht geklappt. Bitte versuche es noch einmal.');
      setSaving(false);
    }
  }

  async function remove() {
    if (list === null) return;
    pushUndo('Liste gelöscht', await repos.lists.remove(list.id));
    router.back();
  }

  return (
    <FormScreen>
      <Stack.Screen options={{ title }} />
      <TextField
        label="Name"
        value={name}
        onChangeText={(v) => {
          setName(v);
          setError(null);
        }}
        error={error}
        maxLength={LIST_TITLE_MAX}
        autoFocus={list === null}
        placeholder="z. B. Einkauf oder Equipment"
      />
      <SegmentedControl
        accessibilityLabel="Art der Liste"
        options={LIST_KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] }))}
        value={kind}
        onChange={setKind}
      />
      <AppText variant="small" muted>
        {kind === 'checklist'
          ? 'Punkte zum Abhaken, Erledigtes wird eingeklappt.'
          : 'Einfache Aufzählung ohne Haken.'}
      </AppText>
      <Button label="Speichern" loading={saving} onPress={() => void save()} />
      {list !== null && <AttachmentsCard owner={{ type: 'list', ref: list.id }} />}
      {list !== null && !isTaskList && (
        <Button label="Liste löschen" variant="secondary" onPress={() => void remove()} />
      )}
    </FormScreen>
  );
}
