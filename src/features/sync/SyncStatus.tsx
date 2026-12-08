/** Sync status line (menu) and details card (settings). Hidden on the web, where nothing syncs. */
import { StyleSheet, View } from 'react-native';

import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card, InfoRow } from '@/shared/ui/Card';
import { CloudCheck, CloudOff, CloudUpload, RefreshCw, TriangleAlert } from '@/shared/ui/icons';

import { requestSyncNow } from './controller';
import { SYNC_STATUS_LABELS, syncStatus, useSyncStatusStore, type SyncStatus } from './statusStore';

const ICONS: Record<SyncStatus, typeof CloudCheck> = {
  synced: CloudCheck,
  pending: CloudUpload,
  syncing: RefreshCw,
  offline: CloudOff,
  error: TriangleAlert,
};

const timeFormat = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Berlin',
});

function formatTime(iso: string | null): string {
  return iso === null ? '–' : timeFormat.format(new Date(iso));
}

export function SyncStatusLine() {
  const state = useSyncStatusStore();
  if (!state.enabled) return null;
  const status = syncStatus(state);
  const Icon = ICONS[status];
  const color = status === 'error' ? colors.danger : colors.textMuted;
  return (
    <View style={styles.line} accessibilityLabel={`Sync: ${SYNC_STATUS_LABELS[status]}`}>
      <Icon color={color} size={16} />
      <AppText variant="small" style={{ color }} numberOfLines={1}>
        {status === 'pending' && state.pending > 0
          ? `${state.pending} ${state.pending === 1 ? 'Änderung' : 'Änderungen'} ausstehend`
          : SYNC_STATUS_LABELS[status]}
      </AppText>
    </View>
  );
}

export function SyncCard() {
  const state = useSyncStatusStore();
  if (!state.enabled) {
    return (
      <Card title="Sync">
        <AppText muted>Im Browser werden Änderungen direkt auf dem Server gespeichert.</AppText>
      </Card>
    );
  }
  const status = syncStatus(state);
  const rejected = state.lastReport?.rejected ?? [];
  const invalid = state.lastReport?.invalid ?? [];
  return (
    <Card title="Sync">
      <InfoRow label="Status" value={SYNC_STATUS_LABELS[status]} />
      <InfoRow label="Ausstehend" value={String(state.pending)} />
      <InfoRow label="Zuletzt synchron" value={formatTime(state.lastSuccessAt)} />
      {state.lastReport !== null && (
        <InfoRow
          label="Letzter Lauf"
          value={`${state.lastReport.pushed} gesendet, ${state.lastReport.pulled} empfangen`}
        />
      )}
      {state.lastError !== null && (
        <AppText variant="small" style={styles.error}>
          Fehler: {state.lastError}
          {state.nextRetryAt !== null ? ` · neuer Versuch ${formatTime(state.nextRetryAt)}` : ''}
        </AppText>
      )}
      {rejected.length > 0 && (
        <AppText variant="small" style={styles.error}>
          {rejected.length} Änderung(en) hat der Server abgelehnt; sie bleiben gespeichert und werden erneut
          gesendet. Erster Fehler: {rejected[0]?.table} – {rejected[0]?.message}
        </AppText>
      )}
      {invalid.length > 0 && (
        <AppText variant="small" style={styles.error}>
          {invalid.length} Zeile(n) vom Server waren ungültig und wurden übersprungen. Erste:{' '}
          {invalid[0]?.table} – {invalid[0]?.message}
        </AppText>
      )}
      <Button
        label="Jetzt synchronisieren"
        variant="secondary"
        disabled={state.running || state.online === false}
        onPress={requestSyncNow}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.sm,
  },
  error: {
    color: colors.danger,
  },
});
