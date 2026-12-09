/** "Verknüpft mit …" for a note linked to an event, iCloud series or person. */
import { StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { CalendarDays, Users } from '@/shared/ui/icons';

import type { NoteTarget } from './repository';

const KIND_LABELS: Record<NoteTarget['type'], string> = {
  event: 'Termin',
  external_event: 'iCloud-Termin',
  person: 'Person',
};

export function TargetLabel({ target }: { target: NoteTarget }) {
  const repos = useRepos();
  const name = useData(['events', 'people'], ['note-target', target.type, target.ref], async () => {
    if (target.type === 'event') return (await repos.events.get(target.ref))?.title ?? null;
    if (target.type === 'person') return (await repos.ctx.store.get('people', target.ref))?.name ?? null;
    return null;
  });
  const label = name.data !== undefined && name.data !== null && name.data !== '' ? name.data : null;
  return (
    <View style={styles.row}>
      {target.type === 'person' ? (
        <Users color={colors.textMuted} size={14} />
      ) : (
        <CalendarDays color={colors.textMuted} size={14} />
      )}
      <AppText variant="label" muted numberOfLines={1}>
        {label === null ? KIND_LABELS[target.type] : `${KIND_LABELS[target.type]} · ${label}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: space.xs } });
