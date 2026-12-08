import { useEffect, useMemo, type ReactNode } from 'react';

import { RepositoryContext } from './context';
import { createStore } from './createStore';
import { appContext, createRepositories } from './repositories';

/** Repositories for the signed-in user (iOS: local SQLite). */
export function DataProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const repos = useMemo(() => createRepositories(appContext(createStore(userId))), [userId]);

  useEffect(() => {
    // Local write; safe before the first sync thanks to the old seed timestamp (defaults.ts).
    repos.areas.ensureDefaults().catch((error: unknown) => {
      console.error('Creating the default areas failed', error);
    });
  }, [repos]);

  return <RepositoryContext.Provider value={repos}>{children}</RepositoryContext.Provider>;
}
