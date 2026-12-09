/** Pick a person to link to an event; search, create new or import from the iPhone. */
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { useUndoStore } from '@/features/undo/undoStore';
import { space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { FormScreen } from '@/shared/ui/FormScreen';
import { TextField } from '@/shared/ui/TextField';

import { contactsAvailable } from './contacts';
import { PersonRow } from './PeopleScreen';
import type { EventTarget } from './repository';
import { useImportContact } from './useImportContact';

export function PeoplePickScreen({ target }: { target: EventTarget }) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const [query, setQuery] = useState('');
  const data = useData(['people', 'event_people'], ['people-pick', target.ref, query], async () => {
    const [all, linked] = await Promise.all([repos.people.list(query), repos.people.forTarget(target)]);
    const linkedIds = new Set(linked.map((p) => p.id));
    return all.filter((p) => !linkedIds.has(p.id));
  });
  const importContact = useImportContact();

  async function pick(personId: string) {
    pushUndo('Person verknüpft', await repos.people.link(target, personId));
    router.back();
  }

  async function createNamed() {
    const name = query.trim();
    if (name === '') return;
    const { id } = await repos.people.create({ name, emails: [], phones: [], role: null, notes: null });
    await pick(id);
  }

  return (
    <FormScreen>
      <Stack.Screen options={{ title: 'Person hinzufügen' }} />
      <TextField label="Suchen oder neuen Namen eingeben" value={query} onChangeText={setQuery} autoFocus />
      {query.trim() !== '' && (
        <Button
          label={`„${query.trim()}“ neu anlegen`}
          variant="secondary"
          onPress={() => void createNamed()}
        />
      )}
      {contactsAvailable && (
        <Button
          label="Aus iPhone-Kontakten"
          variant="secondary"
          onPress={() =>
            void importContact().then((id) => {
              if (id !== null) return pick(id);
              return undefined;
            })
          }
        />
      )}
      <View style={styles.list}>
        {(data.data ?? []).map((person) => (
          <PersonRow key={person.id} person={person} onPress={() => void pick(person.id)} />
        ))}
        {data.data !== undefined && data.data.length === 0 && query.trim() === '' && (
          <AppText muted>Noch keine weiteren Personen angelegt.</AppText>
        )}
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({ list: { gap: space.sm } });
