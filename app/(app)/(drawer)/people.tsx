import { MainScreen } from '@/features/navigation/MainScreen';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Contact } from '@/shared/ui/icons';

export default function PeopleScreen() {
  return (
    <MainScreen title="Personen">
      <EmptyState
        icon={Contact}
        title="Personen kommen in Phase 2"
        message="Hier verwaltest du bald Kontakte, die du mit Terminen verknüpfst."
      />
    </MainScreen>
  );
}
