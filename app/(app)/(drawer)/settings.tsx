import Constants from 'expo-constants';
import { useState } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { SyncCard } from '@/features/sync/SyncStatus';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card, InfoRow } from '@/shared/ui/Card';
import { Screen } from '@/shared/ui/Screen';

function variantLabel(): string {
  const variant: unknown = Constants.expoConfig?.extra?.appVariant;
  if (Platform.OS === 'web') return 'Web';
  return variant === 'release' ? 'Release' : 'Entwicklung';
}

export default function SettingsScreen() {
  const { session, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSignOut() {
    setBusy(true);
    setError(null);
    try {
      await signOut();
    } catch {
      setError('Abmelden ist fehlgeschlagen. Bitte versuche es erneut.');
      setBusy(false);
    }
  }

  return (
    <Screen title="Einstellungen">
      <Card title="Konto">
        <InfoRow label="Angemeldet als" value={session?.user.email ?? '–'} />
        <Button label="Abmelden" variant="danger" loading={busy} onPress={() => void onSignOut()} />
        {error !== null && <AppText variant="small">{error}</AppText>}
      </Card>
      <SyncCard />
      <Card title="App">
        <InfoRow label="Version" value={Constants.expoConfig?.version ?? '–'} />
        <InfoRow label="Variante" value={variantLabel()} />
      </Card>
    </Screen>
  );
}
