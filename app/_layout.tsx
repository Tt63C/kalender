import { DarkTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { DatabaseProvider } from '@/db/DatabaseProvider';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { supabaseConfig } from '@/shared/env';
import { supabase } from '@/shared/supabase/client';
import { colors } from '@/shared/theme';
import { useAppFonts } from '@/shared/useAppFonts';
import { SetupRequired } from '@/shared/ui/SetupRequired';

const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.line,
    notification: colors.accent,
  },
};

function RootNavigator() {
  const { status } = useAuth();
  const fontsReady = useAppFonts();

  if (status === 'loading' || !fontsReady) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const signedIn = status === 'signedIn';
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style="light" />
          {children}
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  if (!supabaseConfig.ok || supabase === null) {
    return (
      <Shell>
        <SetupRequired missing={supabaseConfig.ok ? [] : supabaseConfig.missing} />
      </Shell>
    );
  }

  return (
    <Shell>
      <DatabaseProvider>
        <AuthProvider client={supabase}>
          <RootNavigator />
        </AuthProvider>
      </DatabaseProvider>
    </Shell>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
});
