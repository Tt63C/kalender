import { useLocalSearchParams } from 'expo-router';

import { PeoplePickScreen } from '@/features/people/PeoplePickScreen';
import { EVENT_TARGET_TYPES } from '@/shared/models/enums';
import { AppText } from '@/shared/ui/AppText';
import { FormScreen } from '@/shared/ui/FormScreen';

export default function PeoplePickRoute() {
  const { targetType, targetRef } = useLocalSearchParams<{ targetType?: string; targetRef?: string }>();
  const type = EVENT_TARGET_TYPES.find((t) => t === targetType);
  if (type === undefined || targetRef === undefined || targetRef === '') {
    return (
      <FormScreen>
        <AppText>Dieser Termin wurde nicht gefunden.</AppText>
      </FormScreen>
    );
  }
  return <PeoplePickScreen target={{ type, ref: targetRef }} />;
}
