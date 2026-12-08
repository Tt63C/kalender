import { useLocalSearchParams } from 'expo-router';

import { ExternalEventScreen } from '@/features/calendar/ui/ExternalEventScreen';

export default function ExternalEventRoute() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <ExternalEventScreen externalKey={key} />;
}
