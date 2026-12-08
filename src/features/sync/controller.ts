/** The running scheduler (iOS), so screens can ask for an immediate sync. */
import type { SyncScheduler } from './scheduler';

let current: SyncScheduler | null = null;

export function setActiveScheduler(scheduler: SyncScheduler | null): void {
  current = scheduler;
}

/** "Jetzt synchronisieren": no-op on the web, where there is nothing to sync. */
export function requestSyncNow(): void {
  current?.request();
}
