/**
 * Starts the sync engine for the signed-in user (iOS): triggers from app state, network and local
 * changes (PROMPT.md §6). Pulled changes are announced so screens reload.
 */
import NetInfo from '@react-native-community/netinfo';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { emitDataChange, onDataChange } from '@/data/changes';
import { supabase } from '@/shared/supabase/client';

import { setActiveScheduler } from './controller';
import { runSync } from './engine';
import { createLocalSyncStore } from './local.native';
import { createRemoteSyncStore } from './remote';
import { SyncScheduler } from './scheduler';
import { initialSyncState, useSyncStatusStore } from './statusStore';

export function useSyncEngine(userId: string): void {
  useEffect(() => {
    if (supabase === null) return;
    const local = createLocalSyncStore();
    const remote = createRemoteSyncStore(supabase);
    useSyncStatusStore.setState({ ...initialSyncState, enabled: true });

    const scheduler = new SyncScheduler({
      run: (signal) => runSync(local, remote, { signal }),
      countDirty: () => local.countDirty(),
      update: (patch) => useSyncStatusStore.setState(patch),
      onReport: (report) => emitDataChange(report.changedTables, 'sync'),
    });
    setActiveScheduler(scheduler);

    const offChange = onDataChange((_tables, origin) => {
      if (origin === 'local') scheduler.localChange();
    });
    // isInternetReachable is null while unknown – only a definite "no" counts as offline.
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
      offNet();
      appState.remove();
      scheduler.stop();
      setActiveScheduler(null);
      useSyncStatusStore.setState(initialSyncState);
    };
  }, [userId]);
}
