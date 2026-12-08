import { createContext, useContext } from 'react';

import type { Repositories } from './repositories';

export const RepositoryContext = createContext<Repositories | null>(null);

/** Repositories of the signed-in user (provided by DataProvider). */
export function useRepos(): Repositories {
  const repos = useContext(RepositoryContext);
  if (repos === null) throw new Error('useRepos must be used inside <DataProvider>');
  return repos;
}
