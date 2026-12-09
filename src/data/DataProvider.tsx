import { useEffect, useMemo, type ReactNode } from 'react';

import { useAttachmentFiles } from '@/features/attachments/useAttachmentFiles';
import { useIcloudForward } from '@/features/ical/useIcloudForward';
import { useReminderScheduler } from '@/features/reminders/useReminderScheduler';
import { useSyncEngine } from '@/features/sync/useSyncEngine';
import { useTemplateHabits } from '@/features/templates/useTemplateHabits';

import { RepositoryContext } from './context';
import { createStore } from './createStore';
import { appContext, createRepositories } from './repositories';

/** Repositories for the signed-in user (iOS: local SQLite), the sync engine, local notifications and attachment files. */
export function DataProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const repos = useMemo(() => createRepositories(appContext(createStore(userId))), [userId]);

  useEffect(() => {
    // Local write; safe before the first sync thanks to the old seed timestamp (defaults.ts).
    repos.areas.ensureDefaults().catch((error: unknown) => {
      console.error('Creating the default areas failed', error);
    });
    // iCloud snapshots older than 30 days leave the trash (PROMPT.md §13.6).
    repos.trash.expire().catch((error: unknown) => {
      console.error('Cleaning up the trash failed', error);
    });
  }, [repos]);

  useSyncEngine(repos);
  useReminderScheduler(repos);
  useAttachmentFiles(repos);
  useTemplateHabits(repos);
  useIcloudForward(repos);

  return <RepositoryContext.Provider value={repos}>{children}</RepositoryContext.Provider>;
}
