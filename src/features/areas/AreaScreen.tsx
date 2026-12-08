/** Area page (PROMPT.md §7.1): tabs Termine · Listen · Notizen & Dateien · Habits. */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { AgendaList } from '@/features/calendar/ui/AgendaList';
import { openNewEvent } from '@/features/calendar/ui/openItem';
import { useCalendarItems } from '@/features/calendar/useCalendarItems';
import { MainScreen } from '@/features/navigation/MainScreen';
import { colors } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { IconButton } from '@/shared/ui/IconButton';
import { CalendarDays, ListTodo, Pencil, StickyNote, CircleCheck } from '@/shared/ui/icons';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { addDays, today } from '@/shared/utils/wallTime';

import { SCOPE_LABELS } from './labels';

const TABS = [
  { value: 'events', label: 'Termine' },
  { value: 'lists', label: 'Listen' },
  { value: 'notes', label: 'Notizen & Dateien' },
  { value: 'habits', label: 'Habits' },
] as const;
type Tab = (typeof TABS)[number]['value'];

const AREA_AGENDA_DAYS = 90;

export function AreaScreen({ areaId }: { areaId: string }) {
  const repos = useRepos();
  const [tab, setTab] = useState<Tab>('events');
  const area = useData(['areas'], ['area', areaId], () => repos.areas.get(areaId));
  const [start] = useState(() => today());
  const days = useMemo(() => Array.from({ length: AREA_AGENDA_DAYS }, (_, i) => addDays(start, i)), [start]);
  const { items } = useCalendarItems(days, 'all', areaId);

  if (area.data === null || area.data?.deleted_at) {
    return (
      <MainScreen title="Bereich">
        <EmptyState
          icon={CalendarDays}
          title="Bereich nicht gefunden"
          message="Dieser Bereich wurde gelöscht."
        />
      </MainScreen>
    );
  }

  const data = area.data;
  return (
    <MainScreen
      title={data?.name ?? ''}
      subtitle={
        data === undefined ? undefined : `${SCOPE_LABELS[data.scope]}${data.archived ? ' · archiviert' : ''}`
      }
      headerActions={
        <IconButton
          icon={Pencil}
          accessibilityLabel="Bereich bearbeiten"
          onPress={() => router.push({ pathname: '/area-edit', params: { id: areaId } })}
        />
      }
      toolbar={
        <SegmentedControl accessibilityLabel="Bereichsinhalt" options={TABS} value={tab} onChange={setTab} />
      }
      onPlus={tab === 'events' ? () => openNewEvent({ areaId }) : undefined}
    >
      {tab === 'events' && (
        <>
          <AppText variant="small" muted>
            Die nächsten {AREA_AGENDA_DAYS} Tage
          </AppText>
          <AgendaList
            days={days}
            items={items}
            empty={
              <EmptyState
                icon={CalendarDays}
                title="Keine Termine"
                message="In diesem Bereich ist in nächster Zeit nichts geplant."
                action={<Button label="Termin anlegen" onPress={() => openNewEvent({ areaId })} />}
              />
            }
          />
        </>
      )}
      {tab === 'lists' && (
        <EmptyState
          icon={ListTodo}
          title="Listen kommen in Phase 2"
          message="Checklisten und Aufgaben pro Bereich folgen bald."
        />
      )}
      {tab === 'notes' && (
        <EmptyState
          icon={StickyNote}
          title="Notizen und Dateien kommen in Phase 2"
          message="Markdown-Notizen und Anhänge pro Bereich folgen bald."
        />
      )}
      {tab === 'habits' && (
        <EmptyState
          icon={CircleCheck}
          title="Habits kommen in Phase 2"
          message="Gewohnheiten mit Serien pro Bereich folgen bald."
        />
      )}
      {area.error !== null && <AppText style={styles.error}>{area.error.message}</AppText>}
    </MainScreen>
  );
}

const styles = StyleSheet.create({
  error: {
    color: colors.danger,
  },
});
