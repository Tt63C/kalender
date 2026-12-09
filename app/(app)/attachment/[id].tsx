import { useLocalSearchParams } from 'expo-router';

import { AttachmentScreen } from '@/features/attachments/AttachmentScreen';

export default function AttachmentRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AttachmentScreen attachmentId={id} />;
}
