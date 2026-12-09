/**
 * Check-in entry on "Heute" (PROMPT.md §7.5): from the start of the check-in window until bedtime,
 * a card that opens today's check-in; once done, a short summary that opens it again for editing.
 */
import { router } from 'expo-router';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { atLocalTime, type Day } from '@/shared/utils/wallTime';

import { RATING_LABELS } from './CheckinScreen';

export function CheckinCard({ day, now }: { day: Day; now: Date }) {
  const repos = useRepos();
  const data = useData(['checkins', 'settings'], ['checkin-card', day], async () => {
    const [settings, checkin] = await Promise.all([repos.settings.get('checkin'), repos.checkins.get(day)]);
    return { settings, checkin };
  });
  if (data.data === undefined) return null;
  const { settings, checkin } = data.data;
  const [h, m] = settings.window_start.split(':').map(Number);
  if (checkin === null && now.getTime() < atLocalTime(day, h ?? 20, m ?? 0).getTime()) return null;

  const open = () => router.push({ pathname: '/checkin', params: { day } });
  if (checkin !== null) {
    return (
      <Card title="Abend-Check-in">
        <AppText>
          {checkin.rating !== null
            ? `Erledigt · ${checkin.rating}/5 ${RATING_LABELS[checkin.rating - 1] ?? ''}`
            : 'Erledigt'}
        </AppText>
        <Button label="Ansehen oder ändern" variant="secondary" onPress={open} />
      </Card>
    );
  }
  return (
    <Card title="Abend-Check-in">
      <AppText>Wie war dein Tag? Habits abhaken und kurz bewerten.</AppText>
      <Button label="Check-in starten" onPress={open} />
    </Card>
  );
}
