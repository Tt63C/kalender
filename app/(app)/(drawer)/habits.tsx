import { MainScreen } from '@/features/navigation/MainScreen';
import { EmptyState } from '@/shared/ui/EmptyState';
import { CircleCheck } from '@/shared/ui/icons';

export default function HabitsScreen() {
  return (
    <MainScreen title="Habits">
      <EmptyState
        icon={CircleCheck}
        title="Habits kommen in Phase 2"
        message="Hier verfolgst du bald deine Gewohnheiten mit Serien, Wochenzielen und Heatmap."
      />
    </MainScreen>
  );
}
