import { useLocalSearchParams } from 'expo-router';

import { AreaEditScreen } from '@/features/areas/AreaEditScreen';

export default function AreaEditRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <AreaEditScreen areaId={id} />;
}
