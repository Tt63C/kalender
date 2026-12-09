/** Area tab "Notizen & Dateien" (PROMPT.md §7.1): the area's notes. */
import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { AttachmentsCard } from '@/features/attachments/AttachmentsCard';
import { colors, space } from '@/shared/theme';
import { Button } from '@/shared/ui/Button';
import { useNow } from '@/shared/utils/useNow';

import { NoteRow } from './NoteRow';

export function AreaNotes({ areaId }: { areaId: string }) {
  const repos = useRepos();
  const now = useNow().getTime();
  const notes = useData(['notes'], ['area-notes', areaId], () => repos.notes.list({ areaId }));
  if (notes.data === undefined) return <ActivityIndicator color={colors.accent} />;
  return (
    <View style={styles.list}>
      {notes.data.map((note) => (
        <NoteRow key={note.id} note={note} now={now} />
      ))}
      <Button
        label="Notiz anlegen"
        variant="secondary"
        onPress={() => router.push({ pathname: '/note/[id]', params: { id: 'new', areaId } })}
      />
      <AttachmentsCard owner={{ type: 'area', ref: areaId }} />
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: space.sm } });
