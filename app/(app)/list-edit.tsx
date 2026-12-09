import { useLocalSearchParams } from 'expo-router';

import { ListEditScreen } from '@/features/lists/ListEditScreen';

export default function ListEditRoute() {
  const { id, areaId } = useLocalSearchParams<{ id?: string; areaId?: string }>();
  return <ListEditScreen listId={id} areaId={areaId} />;
}
