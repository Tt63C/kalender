/** Global mode "Alle / Arbeit / Privat" (PROMPT.md §7.1). Persisted per device. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { uiStateStorage } from '@/shared/state/persistStorage';

import { MODES, type Mode } from './mode';

type ModeState = { mode: Mode; setMode: (mode: Mode) => void };

export const useModeStore = create<ModeState>()(
  persist(
    (set) => ({
      mode: 'all',
      setMode: (mode) => set({ mode }),
    }),
    {
      name: 'mode',
      storage: uiStateStorage,
      partialize: (s) => ({ mode: s.mode }),
      merge: (persisted, current) => {
        const mode = (persisted as { mode?: unknown } | undefined)?.mode;
        return MODES.includes(mode as Mode) ? { ...current, mode: mode as Mode } : current;
      },
    },
  ),
);
