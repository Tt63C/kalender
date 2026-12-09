import { router } from 'expo-router';
import { useMemo } from 'react';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { useModeStore } from '@/features/areas/modeStore';
import { AgendaList } from '@/features/calendar/ui/AgendaList';
import { openNewEvent } from '@/features/calendar/ui/openItem';
import { CheckinCard } from '@/features/checkin/CheckinCard';
import { SlateCard } from '@/features/film/SlateCard';
import { DueCard } from '@/features/lists/DueCard';
import { useCalendarItems } from '@/features/calendar/useCalendarItems';
import { MainScreen } from '@/features/navigation/MainScreen';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { AppText } from '@/shared/ui/AppText';
import { EmptyState } from '@/shared/ui/EmptyState';
import { CalendarCheck } from '@/shared/ui/icons';
import { greetingFor } from '@/shared/utils/date';
import { useNow } from '@/shared/utils/useNow';
import { addDays, timecodeDate, today } from '@/shared/utils/wallTime';

/** "Heute": today and tomorrow at a glance. The morning hub follows in Phase 3. */
export default function TodayScreen() {
  const repos = useRepos();
  const now = useNow();
  const mode = useModeStore((s) => s.mode);
  const todayDay = today(now);
  const days = useMemo(() => [todayDay, addDays(todayDay, 1)], [todayDay]);
  const { items } = useCalendarItems(days, mode);
  const inboxCount = useData(
    ['inbox_items'],
    ['inbox-count'],
    async () => (await repos.inbox.listOpen()).length,
  );

  return (
    <MainScreen title={greetingFor(now)} eyebrow={timecodeDate(todayDay)}>
      <SlateCard items={items} now={now} />
      <AgendaList
        days={days}
        items={items}
        empty={
          <EmptyState
            icon={CalendarCheck}
            title="Heute und morgen ist nichts geplant"
            message="Lege einen Termin an oder sieh dir die Woche im Kalender an."
            action={<Button label="Termin anlegen" onPress={() => openNewEvent()} />}
          />
        }
      />
      <DueCard day={todayDay} />
      <CheckinCard day={todayDay} now={now} />
      {inboxCount.data !== undefined && inboxCount.data > 0 && (
        <Card title="Inbox">
          <AppText>
            {inboxCount.data === 1 ? '1 Eintrag wartet' : `${inboxCount.data} Einträge warten`} aufs
            Einsortieren.
          </AppText>
          <Button label="Zur Inbox" variant="secondary" onPress={() => router.navigate('/inbox')} />
        </Card>
      )}
    </MainScreen>
  );
}
