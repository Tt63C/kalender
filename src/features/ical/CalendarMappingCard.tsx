/**
 * Settings: assign each iCloud calendar to an area, hide it, or make it the write target of its
 * area (PROMPT.md §7.2). Only on the iPhone; the PC shows a hint.
 */
import { useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { colors, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Chip, ChipRow } from '@/shared/ui/Chip';
import { ToggleRow } from '@/shared/ui/ToggleRow';

import { calendarAccess, eventKitAvailable, listDeviceCalendars, requestCalendarAccess } from './eventKit';
import type { DeviceCalendar } from './eventKitTypes';
import type { CalendarMapping } from './repository';

function CalendarRow({
  calendar,
  mapping,
  areas,
  onError,
}: {
  calendar: DeviceCalendar;
  mapping: CalendarMapping | undefined;
  areas: { id: string; name: string; color: string }[];
  onError: (message: string) => void;
}) {
  const { ical } = useRepos();
  const include = mapping?.include ?? true;
  const areaId = mapping?.area_id ?? null;
  const set = (patch: Parameters<typeof ical.setMapping>[1]) =>
    ical.setMapping({ id: calendar.id, title: calendar.title }, patch).catch((e: unknown) => {
      onError(`Speichern hat nicht geklappt: ${e instanceof Error ? e.message : String(e)}`);
    });

  return (
    <View style={styles.calendar}>
      <View style={styles.titleRow}>
        <View style={[styles.dot, { backgroundColor: calendar.color ?? colors.textMuted }]} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{calendar.title}</AppText>
          {calendar.source !== '' && (
            <AppText variant="small" muted>
              {calendar.source}
              {calendar.editable ? '' : ' · nur lesen'}
            </AppText>
          )}
        </View>
      </View>
      <ToggleRow
        label="In der App anzeigen"
        value={include}
        onChange={(value) => void set({ include: value })}
      />
      {include && (
        <>
          <ChipRow>
            <Chip
              label="Kein Bereich"
              selected={areaId === null}
              onPress={() => void set({ area_id: null })}
            />
            {areas.map((area) => (
              <Chip
                key={area.id}
                label={area.name}
                color={area.color}
                selected={areaId === area.id}
                onPress={() => void set({ area_id: area.id })}
              />
            ))}
          </ChipRow>
          {areaId !== null && calendar.editable && (
            <ToggleRow
              label="Schreibziel"
              description="Neue Termine dieses Bereichs landen in diesem iCloud-Kalender."
              value={mapping?.is_write_target ?? false}
              onChange={(value) => void set({ is_write_target: value })}
            />
          )}
        </>
      )}
    </View>
  );
}

export function CalendarMappingCard() {
  const repos = useRepos();
  const [error, setError] = useState<string | null>(null);
  const [accessRevision, setAccessRevision] = useState(0);
  const data = useData(['calendar_mappings', 'areas'], ['calendar-mapping', accessRevision], async () => {
    const access = await calendarAccess();
    const [calendars, mappings, areas] = await Promise.all([
      access === 'granted' ? listDeviceCalendars() : Promise.resolve([]),
      repos.ical.listMappings(),
      repos.areas.list(),
    ]);
    return {
      access,
      calendars,
      mappings,
      areas: areas.map((a) => ({ id: a.id, name: a.name, color: a.color })),
    };
  });

  if (!eventKitAvailable) {
    return (
      <Card title="iCloud-Kalender">
        <AppText muted>
          iCloud-Kalender werden am iPhone zugeordnet. Hier am PC siehst du ihre Termine schreibgeschützt.
        </AppText>
      </Card>
    );
  }

  const d = data.data;
  return (
    <Card title="iCloud-Kalender">
      {d === undefined && data.error === null && <ActivityIndicator color={colors.accent} />}
      {data.error !== null && <AppText style={styles.error}>{data.error.message}</AppText>}
      {d?.access === 'undetermined' && (
        <>
          <AppText muted>Erlaube den Zugriff, damit deine iCloud-Termine in der App erscheinen.</AppText>
          <Button
            label="Zugriff erlauben"
            onPress={() => void requestCalendarAccess().then(() => setAccessRevision((r) => r + 1))}
          />
        </>
      )}
      {d?.access === 'denied' && (
        <>
          <AppText muted>
            Der Kalenderzugriff ist abgelehnt. Erlaube ihn in den iOS-Einstellungen unter Apps › Kalender
            (diese App) › Kalender › Vollzugriff.
          </AppText>
          <Button
            label="iOS-Einstellungen öffnen"
            variant="secondary"
            onPress={() => void Linking.openSettings()}
          />
        </>
      )}
      {d?.access === 'unavailable' && (
        <AppText muted>
          Dieser Build enthält das iCloud-Modul noch nicht. Bitte die App neu installieren.
        </AppText>
      )}
      {d?.access === 'granted' && d.calendars.length === 0 && (
        <AppText muted>Auf diesem iPhone gibt es keine Kalender.</AppText>
      )}
      {d?.access === 'granted' &&
        d.calendars.map((calendar) => (
          <CalendarRow
            key={calendar.id}
            calendar={calendar}
            mapping={d.mappings.find((m) => m.ical_calendar_id === calendar.id)}
            areas={d.areas}
            onError={setError}
          />
        ))}
      {error !== null && <AppText style={styles.error}>{error}</AppText>}
    </Card>
  );
}

const styles = StyleSheet.create({
  calendar: {
    gap: space.sm,
    paddingVertical: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  flex: {
    flex: 1,
  },
  error: {
    color: colors.danger,
  },
});
