/** "Speicher" in the settings: attachment storage against the 1 GB free tier, warning from 800 MB. */
import { StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { colors, radius } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Card, InfoRow } from '@/shared/ui/Card';

import { keepsOfflineCopies, localBytes } from './files';
import { formatBytes, STORAGE_LIMIT_BYTES, storageLevel } from './logic';

export function StorageCard() {
  const repos = useRepos();
  const total = useData(['attachments'], ['attachments-total'], () => repos.attachments.totalBytes());
  const bytes = total.data ?? 0;
  const level = storageLevel(bytes);
  const share = Math.min(1, bytes / STORAGE_LIMIT_BYTES);
  return (
    <Card title="Speicher">
      <InfoRow label="Dateianhänge" value={`${formatBytes(bytes)} von 1 GB`} />
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      >
        <View
          style={[
            styles.fill,
            { width: `${share * 100}%` },
            level !== 'ok' && { backgroundColor: colors.plus },
          ]}
        />
      </View>
      {level === 'warn' && (
        <AppText variant="small">
          Der kostenlose Speicher ist bald voll. Lösche alte Anhänge und leere den Papierkorb.
        </AppText>
      )}
      {level === 'full' && (
        <AppText variant="small">
          Der kostenlose Speicher ist voll. Neue Anhänge können nicht mehr hochgeladen werden.
        </AppText>
      )}
      {keepsOfflineCopies && <InfoRow label="Offline auf diesem iPhone" value={formatBytes(localBytes())} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.accent },
});
