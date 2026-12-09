import Constants from 'expo-constants';
import { useState } from 'react';
import { Platform } from 'react-native';

import { AreasCard } from '@/features/areas/AreasCard';
import { StorageCard } from '@/features/attachments/StorageCard';
import { CheckinSettingsCard } from '@/features/checkin/CheckinSettingsCard';
import { useAuth } from '@/features/auth/AuthProvider';
import { ExportCard } from '@/features/export/ExportCard';
import { CalendarMappingCard } from '@/features/ical/CalendarMappingCard';
import { MainScreen } from '@/features/navigation/MainScreen';
import { NotificationCard } from '@/features/reminders/NotificationCard';
import { TravelSettingsCard } from '@/features/settings/TravelSettingsCard';
import { TemplatesCard } from '@/features/templates/TemplatesCard';
import { SyncCard } from '@/features/sync/SyncStatus';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card, InfoRow } from '@/shared/ui/Card';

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
    <MainScreen title="Einstellungen">
      <Card title="Konto">
        <InfoRow label="Angemeldet als" value={session?.user.email ?? '–'} />
        <Button label="Abmelden" variant="danger" loading={busy} onPress={() => void onSignOut()} />
        {error !== null && <AppText variant="small">{error}</AppText>}
      </Card>
      <AreasCard />
      <CalendarMappingCard />
      <NotificationCard />
      <TravelSettingsCard />
      <CheckinSettingsCard />
      <TemplatesCard />
      <SyncCard />
      <StorageCard />
      <ExportCard />
      <Card title="App">
        <InfoRow label="Version" value={Constants.expoConfig?.version ?? '–'} />
        <InfoRow label="Variante" value={variantLabel()} />
      </Card>
    </MainScreen>
  );
}
