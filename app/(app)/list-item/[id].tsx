import { useLocalSearchParams } from 'expo-router';

import { ListItemScreen } from '@/features/lists/ListItemScreen';

export default function ListItemRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ListItemScreen itemId={id} />;
}
