import { MainScreen } from '@/features/navigation/MainScreen';
import { EmptyState } from '@/shared/ui/EmptyState';
import { StickyNote } from '@/shared/ui/icons';

export default function NotesScreen() {
  return (
    <MainScreen title="Notizen">
      <EmptyState
        icon={StickyNote}
        title="Notizen kommen in Phase 2"
        message="Hier schreibst du bald Markdown-Notizen zu Bereichen, Terminen und Personen."
      />
    </MainScreen>
  );
}
