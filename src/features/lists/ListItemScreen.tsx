/** Edit one list item (PROMPT.md §7.10): text, due date, done, delete. */
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { MiniMonth } from '@/features/calendar/ui/MiniMonth';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Chip } from '@/shared/ui/Chip';
import { FormScreen } from '@/shared/ui/FormScreen';
import { TextField } from '@/shared/ui/TextField';
import { ToggleRow } from '@/shared/ui/ToggleRow';
import { addDays, today, type Day } from '@/shared/utils/wallTime';

import { dueLabel } from './labels';
import { ITEM_TEXT_MAX, type ListItem } from './repository';

export function ListItemScreen({ itemId }: { itemId: string }) {
  const repos = useRepos();
  const item = useData(['list_items'], ['list-item', itemId], () => repos.lists.getItem(itemId));
  if (item.data === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'Punkt' }} />
        {item.error !== null ? (
          <AppText>Der Punkt konnte nicht geladen werden.</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </FormScreen>
    );
  }
  if (item.data === null || item.data.deleted_at !== null) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'Punkt' }} />
        <AppText>Diesen Punkt gibt es nicht mehr.</AppText>
      </FormScreen>
    );
  }
  return <ItemForm key={item.data.id} item={item.data} />;
}

function ItemForm({ item }: { item: ListItem }) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const todayDay = today();
  const [text, setText] = useState(item.text);
  const [due, setDue] = useState<Day | null>(item.due_date);
  const [done, setDone] = useState(item.done);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (text.trim() === '') {
      setError('Bitte gib einen Text ein.');
      return;
    }
    setSaving(true);
    try {
      pushUndo('Punkt geändert', await repos.lists.updateItem(item.id, { text, due_date: due, done }));
      router.back();
    } catch {
      setError('Speichern hat nicht geklappt. Bitte versuche es noch einmal.');
      setSaving(false);
    }
  }

  async function remove() {
    pushUndo('Punkt gelöscht', await repos.lists.removeItem(item.id));
    router.back();
  }

  const quick: { label: string; day: Day | null }[] = [
    { label: 'Keine', day: null },
    { label: 'Heute', day: todayDay },
    { label: 'Morgen', day: addDays(todayDay, 1) },
    { label: 'In einer Woche', day: addDays(todayDay, 7) },
  ];

  return (
    <FormScreen>
      <Stack.Screen options={{ title: 'Punkt bearbeiten' }} />
      <TextField
        label="Text"
        value={text}
        onChangeText={(v) => {
          setText(v);
          setError(null);
        }}
        error={error}
        multiline
        maxLength={ITEM_TEXT_MAX}
      />
      <Card title="Fällig">
        <View style={styles.chips}>
          {quick.map((q) => (
            <Chip
              key={q.label}
              label={q.label}
              selected={due === q.day}
              onPress={() => {
                setDue(q.day);
                setPicking(false);
              }}
            />
          ))}
          <Chip label="Datum…" selected={picking} onPress={() => setPicking((p) => !p)} />
        </View>
        {due !== null && (
          <AppText variant="label" muted>
            {dueLabel(due, todayDay).text}
          </AppText>
        )}
        {picking && (
          <MiniMonth
            value={due ?? todayDay}
            onChange={(d) => {
              setDue(d);
              setPicking(false);
            }}
          />
        )}
      </Card>
      <ToggleRow label="Erledigt" value={done} onChange={setDone} />
      <Button label="Speichern" loading={saving} onPress={() => void save()} />
      <Button label="Punkt löschen" variant="secondary" onPress={() => void remove()} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
