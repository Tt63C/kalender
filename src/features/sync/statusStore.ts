/** Sync status for the menu and settings (PROMPT.md §6 "synchron / ausstehend / offline / Fehler"). */
import { create } from 'zustand';

import type { SyncIssue } from './engine';

export type SyncStatus = 'synced' | 'pending' | 'syncing' | 'offline' | 'error';

export type SyncState = {
  /** false on the web: the PWA writes to Supabase directly. */
  enabled: boolean;
  running: boolean;
  online: boolean | null;
  pending: number;
  lastSuccessAt: string | null;
  lastError: string | null;
  nextRetryAt: string | null;
  lastReport: { pushed: number; pulled: number; rejected: SyncIssue[]; invalid: SyncIssue[] } | null;
};

export const initialSyncState: SyncState = {
  enabled: false,
  running: false,
  online: null,
  pending: 0,
  lastSuccessAt: null,
  lastError: null,
  nextRetryAt: null,
  lastReport: null,
};

export const useSyncStatusStore = create<SyncState>(() => initialSyncState);

export function syncStatus(state: SyncState): SyncStatus {
  if (state.online === false) return 'offline';
  if (state.running) return 'syncing';
  if (state.lastError !== null) return 'error';
  if (state.pending > 0 || (state.lastReport?.rejected.length ?? 0) > 0) return 'pending';
  return 'synced';
}

export const SYNC_STATUS_LABELS: Record<SyncStatus, string> = {
  synced: 'Synchron',
  pending: 'Änderungen ausstehend',
  syncing: 'Synchronisiert …',
  offline: 'Offline – Änderungen werden später übertragen',
  error: 'Sync-Fehler',
};
