/**
 * Forwards events the PC created for an iCloud write target (ical/forward.ts): at start, when the app
 * returns to the foreground and after a sync brought new events or calendar mappings.
 */
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { onDataChange } from '@/data/changes';
import type { Repositories } from '@/data/repositories';

import { CalendarExt } from '../../../modules/calendar-ext';

import { calendarAccess, fetchOccurrences } from './eventKit';
import { parseExternalKey } from './externalKey';
import { forwardPendingEvents, type ForwardDeps } from './forward';
import { nativeFields } from './icloudTarget';
import { nativeRecurrence } from './nativeRecurrence';

function deps(repos: Repositories): ForwardDeps {
  return {
    canWrite: async () => CalendarExt !== null && (await calendarAccess()) === 'granted',
    async findExisting(calendarId, title, start, end) {
      const occurrences = await fetchOccurrences(
        { start, end: new Date(Math.max(end.getTime(), start.getTime() + 1)) },
        await repos.ical.listMappings(),
      );
      const match = occurrences.find(
        (o) => o.calendarId === calendarId && o.title === title && o.start.getTime() === start.getTime(),
      );
      return match === undefined ? null : parseExternalKey(match.externalKey).externalId;
    },
    async create(calendarId, event, recurrence) {
      if (CalendarExt === null) throw new Error('calendar module missing');
      const created = await CalendarExt.createEvent(
        calendarId,
        nativeFields(event),
        nativeRecurrence(recurrence),
      );
      return {
        externalId: created.externalId,
        recurring: created.recurring,
        occurrenceMs: created.occurrenceMs,
      };
    },
  };
}

export function useIcloudForward(repos: Repositories): void {
  useEffect(() => {
    let running = false;
    const run = () => {
      if (running) return;
      running = true;
      forwardPendingEvents(repos, deps(repos))
        .catch((error: unknown) => console.warn('Forwarding to iCloud failed', error))
        .finally(() => {
          running = false;
        });
    };
    run();
    const offChange = onDataChange((tables, origin) => {
      if (origin === 'sync' && (tables.has('events') || tables.has('calendar_mappings'))) run();
    });
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    return () => {
      offChange();
      sub.remove();
    };
  }, [repos]);
}
