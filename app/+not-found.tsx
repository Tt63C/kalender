import { router } from 'expo-router';
import { CircleHelp } from 'lucide-react-native';

import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Screen } from '@/shared/ui/Screen';

export default function NotFoundScreen() {
  return (
    <Screen title="Seite nicht gefunden">
      <EmptyState
        icon={CircleHelp}
        title="Diese Seite gibt es nicht"
        message="Der Link ist veraltet oder falsch."
        action={<Button label="Zur Startseite" onPress={() => router.replace('/')} />}
      />
    </Screen>
  );
}
