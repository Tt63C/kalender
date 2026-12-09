import { useLocalSearchParams } from 'expo-router';

import { TemplateEditScreen } from '@/features/templates/TemplateEditScreen';

export default function TemplateEditRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <TemplateEditScreen templateId={id} />;
}
