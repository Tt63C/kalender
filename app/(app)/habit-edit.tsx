import { useLocalSearchParams } from 'expo-router';

import { HabitEditScreen } from '@/features/habits/HabitEditScreen';

export default function HabitEditRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <HabitEditScreen habitId={id} />;
}
