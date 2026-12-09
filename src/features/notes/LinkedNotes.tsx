/** Notes linked to an event, iCloud series or person, with "Notiz anlegen" (PROMPT.md §7.11). */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { space } from '@/shared/theme';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { useNow } from '@/shared/utils/useNow';

import { NoteRow } from './NoteRow';
import type { NoteTarget } from './repository';

export function LinkedNotes({ target, areaId }: { target: NoteTarget; areaId?: string | null }) {
  const repos = useRepos();
  const now = useNow().getTime();
  const notes = useData(['notes'], ['linked-notes', target.type, target.ref], () =>
    repos.notes.list({ target }),
  );
  return (
    <Card title="Notizen">
      {(notes.data ?? []).length > 0 && (
        <View style={styles.list}>
          {(notes.data ?? []).map((note) => (
            <NoteRow key={note.id} note={note} now={now} />
          ))}
        </View>
      )}
      <Button
        label="Notiz anlegen"
        variant="secondary"
        onPress={() =>
          router.push({
            pathname: '/note/[id]',
            params: {
              id: 'new',
              targetType: target.type,
              targetRef: target.ref,
              ...(areaId !== undefined && areaId !== null ? { areaId } : {}),
            },
          })
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({ list: { gap: space.sm } });
