/** Runs the habit ticks at start, when the app returns to the foreground and every 10 minutes. */
import { useEffect } from 'react';
import { AppState } from 'react-native';

import type { Repositories } from '@/data/repositories';

import { tickTemplateHabits } from './habitTicks';

const INTERVAL_MS = 10 * 60 * 1000;

export function useTemplateHabits(repos: Repositories): void {
  useEffect(() => {
    const run = () => {
      tickTemplateHabits(repos, new Date()).catch((error: unknown) =>
        console.warn('Template habits not ticked', error),
      );
    };
    run();
    const timer = setInterval(run, INTERVAL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [repos]);
}
