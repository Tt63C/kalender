import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DatabaseZap } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors, space } from '@/shared/theme';
import { EmptyState } from '@/shared/ui/EmptyState';

import { db } from './client';
import migrations from './migrations/migrations';

/** Runs pending local migrations before the app renders (iOS). */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  const { success, error } = useMigrations(db, migrations);

  if (error !== undefined) {
    return (
      <View style={styles.center}>
        <EmptyState
          icon={DatabaseZap}
          title="Lokale Datenbank konnte nicht vorbereitet werden"
          message={`Bitte starte die App neu. Bleibt der Fehler, melde ihn mit diesem Text: ${error.message}`}
        />
      </View>
    );
  }

  if (!success) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return children;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    padding: space.lg,
    backgroundColor: colors.background,
  },
});
