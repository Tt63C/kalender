import { useLocalSearchParams } from 'expo-router';

import { EventFormScreen } from '@/features/calendar/ui/EventFormScreen';

export default function NewEventRoute() {
  const params = useLocalSearchParams<{
    start?: string;
    allDay?: string;
    areaId?: string;
    title?: string;
    inboxId?: string;
    templateId?: string;
  }>();
  return (
    <EventFormScreen
      start={params.start}
      allDay={params.allDay === '1'}
      areaId={params.areaId}
      title={params.title}
      inboxId={params.inboxId}
      templateId={params.templateId}
    />
  );
}
