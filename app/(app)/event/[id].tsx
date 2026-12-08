import { useLocalSearchParams } from 'expo-router';

import { EventFormScreen } from '@/features/calendar/ui/EventFormScreen';

export default function EditEventRoute() {
  const { id, start } = useLocalSearchParams<{ id: string; start?: string }>();
  return <EventFormScreen eventId={id} occurrenceStart={start} />;
}
