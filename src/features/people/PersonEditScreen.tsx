/** Create or edit a person (PROMPT.md §7.12): name, role, emails and phones (one per line), note. */
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { FormScreen } from '@/shared/ui/FormScreen';
import { TextField } from '@/shared/ui/TextField';

import { mailUrl, splitLines } from './actions';
import type { Person } from './repository';

export function PersonEditScreen({ personId }: { personId: string | undefined }) {
  const repos = useRepos();
  const existing = useData(['people'], ['person', personId], () =>
    personId === undefined ? Promise.resolve(null) : repos.people.get(personId),
  );
  const title = personId === undefined ? 'Neue Person' : 'Person bearbeiten';
  if (personId !== undefined && existing.data === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        {existing.error !== null ? (
          <AppText>Die Person konnte nicht geladen werden.</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </FormScreen>
    );
  }
  const person = existing.data ?? null;
  if (personId !== undefined && (person === null || person.deleted_at !== null)) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        <AppText>Diese Person gibt es nicht mehr.</AppText>
      </FormScreen>
    );
  }
  return <PersonForm key={person?.id ?? 'new'} person={person} title={title} />;
}

function PersonForm({ person, title }: { person: Person | null; title: string }) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const [name, setName] = useState(person?.name ?? '');
  const [role, setRole] = useState(person?.role ?? '');
  const [emails, setEmails] = useState((person?.emails ?? []).join('\n'));
  const [phones, setPhones] = useState((person?.phones ?? []).join('\n'));
  const [notes, setNotes] = useState(person?.notes ?? '');
  const [error, setError] = useState<{ field: 'name' | 'emails' | 'save'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (name.trim() === '') {
      setError({ field: 'name', text: 'Bitte gib einen Namen ein.' });
      return;
    }
    const emailList = splitLines(emails);
    const invalid = emailList.find((e) => mailUrl(e) === null);
    if (invalid !== undefined) {
      setError({ field: 'emails', text: `„${invalid}“ ist keine E-Mail-Adresse.` });
      return;
    }
    setSaving(true);
    const input = { name, role, emails: emailList, phones: splitLines(phones), notes };
    try {
      if (person === null) {
        const { id } = await repos.people.create(input);
        router.replace({ pathname: '/person/[id]', params: { id } });
      } else {
        pushUndo('Person geändert', await repos.people.update(person.id, input));
        router.back();
      }
    } catch {
      setError({ field: 'save', text: 'Speichern hat nicht geklappt. Bitte versuche es noch einmal.' });
      setSaving(false);
    }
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
        error={error?.field === 'name' ? error.text : null}
        autoFocus={person === null}
        maxLength={200}
        textContentType="name"
      />
      <TextField
        label="Rolle (optional)"
        value={role}
        onChangeText={setRole}
        placeholder="z. B. Kunde, Kamera, Regie"
        maxLength={200}
      />
      <TextField
        label="E-Mail-Adressen (eine pro Zeile)"
        value={emails}
        onChangeText={(v) => {
          setEmails(v);
          setError(null);
        }}
        error={error?.field === 'emails' ? error.text : null}
        multiline
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <TextField
        label="Telefonnummern (eine pro Zeile)"
        value={phones}
        onChangeText={setPhones}
        multiline
        keyboardType="phone-pad"
      />
      <TextField label="Notiz (optional)" value={notes} onChangeText={setNotes} multiline maxLength={5000} />
      {error?.field === 'save' && <AppText style={{ color: colors.danger }}>{error.text}</AppText>}
      <Button label="Speichern" loading={saving} onPress={() => void save()} />
    </FormScreen>
  );
}
