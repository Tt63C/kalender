/** "Zuletzt gesucht" (PROMPT.md §13.7): kept on this device only, never synced. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { uiStateStorage } from '@/shared/state/persistStorage';

import { withRecent } from './query';

type RecentState = {
  recent: string[];
  remember: (text: string) => void;
  clear: () => void;
};

export const useRecentSearchStore = create<RecentState>()(
  persist(
    (set) => ({
      recent: [],
      remember: (text) => set((s) => ({ recent: withRecent(s.recent, text) })),
      clear: () => set({ recent: [] }),
    }),
    {
      name: 'recent-searches',
      storage: uiStateStorage,
      partialize: (s) => ({ recent: s.recent }),
      merge: (persisted, current) => {
        const recent = (persisted as { recent?: unknown } | undefined)?.recent;
        return Array.isArray(recent) && recent.every((r) => typeof r === 'string')
          ? { ...current, recent: recent as string[] }
          : current;
      },
    },
  ),
);
