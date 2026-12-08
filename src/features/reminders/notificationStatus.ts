/** State of local notifications for the settings screen. */
import { create } from 'zustand';

export type NotificationPermission = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export type NotificationStatus = {
  permission: NotificationPermission;
  /** Event notifications currently scheduled. */
  scheduled: number;
  lastError: string | null;
};

export const useNotificationStatusStore = create<NotificationStatus>(() => ({
  permission: 'unavailable',
  scheduled: 0,
  lastError: null,
}));
