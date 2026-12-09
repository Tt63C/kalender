/**
 * Calendar view, visible date and the film filter "nur Fix". View and filter are persisted (default "Tag",
 * filter off); the date always starts today.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { uiStateStorage } from '@/shared/state/persistStorage';
import { today, type Day } from '@/shared/utils/wallTime';

import { CALENDAR_VIEWS, DEFAULT_VIEW, type CalendarView } from './views';

type ViewState = {
  view: CalendarView;
  anchor: Day;
  onlyFix: boolean;
  setOnlyFix: (onlyFix: boolean) => void;
  setView: (view: CalendarView) => void;
  setAnchor: (anchor: Day) => void;
  goToToday: () => void;
};

export const useCalendarViewStore = create<ViewState>()(
  persist(
    (set) => ({
      view: DEFAULT_VIEW,
      anchor: today(),
      onlyFix: false,
      setOnlyFix: (onlyFix) => set({ onlyFix }),
      setView: (view) => set({ view }),
      setAnchor: (anchor) => set({ anchor }),
      goToToday: () => set({ anchor: today() }),
    }),
    {
      name: 'calendar-view',
      storage: uiStateStorage,
      partialize: (s) => ({ view: s.view, onlyFix: s.onlyFix }),
      merge: (persisted, current) => {
        const saved = persisted as { view?: unknown; onlyFix?: unknown } | undefined;
        return {
          ...current,
          ...(CALENDAR_VIEWS.includes(saved?.view as CalendarView)
            ? { view: saved?.view as CalendarView }
            : {}),
          ...(typeof saved?.onlyFix === 'boolean' ? { onlyFix: saved.onlyFix } : {}),
        };
      },
    },
  ),
);
