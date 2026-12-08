import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { del, get, set } from 'idb-keyval';
import { useEffect, useMemo, type ReactNode } from 'react';

import { onDataChange } from './changes';
import { RepositoryContext } from './context';
import { createStore } from './createStore';
import { appContext, createRepositories } from './repositories';

/** How long the PWA keeps showing cached data offline (PROMPT.md §4, §7.17). */
const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const persister = createAsyncStoragePersister({
  storage: {
    getItem: async (key) => (await get<string>(key)) ?? null,
    setItem: (key, value) => set(key, value),
    removeItem: (key) => del(key),
  },
  key: 'kalender-query-cache',
});

/** Repositories for the signed-in user (web: Supabase + persisted TanStack Query cache). */
export function DataProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const repos = useMemo(() => createRepositories(appContext(createStore(userId))), [userId]);
  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            gcTime: CACHE_MAX_AGE_MS,
            // The iPhone syncs in the background; pick up its changes regularly.
            refetchInterval: 60_000,
            refetchOnWindowFocus: true,
            networkMode: 'offlineFirst',
          },
        },
      }),
    [],
  );

  useEffect(
    () =>
      onDataChange((tables) => {
        void queryClient.invalidateQueries({
          predicate: (query) => {
            const queryTables = query.queryKey[1];
            return Array.isArray(queryTables) && queryTables.some((t) => tables.has(t));
          },
        });
      }),
    [queryClient],
  );

  useEffect(() => {
    repos.areas.ensureDefaults().catch((error: unknown) => {
      console.error('Creating the default areas failed', error);
    });
    // iCloud snapshots older than 30 days leave the trash (PROMPT.md §13.6).
    repos.trash.expire().catch((error: unknown) => {
      console.error('Cleaning up the trash failed', error);
    });
  }, [repos]);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      // The cache belongs to one user: a different login must not see it.
      persistOptions={{ persister, maxAge: CACHE_MAX_AGE_MS, buster: userId }}
    >
      <RepositoryContext.Provider value={repos}>{children}</RepositoryContext.Provider>
    </PersistQueryClientProvider>
  );
}
