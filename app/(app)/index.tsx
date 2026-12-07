import { router } from 'expo-router';
import { CalendarCheck } from 'lucide-react-native';

import { formatLongDate, greetingFor } from '@/shared/utils/date';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Screen } from '@/shared/ui/Screen';

export default function TodayScreen() {
  const now = new Date();
  return (
    <Screen title={greetingFor(now)} subtitle={formatLongDate(now)}>
      <EmptyState
        icon={CalendarCheck}
        title="Heute ist noch nichts geplant"
        message="Hier siehst du jeden Morgen deine Termine, das Wetter und deine Habits auf einen Blick."
        action={<Button label="Zum Kalender" onPress={() => router.navigate('/calendar')} />}
      />
    </Screen>
  );
}
