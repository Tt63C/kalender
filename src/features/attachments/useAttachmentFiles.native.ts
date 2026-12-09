/**
 * Keeps attachment files in step on the iPhone: pending uploads and offline copies are updated at start,
 * when the app comes to the foreground, when the network returns and a few seconds after attachments or
 * appointments change.
 */
import NetInfo from '@react-native-community/netinfo';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { onDataChange } from '@/data/changes';
import type { Repositories } from '@/data/repositories';
import type { TableName } from '@/shared/models/tables';
import { supabase } from '@/shared/supabase/client';

import { syncAttachmentFiles } from './files';

const DELAY_MS = 3000;
const RELEVANT: readonly TableName[] = ['attachments', 'events', 'external_event_meta'];

export function useAttachmentFiles(repos: Repositories): void {
  useEffect(() => {
    if (supabase === null) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let online = true;
    const run = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      if (!online) return;
      syncAttachmentFiles(repos).catch((error: unknown) =>
        console.warn('Attachment files not updated', error),
      );
    };
    const later = () => {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(run, DELAY_MS);
    };
    const offChange = onDataChange((tables) => {
      if (RELEVANT.some((t) => tables.has(t))) later();
    });
    const offNet = NetInfo.addEventListener((state) => {
      const next = state.isConnected !== false && state.isInternetReachable !== false;
      if (next && !online) later();
      online = next;
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') later();
    });
    later();
    return () => {
      if (timer !== null) clearTimeout(timer);
      offChange();
      offNet();
      appState.remove();
    };
  }, [repos]);
}
