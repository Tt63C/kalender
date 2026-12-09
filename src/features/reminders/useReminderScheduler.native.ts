/**
 * Local notifications on the iPhone (PROMPT.md §7.3): only local, never APNs. Re-plans on app start,
 * foreground, after a sync and whenever events, reminders or iCloud events change. Tapping a
 * notification opens the event (deep link with expo-router).
 */
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { onDataChange } from '@/data/changes';
import type { Repositories } from '@/data/repositories';
import { onEventKitChange } from '@/features/ical/eventKit';
import type { TableName } from '@/shared/models/tables';

import { gatherItems } from './gatherItems';
import { useNotificationStatusStore, type NotificationPermission } from './notificationStatus';
import { buildCheckinPlans } from '@/features/checkin/plan';
import { logsByHabit } from '@/features/habits/repository';

import {
  diffSchedule,
  isPlannedIdentifier,
  mergePlans,
  planCheckinNotifications,
  planHabitNotifications,
  planNotifications,
  PLANNING_HORIZON_DAYS,
  signatureOf,
} from './planner';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const RELEVANT_TABLES: TableName[] = [
  'events',
  'reminders',
  'external_event_meta',
  'calendar_mappings',
  'habits',
  'habit_logs',
  'checkins',
  'settings',
];
const DEBOUNCE_MS = 1_000;
const DAY_MS = 24 * 60 * 60 * 1000;

function permissionOf(response: Notifications.NotificationPermissionsStatus): NotificationPermission {
  if (response.granted) return 'granted';
  return response.canAskAgain ? 'undetermined' : 'denied';
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  const permission = permissionOf(await Notifications.requestPermissionsAsync());
  useNotificationStatusStore.setState({ permission });
  return permission;
}

async function reschedule(repos: Repositories): Promise<void> {
  const now = new Date();
  const range = { start: now, end: new Date(now.getTime() + PLANNING_HORIZON_DAYS * DAY_MS) };
  const [items, reminders, habitData] = await Promise.all([
    gatherItems(repos, range),
    repos.reminders.listAll(),
    repos.habits.loadOverview(),
  ]);
  const checkins = planCheckinNotifications(await buildCheckinPlans(repos, now, habitData), now);
  // Check-ins use the reserved slots; events and habits share the budget.
  const planned = [
    ...checkins,
    ...mergePlans([
      planNotifications(items, reminders, now),
      planHabitNotifications(habitData.habits, logsByHabit(habitData.logs), now),
    ]),
  ];

  let permission = permissionOf(await Notifications.getPermissionsAsync());
  // Ask only once there is something to remind of.
  if (permission === 'undetermined' && planned.length > 0) permission = await requestNotificationPermission();
  useNotificationStatusStore.setState({ permission });
  if (permission !== 'granted') return;

  const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).map((n) => {
    const signature = n.content.data?.signature;
    return { identifier: n.identifier, signature: typeof signature === 'string' ? signature : null };
  });
  const diff = diffSchedule(scheduled, planned);
  for (const id of diff.cancel) await Notifications.cancelScheduledNotificationAsync(id);
  for (const n of diff.schedule) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.identifier,
      content: {
        title: n.title,
        body: n.body,
        sound: 'default',
        data: { url: n.url, signature: signatureOf(n) },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.fireAt },
    });
  }
  useNotificationStatusStore.setState({
    scheduled:
      scheduled.filter((s) => isPlannedIdentifier(s.identifier)).length -
      diff.cancel.length +
      diff.schedule.length,
    lastError: null,
  });
}

export function useReminderScheduler(repos: Repositories): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let chain = Promise.resolve();
    const run = () => {
      // One run at a time; runs queue behind each other.
      chain = chain
        .then(() => reschedule(repos))
        .catch((e: unknown) => {
          console.warn('[reminders] scheduling failed', e);
          useNotificationStatusStore.setState({ lastError: e instanceof Error ? e.message : String(e) });
        });
    };
    const request = () => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(run, DEBOUNCE_MS);
    };

    request();
    const offData = onDataChange((tables) => {
      if (RELEVANT_TABLES.some((t) => tables.has(t))) request();
    });
    const offEventKit = onEventKitChange(request);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') request();
    });
    return () => {
      if (timer !== null) clearTimeout(timer);
      offData();
      offEventKit();
      appState.remove();
    };
  }, [repos]);
}

function openUrl(url: unknown): void {
  if (
    typeof url !== 'string' ||
    !['/event/', '/external/', '/habit/', '/checkin'].some((prefix) => url.startsWith(prefix))
  ) {
    return;
  }
  router.push(url as Parameters<typeof router.push>[0]);
}

/** Opens the event of a tapped notification, also when the tap started the app. */
export function useNotificationRouting(): void {
  useEffect(() => {
    const last = Notifications.getLastNotificationResponse();
    if (last !== null) {
      openUrl(last.notification.request.content.data?.url);
      Notifications.clearLastNotificationResponse();
    }
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      openUrl(response.notification.request.content.data?.url);
      Notifications.clearLastNotificationResponse();
    });
    return () => subscription.remove();
  }, []);
}
