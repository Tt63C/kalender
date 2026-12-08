/**
 * Web: the PWA schedules no notifications – reminders ring on the iPhone (PROMPT.md §7.3, local
 * notifications only). iPhone: useReminderScheduler.native.ts.
 */
import type { Repositories } from '@/data/repositories';

import type { NotificationPermission } from './notificationStatus';

export function useReminderScheduler(_repos: Repositories): void {}

export function useNotificationRouting(): void {}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  return 'unavailable';
}
