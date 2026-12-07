import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { Card, InfoRow } from '@/shared/ui/Card';
import { Screen } from '@/shared/ui/Screen';

function variantLabel(): string {
  const variant: unknown = Constants.expoConfig?.extra?.appVariant;
  if (Platform.OS === 'web') return 'Web';
  return variant === 'release' ? 'Release' : 'Entwicklung';
}

export default function SettingsScreen() {
  return (
    <Screen title="Einstellungen">
      <Card title="App">
        <InfoRow label="Version" value={Constants.expoConfig?.version ?? '–'} />
        <InfoRow label="Variante" value={variantLabel()} />
      </Card>
    </Screen>
  );
}
