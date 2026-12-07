import { LayoutGrid } from 'lucide-react-native';

import { EmptyState } from '@/shared/ui/EmptyState';
import { Screen } from '@/shared/ui/Screen';

export default function AreasScreen() {
  return (
    <Screen title="Bereiche" subtitle="Arbeit, Privat und alles dazwischen">
      <EmptyState
        icon={LayoutGrid}
        title="Noch keine Bereiche"
        message="Bereiche bündeln Termine, Listen, Notizen und Habits – jeder mit eigener Farbe."
      />
    </Screen>
  );
}
