import { Stack } from 'expo-router';

import { DataProvider } from '@/data/DataProvider';
import { useAuth } from '@/features/auth/AuthProvider';
import { useNotificationRouting } from '@/features/reminders/useReminderScheduler';
import { UndoBar } from '@/features/undo/UndoBar';
import { colors } from '@/shared/theme';

/** Deep links (kalender://capture, notifications) open on top of the main screens, also at a cold start. */
export const unstable_settings = { anchor: '(drawer)' };

export default function AppLayout() {
  const { session } = useAuth();
  useNotificationRouting();
  // The root layout only renders this group when signed in (Stack.Protected).
  if (session === null) return null;

  return (
    <DataProvider userId={session.user.id}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(drawer)" options={{ headerShown: false }} />
        <Stack.Screen name="search" options={{ title: 'Suche' }} />
        <Stack.Screen
          name="capture"
          options={{ presentation: 'formSheet', headerShown: false, sheetAllowedDetents: 'fitToContents' }}
        />
      </Stack>
      <UndoBar />
    </DataProvider>
  );
}
