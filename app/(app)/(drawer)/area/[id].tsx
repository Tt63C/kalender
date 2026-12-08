import { useLocalSearchParams } from 'expo-router';

import { AreaScreen } from '@/features/areas/AreaScreen';

export default function AreaRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AreaScreen key={id} areaId={id} />;
}
