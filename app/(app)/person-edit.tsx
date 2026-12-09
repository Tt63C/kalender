import { useLocalSearchParams } from 'expo-router';

import { PersonEditScreen } from '@/features/people/PersonEditScreen';

export default function PersonEditRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <PersonEditScreen personId={id} />;
}
