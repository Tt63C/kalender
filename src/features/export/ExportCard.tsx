/** Settings: export everything as JSON (iPhone: share sheet, PC: download). */
import { useState } from 'react';
import { Platform } from 'react-native';

import { useRepos } from '@/data/context';
import { colors } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';

import { collectExport, exportFileName, rowCount } from './exportData';
import { saveExport } from './saveExport';

export function ExportCard() {
  const { ctx } = useRepos();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  async function run() {
    setBusy(true);
    setMessage(null);
    try {
      const now = ctx.now();
      const file = await collectExport(ctx.store, now);
      await saveExport(exportFileName(now), JSON.stringify(file, null, 2));
      setMessage({ text: `Export mit ${rowCount(file)} Einträgen erstellt.`, error: false });
    } catch (e) {
      setMessage({
        text: `Export fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`,
        error: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Export">
      <AppText variant="small" muted>
        Alle Daten als JSON-Datei, inklusive Liste der Anhänge.{' '}
        {Platform.OS === 'web'
          ? 'Am PC enthält der Export, was auf dem Server liegt.'
          : 'Am iPhone enthält der Export alles auf diesem Gerät, auch noch nicht synchronisierte Änderungen.'}
      </AppText>
      <Button label="Daten exportieren" variant="secondary" loading={busy} onPress={() => void run()} />
      {message !== null && (
        <AppText
          variant="small"
          style={message.error ? { color: colors.danger } : undefined}
          muted={!message.error}
        >
          {message.text}
        </AppText>
      )}
    </Card>
  );
}
