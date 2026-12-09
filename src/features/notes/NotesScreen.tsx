/** Notes (PROMPT.md §7.11): all notes, last edited first, filtered by mode and a search field. */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { matchesMode } from '@/features/areas/mode';
import { useModeStore } from '@/features/areas/modeStore';
import { MainScreen } from '@/features/navigation/MainScreen';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { IconButton } from '@/shared/ui/IconButton';
import { Plus, StickyNote } from '@/shared/ui/icons';
import { TextField } from '@/shared/ui/TextField';
import { useNow } from '@/shared/utils/useNow';

import { NoteRow } from './NoteRow';

export function NotesScreen() {
  const repos = useRepos();
  const mode = useModeStore((s) => s.mode);
  const now = useNow().getTime();
  const [query, setQuery] = useState('');
  const data = useData(['notes', 'areas'], ['notes', query], async () => {
    const [notes, areas] = await Promise.all([
      repos.notes.list({ text: query }),
      repos.areas.list({ includeArchived: true }),
    ]);
    return { notes, areas };
  });
  const areas = new Map((data.data?.areas ?? []).map((a) => [a.id, a]));
  // Notes without an area show in every mode.
  const notes = (data.data?.notes ?? []).filter(
    (n) => n.area_id === null || matchesMode(areas.get(n.area_id)?.scope ?? null, mode),
  );
  const newNote = () => router.push({ pathname: '/note/[id]', params: { id: 'new' } });

  return (
    <MainScreen
      title="Notizen"
      headerActions={<IconButton icon={Plus} accessibilityLabel="Neue Notiz" onPress={newNote} />}
    >
      <TextField
        label="Notizen durchsuchen"
        value={query}
        onChangeText={setQuery}
        placeholder="Suchbegriff"
      />
      {data.data === undefined ? (
        data.error !== null ? (
          <AppText style={styles.error}>Notizen konnten nicht geladen werden.</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )
      ) : notes.length === 0 ? (
        query.trim() !== '' ? (
          <AppText muted>Keine Notiz enthält „{query.trim()}“.</AppText>
        ) : (
          <EmptyState
            icon={StickyNote}
            title="Noch keine Notizen"
            message="Schreib Ideen, Briefings oder Drehpläne in Markdown, auf Wunsch mit Bereich, Termin oder Person verknüpft."
            action={<Button label="Notiz schreiben" onPress={newNote} />}
          />
        )
      ) : (
        <View style={styles.list}>
          {notes.map((note) => (
            <NoteRow
              key={note.id}
              note={note}
              areaColor={note.area_id === null ? undefined : areas.get(note.area_id)?.color}
              now={now}
            />
          ))}
        </View>
      )}
    </MainScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  error: { color: colors.danger },
});
