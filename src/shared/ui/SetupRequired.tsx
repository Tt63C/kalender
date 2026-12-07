import { Wrench } from 'lucide-react-native';

import { AppText } from './AppText';
import { Card } from './Card';
import { EmptyState } from './EmptyState';
import { Screen } from './Screen';

/** Shown when the build has no Supabase configuration (missing .env / CI secrets). */
export function SetupRequired({ missing }: { missing: string[] }) {
  return (
    <Screen title="Einrichtung fehlt">
      <EmptyState
        icon={Wrench}
        title="Keine Verbindung zum Server konfiguriert"
        message="Diese Version wurde ohne Supabase-Zugangsdaten gebaut. Trage die Werte in die Datei .env ein (Vorlage: .env.example) und starte bzw. baue die App neu – siehe docs/INSTALL.md."
      />
      <Card title="Fehlende Werte">
        {missing.map((name) => (
          <AppText key={name} selectable>
            {name}
          </AppText>
        ))}
      </Card>
    </Screen>
  );
}
