/** "Personen" on an existing event (PROMPT.md §7.12): linked people, add from a list, remove. */
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { useUndoStore } from '@/features/undo/undoStore';
import { space } from '@/shared/theme';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { IconButton } from '@/shared/ui/IconButton';
import { Close } from '@/shared/ui/icons';

import { PersonRow } from './PeopleScreen';
import type { EventTarget } from './repository';

export function LinkedPeople({ target }: { target: EventTarget }) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const people = useData(['people', 'event_people'], ['linked-people', target.type, target.ref], () =>
    repos.people.forTarget(target),
  );
  return (
    <Card title="Personen">
      {(people.data ?? []).map((person) => (
        <View key={person.id} style={styles.row}>
          <View style={styles.person}>
            <PersonRow
              person={person}
              onPress={() => router.push({ pathname: '/person/[id]', params: { id: person.id } })}
            />
          </View>
          <IconButton
            icon={Close}
            accessibilityLabel={`${person.name} entfernen`}
            onPress={() =>
              void repos.people.unlink(target, person.id).then((c) => pushUndo('Person entfernt', c))
            }
          />
        </View>
      ))}
      <Button
        label="Person hinzufügen"
        variant="secondary"
        onPress={() =>
          router.push({
            pathname: '/people-pick',
            params: { targetType: target.type, targetRef: target.ref },
          })
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  person: { flex: 1 },
});
