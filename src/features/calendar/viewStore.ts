/** Calendar view and visible date. The view is persisted (default "Tag"); the date always starts today. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { uiStateStorage } from '@/shared/state/persistStorage';
import { today, type Day } from '@/shared/utils/wallTime';

import { CALENDAR_VIEWS, DEFAULT_VIEW, type CalendarView } from './views';

type ViewState = {
  view: CalendarView;
  anchor: Day;
  setView: (view: CalendarView) => void;
  setAnchor: (anchor: Day) => void;
  goToToday: () => void;
};

export const useCalendarViewStore = create<ViewState>()(
  persist(
    (set) => ({
      view: DEFAULT_VIEW,
      anchor: today(),
      setView: (view) => set({ view }),
      setAnchor: (anchor) => set({ anchor }),
      goToToday: () => set({ anchor: today() }),
    }),
    {
      name: 'calendar-view',
      storage: uiStateStorage,
      partialize: (s) => ({ view: s.view }),
      merge: (persisted, current) => {
        const view = (persisted as { view?: unknown } | undefined)?.view;
        return CALENDAR_VIEWS.includes(view as CalendarView)
          ? { ...current, view: view as CalendarView }
          : current;
      },
    },
  ),
);
