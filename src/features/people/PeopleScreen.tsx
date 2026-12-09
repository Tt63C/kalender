/** People (PROMPT.md §7.12): everyone, by name, with search, "Neue Person" and import from the iPhone. */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { MainScreen } from '@/features/navigation/MainScreen';
import { colors, radius, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { IconButton } from '@/shared/ui/IconButton';
import { Contact, Plus } from '@/shared/ui/icons';
import { TextField } from '@/shared/ui/TextField';

import { contactsAvailable } from './contacts';
import type { Person } from './repository';
import { useImportContact } from './useImportContact';

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return letters.map((p) => p?.[0]?.toUpperCase() ?? '').join('') || '?';
}

export function PersonRow({ person, onPress }: { person: Person; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.avatar}>
        <AppText variant="label" style={styles.avatarText}>
          {initials(person.name)}
        </AppText>
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {person.name}
        </AppText>
        {person.role !== null && (
          <AppText variant="small" muted numberOfLines={1}>
            {person.role}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

export function PeopleScreen() {
  const repos = useRepos();
  const [query, setQuery] = useState('');
  const people = useData(['people'], ['people', query], () => repos.people.list(query));
  const importContact = useImportContact();
  const open = (id: string) => router.push({ pathname: '/person/[id]', params: { id } });
  const add = () => router.push('/person-edit');

  async function runImport() {
    const id = await importContact();
    if (id !== null) open(id);
  }

  return (
    <MainScreen
      title="Personen"
      headerActions={<IconButton icon={Plus} accessibilityLabel="Neue Person" onPress={add} />}
    >
      <TextField
        label="Personen durchsuchen"
        value={query}
        onChangeText={setQuery}
        placeholder="Name oder Rolle"
      />
      {contactsAvailable && (
        <Button
          label="Aus iPhone-Kontakten hinzufügen"
          variant="secondary"
          onPress={() => void runImport()}
        />
      )}
      {people.data === undefined ? (
        people.error !== null ? (
          <AppText style={styles.error}>Personen konnten nicht geladen werden.</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )
      ) : people.data.length === 0 ? (
        query.trim() !== '' ? (
          <AppText muted>Niemand passt zu „{query.trim()}“.</AppText>
        ) : (
          <EmptyState
            icon={Contact}
            title="Noch keine Personen"
            message="Lege Kunden, Crew oder Freunde an und verknüpfe sie mit Terminen. Anrufen, Mail und WhatsApp gehen dann mit einem Tipp."
            action={<Button label="Person anlegen" onPress={add} />}
          />
        )
      ) : (
        <View style={styles.list}>
          {people.data.map((person) => (
            <PersonRow key={person.id} person={person} onPress={() => open(person.id)} />
          ))}
        </View>
      )}
    </MainScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  pressed: { opacity: 0.7 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
  },
  avatarText: { color: colors.accent },
  text: { flex: 1, gap: 2 },
  error: { color: colors.danger },
});
