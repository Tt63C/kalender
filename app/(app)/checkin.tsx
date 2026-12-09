import { useLocalSearchParams } from 'expo-router';

import { CheckinScreen } from '@/features/checkin/CheckinScreen';
import { today } from '@/shared/utils/wallTime';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default function CheckinRoute() {
  const { day } = useLocalSearchParams<{ day?: string }>();
  return <CheckinScreen day={day !== undefined && DAY.test(day) ? day : today()} />;
}
