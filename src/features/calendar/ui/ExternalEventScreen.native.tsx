/**
 * iCloud event on the iPhone: loaded from EventKit and edited with the normal event form; the
 * app's extra data (area override, travel, reminders) goes to the overlay (PROMPT.md §7.2).
 */
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import type { Area } from '@/features/areas/repository';
import { filmInfo } from '@/features/film/logic';
import { eventKitAvailable } from '@/features/ical/eventKit';
import { parseExternalKey } from '@/features/ical/externalKey';
import { icloudEventTarget } from '@/features/ical/icloudTarget';
import { toOccurrence } from '@/features/ical/occurrences';
import type { CalendarMapping, ExternalMeta } from '@/features/ical/repository';
import { colors } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { FormScreen } from '@/shared/ui/FormScreen';
import { formatLongDate } from '@/shared/utils/date';

import { CalendarExt, type NativeCalendarEvent } from '../../../../modules/calendar-ext';
import { externalToForm } from '../eventForm';
import { formatTime } from '../items';

import { EventForm } from './EventFormScreen';
import { MirrorEventScreen } from './MirrorEventScreen';

type Loaded = {
  event: NativeCalendarEvent | null;
  meta: ExternalMeta | null;
  mappings: CalendarMapping[];
  areas: Area[];
  reminders: number[];
};

function Editor({ data }: { data: Loaded & { event: NativeCalendarEvent } }) {
  const repos = useRepos();
  const [setup] = useState(() => {
    const event = data.event;
    const occ = toOccurrence(event);
    const mappingAreaId = data.mappings.find((m) => m.ical_calendar_id === event.calendarId)?.area_id ?? null;
    const areaId = data.meta?.area_id ?? mappingAreaId;
    const start = occ?.start ?? new Date(event.startMs);
    return {
      mappingAreaId,
      target: icloudEventTarget(repos, event, mappingAreaId),
      areas: data.areas.filter((a) => !a.archived || a.id === areaId),
      initial: externalToForm({
        start,
        end: occ?.end ?? new Date(event.endMs),
        allDay: event.allDay,
        title: event.title,
        location: event.location,
        notes: event.notes,
        // null = "Wie Kalender": the mapping decides.
        areaId: data.meta?.area_id ?? null,
        travelMode: data.meta?.travel_mode ?? null,
        travelMinutes: data.meta?.travel_minutes ?? null,
        prepMinutes: data.meta?.prep_minutes ?? null,
        reminders: data.reminders,
        // Overlay times are absolute for this occurrence.
        film: data.meta == null ? null : filmInfo(data.meta, start.toISOString(), start),
      }),
    };
  });
  return (
    <EventForm
      initial={setup.initial}
      areas={setup.areas}
      target={setup.target}
      isNew={false}
      defaultAreaId={setup.mappingAreaId}
      notesTarget={{ type: 'external_event', ref: data.event.externalId }}
    />
  );
}

function EventKitScreen({ externalKey }: { externalKey: string }) {
  const repos = useRepos();
  const loaded = useData(
    ['external_event_meta', 'calendar_mappings', 'areas', 'reminders'],
    ['external-event-native', externalKey],
    async (): Promise<Loaded> => {
      const { externalId, occurrenceStart } = parseExternalKey(externalKey);
      const [event, meta, mappings, areas, reminders] = await Promise.all([
        CalendarExt === null
          ? null
          : CalendarExt.getEvent(externalId, occurrenceStart?.getTime() ?? null, null),
        repos.ical.getMeta(externalKey),
        repos.ical.listMappings(),
        repos.areas.list({ includeArchived: true }),
        repos.reminders.listFor('external_event', externalId),
      ]);
      return {
        event,
        meta,
        mappings,
        areas,
        reminders: reminders.filter((r) => r.kind === 'notification').map((r) => r.offset_minutes),
      };
    },
  );

  const data = loaded.data;
  const title = 'iCloud-Termin';
  if (data === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        {loaded.error !== null ? (
          <AppText>Der Termin konnte nicht geladen werden: {loaded.error.message}</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </FormScreen>
    );
  }
  const event = data.event;
  if (event === null) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        <AppText>Diesen Termin gibt es nicht mehr. Vielleicht wurde er in Apple Kalender gelöscht.</AppText>
        <Button label="Zurück" variant="secondary" onPress={() => router.back()} />
      </FormScreen>
    );
  }
  if (!event.editable) {
    const occ = toOccurrence(event);
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        <AppText variant="headline">{event.title === '' ? 'Ohne Titel' : event.title}</AppText>
        {occ !== null && (
          <AppText muted>
            {formatLongDate(occ.start)} ·{' '}
            {occ.allDay ? 'ganztägig' : `${formatTime(occ.start)}–${formatTime(occ.end)}`}
          </AppText>
        )}
        {event.location !== null && event.location !== '' && <AppText>Ort: {event.location}</AppText>}
        <AppText>Kalender: {event.calendarTitle}</AppText>
        <AppText muted>Dieser Kalender ist schreibgeschützt (z. B. ein Abo). Ändern geht hier nicht.</AppText>
      </FormScreen>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: `${title} · ${event.calendarTitle}` }} />
      <Editor key={externalKey} data={{ ...data, event }} />
    </>
  );
}

export function ExternalEventScreen({ externalKey }: { externalKey: string }) {
  if (!eventKitAvailable) return <MirrorEventScreen externalKey={externalKey} />;
  return <EventKitScreen externalKey={externalKey} />;
}
