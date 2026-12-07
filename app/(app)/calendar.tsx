import { CalendarDays } from 'lucide-react-native';

import { formatLongDate } from '@/shared/utils/date';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Screen } from '@/shared/ui/Screen';

export default function CalendarScreen() {
  return (
    <Screen title="Kalender" subtitle={formatLongDate(new Date())}>
      <EmptyState
        icon={CalendarDays}
        title="Keine Termine"
        message="Deine Termine und deine iCloud-Kalender erscheinen hier in Tag-, Wochen- und Monatsansicht."
      />
    </Screen>
  );
}
