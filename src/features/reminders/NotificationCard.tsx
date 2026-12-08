/** Settings: state of local notifications (PROMPT.md §7.3). */
import { Linking, Platform } from 'react-native';

import { colors } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card, InfoRow } from '@/shared/ui/Card';

import { useNotificationStatusStore } from './notificationStatus';
import { EVENT_NOTIFICATION_BUDGET } from './planner';
import { requestNotificationPermission } from './useReminderScheduler';

export function NotificationCard() {
  const { permission, scheduled, lastError } = useNotificationStatusStore();
  if (Platform.OS === 'web') {
    return (
      <Card title="Erinnerungen">
        <AppText muted>Erinnerungen an Termine kommen als Mitteilung auf dem iPhone.</AppText>
      </Card>
    );
  }
  return (
    <Card title="Erinnerungen">
      {permission === 'granted' && (
        <>
          <InfoRow label="Mitteilungen" value="erlaubt" />
          <InfoRow label="Geplant" value={`${scheduled} (höchstens ${EVENT_NOTIFICATION_BUDGET})`} />
          <AppText variant="small" muted>
            iOS hält nur eine begrenzte Zahl geplanter Mitteilungen. Die App plant immer die nächsten fälligen
            und plant beim Öffnen und nach jedem Sync nach.
          </AppText>
        </>
      )}
      {permission === 'undetermined' && (
        <>
          <AppText muted>Erlaube Mitteilungen, damit dich die App an Termine erinnert.</AppText>
          <Button label="Mitteilungen erlauben" onPress={() => void requestNotificationPermission()} />
        </>
      )}
      {permission === 'denied' && (
        <>
          <AppText muted>
            Mitteilungen sind abgelehnt. Erlaube sie in den iOS-Einstellungen unter Apps › Kalender ›
            Mitteilungen.
          </AppText>
          <Button
            label="iOS-Einstellungen öffnen"
            variant="secondary"
            onPress={() => void Linking.openSettings()}
          />
        </>
      )}
      {permission === 'unavailable' && <AppText muted>Wird geprüft …</AppText>}
      {lastError !== null && (
        <AppText variant="small" style={{ color: colors.danger }}>
          Planen fehlgeschlagen: {lastError}
        </AppText>
      )}
    </Card>
  );
}
