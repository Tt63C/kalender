import { useLocalSearchParams } from 'expo-router';

import { CaptureSheet } from '@/features/inbox/CaptureSheet';
import { QuickCapture } from '@/features/inbox/QuickCapture';

/** Plus button and `kalender://capture`; with `?text=` the text goes straight into the inbox. */
export default function CaptureRoute() {
  const { text } = useLocalSearchParams<{ text?: string }>();
  const trimmed = typeof text === 'string' ? text.trim() : '';
  return trimmed === '' ? <CaptureSheet /> : <QuickCapture text={trimmed} />;
}
