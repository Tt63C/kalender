import type { ReactNode } from 'react';

/**
 * The PWA has no local SQLite database: it reads and writes Supabase directly
 * (WebRepository, PROMPT.md §4), so there is nothing to migrate here.
 */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  return children;
}
