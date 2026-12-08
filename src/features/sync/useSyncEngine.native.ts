/**
 * Starts the sync engine for the signed-in user (iOS): triggers from app state, network and local
 * changes (PROMPT.md §6). Pulled changes are announced so screens reload.
 */
import NetInfo from '@react-native-community/netinfo';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { emitDataChange, onDataChange } from '@/data/changes';
import type { Repositories } from '@/data/repositories';
import { fetchOccurrences, onEventKitChange } from '@/features/ical/eventKit';
import { mirrorWindow } from '@/features/ical/repository';
import { supabase } from '@/shared/supabase/client';

import { setActiveScheduler } from './controller';
import { runSync } from './engine';
import { createLocalSyncStore } from './local.native';
import { createRemoteSyncStore } from './remote';
import { SyncScheduler } from './scheduler';
import { initialSyncState, useSyncStatusStore } from './statusStore';

/** Writes the iCloud mirror for the PC (PROMPT.md §7.2); without calendar access nothing is written. */
async function refreshMirror(repos: Repositories): Promise<void> {
  try {
    const occurrences = await fetchOccurrences(mirrorWindow(new Date()), await repos.ical.listMappings());
    await repos.ical.refreshMirror(occurrences);
  } catch (e) {
    // The mirror is a copy for the PC; a failure must not stop the sync of the app's own data.
    console.warn('[sync] iCloud mirror not updated', e);
  }
}

export function useSyncEngine(repos: Repositories): void {
  useEffect(() => {
    if (supabase === null) return;
    const local = createLocalSyncStore();
    const remote = createRemoteSyncStore(supabase);
    useSyncStatusStore.setState({ ...initialSyncState, enabled: true });

    const scheduler = new SyncScheduler({
      run: async (signal) => {
        await refreshMirror(repos);
        return runSync(local, remote, { signal });
      },
      countDirty: () => local.countDirty(),
      update: (patch) => useSyncStatusStore.setState(patch),
      onReport: (report) => emitDataChange(report.changedTables, 'sync'),
    });
    setActiveScheduler(scheduler);

    const offChange = onDataChange((_tables, origin) => {
      if (origin === 'local') scheduler.localChange();
    });
    // isInternetReachable is null while unknown – only a definite "no" counts as offline.
    const offEventKit = onEventKitChange(() => scheduler.localChange());
    const offNet = NetInfo.addEventListener((state) => {
      scheduler.setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    });
    const appState = AppState.addEventListener('change', (state) => {
      scheduler.setForeground(state === 'active');
    });
    // App start.
    scheduler.setForeground(AppState.currentState !== 'background');

    return () => {
      offChange();
      offEventKit();
      offNet();
      appState.remove();
      scheduler.stop();
      setActiveScheduler(null);
      useSyncStatusStore.setState(initialSyncState);
    };
  }, [repos]);
}
