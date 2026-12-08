/**
 * Create / edit an app event (PROMPT.md §7.2, §7.3, §13.12). Recurring events ask for the scope
 * ("Nur dieser / dieser und folgende / alle") when saving or deleting. Every change can be undone.
 */
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useRepos } from '@/data/context';
import { mergeChanges, type ChangeSet } from '@/data/rows';
import { useData } from '@/data/useData';
import { matchesMode } from '@/features/areas/mode';
import { useModeStore } from '@/features/areas/modeStore';
import type { Area } from '@/features/areas/repository';
import { REMINDER_PRESETS, reminderLabel } from '@/features/reminders/repository';
import { useUndoStore } from '@/features/undo/undoStore';
import { TRAVEL_MODES } from '@/shared/models/enums';
import { colors, fontSize, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Chip, ChipRow } from '@/shared/ui/Chip';
import { ChoiceDialog } from '@/shared/ui/ChoiceDialog';
import { FormScreen } from '@/shared/ui/FormScreen';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { TextField } from '@/shared/ui/TextField';
import { ToggleRow } from '@/shared/ui/ToggleRow';
import { isoWeekday, type Day } from '@/shared/utils/wallTime';

import {
  eventToForm,
  formToInput,
  newEventForm,
  nextFullHour,
  withStart,
  type EventFormState,
  type TravelMode,
} from '../eventForm';
import { EDIT_SCOPE_LABELS, EDIT_SCOPES, type AppEvent, type EditScope } from '../eventsRepository';
import {
  describeRule,
  expandEvent,
  RECURRENCE_FREQS,
  type RecurrenceFreq,
  type RecurrenceSpec,
} from '../recurrence';

import { MiniMonth } from './MiniMonth';

export const TRAVEL_MODE_LABELS: Record<TravelMode, string> = {
  car: 'Auto',
  transit: 'ÖPNV',
  bike: 'Fahrrad',
  walk: 'Zu Fuß',
};

const FREQ_LABELS: Record<RecurrenceFreq | 'none', string> = {
  none: 'Nie',
  daily: 'Täglich',
  weekly: 'Wöchentl.',
  monthly: 'Monatl.',
  yearly: 'Jährlich',
};
const WEEKDAY_LABELS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

const dateLabel = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function formatDay(day: Day): string {
  return dateLabel.format(new Date(`${day}T00:00:00Z`));
}

function DateTimeRow({
  label,
  day,
  time,
  showTime,
  minDay,
  onDay,
  onTime,
}: {
  label: string;
  day: Day;
  time: string;
  showTime: boolean;
  minDay?: Day;
  onDay: (day: Day) => void;
  onTime: (time: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.dateBlock}>
      <View style={styles.dateRow}>
        <AppText style={styles.dateLabel}>{label}</AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${formatDay(day)}`}
          onPress={() => setOpen((o) => !o)}
          style={[styles.field, open && styles.fieldActive]}
        >
          <AppText>{formatDay(day)}</AppText>
        </Pressable>
        {showTime && (
          <TextInput
            value={time}
            onChangeText={onTime}
            accessibilityLabel={`${label} Uhrzeit`}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            placeholder="HH:MM"
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.accent}
            style={[styles.field, styles.timeInput]}
          />
        )}
      </View>
      {open && (
        <MiniMonth
          value={day}
          minDay={minDay}
          onChange={(d) => {
            onDay(d);
            setOpen(false);
          }}
        />
      )}
    </View>
  );
}

function RecurrenceEditor({
  value,
  startDay,
  onChange,
}: {
  value: RecurrenceSpec | null;
  startDay: Day;
  onChange: (value: RecurrenceSpec | null) => void;
}) {
  const freq = value?.freq ?? 'none';
  const [untilOpen, setUntilOpen] = useState(false);
  return (
    <Card title="Wiederholung">
      <SegmentedControl
        accessibilityLabel="Wiederholung"
        options={(['none', ...RECURRENCE_FREQS] as const).map((f) => ({ value: f, label: FREQ_LABELS[f] }))}
        value={freq}
        onChange={(f) =>
          onChange(
            f === 'none'
              ? null
              : {
                  freq: f,
                  interval: value?.interval ?? 1,
                  weekdays:
                    f === 'weekly' ? (value?.weekdays.length ? value.weekdays : [isoWeekday(startDay)]) : [],
                  end: value?.end ?? { kind: 'never' },
                },
          )
        }
      />
      {value !== null && (
        <>
          <View style={styles.inline}>
            <AppText>Alle</AppText>
            <TextInput
              value={String(value.interval)}
              onChangeText={(t) => onChange({ ...value, interval: Number(t.replace(/\D/g, '')) || 0 })}
              keyboardType="number-pad"
              maxLength={2}
              accessibilityLabel="Abstand"
              selectionColor={colors.accent}
              style={[styles.field, styles.numberInput]}
            />
            <AppText>
              {{ daily: 'Tage', weekly: 'Wochen', monthly: 'Monate', yearly: 'Jahre' }[value.freq]}
            </AppText>
          </View>
          {value.freq === 'weekly' && (
            <ChipRow>
              {WEEKDAY_LABELS.map((label, i) => {
                const wd = i + 1;
                const selected = value.weekdays.includes(wd);
                return (
                  <Chip
                    key={label}
                    label={label}
                    selected={selected}
                    onPress={() =>
                      onChange({
                        ...value,
                        weekdays: selected ? value.weekdays.filter((d) => d !== wd) : [...value.weekdays, wd],
                      })
                    }
                  />
                );
              })}
            </ChipRow>
          )}
          <SegmentedControl
            accessibilityLabel="Ende der Wiederholung"
            options={[
              { value: 'never', label: 'Endlos' },
              { value: 'count', label: 'Anzahl' },
              { value: 'until', label: 'Bis Datum' },
            ]}
            value={value.end.kind}
            onChange={(kind) =>
              onChange({
                ...value,
                end:
                  kind === 'never'
                    ? { kind }
                    : kind === 'count'
                      ? { kind, count: 10 }
                      : { kind, until: value.end.kind === 'until' ? value.end.until : startDay },
              })
            }
          />
          {value.end.kind === 'count' && (
            <View style={styles.inline}>
              <TextInput
                value={String(value.end.count)}
                onChangeText={(t) =>
                  onChange({ ...value, end: { kind: 'count', count: Number(t.replace(/\D/g, '')) || 0 } })
                }
                keyboardType="number-pad"
                maxLength={3}
                accessibilityLabel="Anzahl"
                selectionColor={colors.accent}
                style={[styles.field, styles.numberInput]}
              />
              <AppText>Termine</AppText>
            </View>
          )}
          {value.end.kind === 'until' && (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={() => setUntilOpen((o) => !o)}
                style={[styles.field, untilOpen && styles.fieldActive]}
              >
                <AppText>bis {formatDay(value.end.until)}</AppText>
              </Pressable>
              {untilOpen && (
                <MiniMonth
                  value={value.end.until}
                  minDay={startDay}
                  onChange={(d) => {
                    onChange({ ...value, end: { kind: 'until', until: d } });
                    setUntilOpen(false);
                  }}
                />
              )}
            </>
          )}
          {value.interval >= 1 && (
            <AppText variant="small" muted>
              {describeRule(value, startDay)}
            </AppText>
          )}
        </>
      )}
    </Card>
  );
}

type EventFormProps = {
  initial: EventFormState;
  areas: Area[];
  existing: { event: AppEvent; originalStart: string } | null;
  inboxId: string | null;
};

function EventForm({ initial, areas, existing, inboxId }: EventFormProps) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<'save' | 'delete' | null>(null);
  const [customReminder, setCustomReminder] = useState('');
  const recurring = existing !== null && existing.event.rrule !== null;

  const update = (patch: Partial<EventFormState>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError(null);
  };

  async function persist(scope: EditScope) {
    const result = formToInput(form);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setBusy(true);
    try {
      let changes: ChangeSet;
      let reminderTarget: string;
      if (existing === null) {
        const created = await repos.events.create(result.input);
        changes = created.changes;
        reminderTarget = created.id;
        if (inboxId !== null) changes = mergeChanges(changes, await repos.inbox.markProcessed(inboxId));
      } else {
        changes = await repos.events.update(
          { eventId: existing.event.id, originalStart: existing.originalStart },
          result.input,
          scope,
        );
        // 'this' / 'following' create a new event: reminders belong to it.
        const createdEvent = changes.entries.find((e) => e.table === 'events' && e.before === null);
        reminderTarget = createdEvent?.id ?? existing.event.id;
      }
      changes = mergeChanges(changes, await repos.reminders.setFor('event', reminderTarget, form.reminders));
      pushUndo(existing === null ? 'Termin angelegt' : 'Termin geändert', changes);
      router.back();
    } catch (e) {
      setError(`Speichern hat nicht geklappt: ${e instanceof Error ? e.message : String(e)}`);
      setBusy(false);
    }
  }

  async function remove(scope: EditScope) {
    if (existing === null) return;
    setBusy(true);
    try {
      const changes = await repos.events.remove(
        { eventId: existing.event.id, originalStart: existing.originalStart },
        scope,
      );
      pushUndo('Termin gelöscht', changes);
      router.back();
    } catch (e) {
      setError(`Löschen hat nicht geklappt: ${e instanceof Error ? e.message : String(e)}`);
      setBusy(false);
    }
  }

  const toggleReminder = (minutes: number) =>
    update({
      reminders: form.reminders.includes(minutes)
        ? form.reminders.filter((m) => m !== minutes)
        : [...form.reminders, minutes].sort((a, b) => a - b),
    });
  const customValues = form.reminders.filter((m) => !(REMINDER_PRESETS as readonly number[]).includes(m));

  return (
    <FormScreen>
      <TextField
        label="Titel"
        value={form.title}
        onChangeText={(title) => update({ title })}
        autoFocus={existing === null && initial.title === ''}
        placeholder="z. B. Dreh Offenbach"
        maxLength={500}
      />

      <Card title="Bereich">
        <ChipRow>
          {areas.map((area) => (
            <Chip
              key={area.id}
              label={area.name}
              color={area.color}
              selected={form.areaId === area.id}
              onPress={() => update({ areaId: area.id })}
            />
          ))}
        </ChipRow>
      </Card>

      <Card title="Zeit">
        <ToggleRow label="Ganztägig" value={form.allDay} onChange={(allDay) => update({ allDay })} />
        <DateTimeRow
          label="Beginn"
          day={form.startDay}
          time={form.startTime}
          showTime={!form.allDay}
          onDay={(d) => setForm((f) => withStart(f, d, f.startTime))}
          onTime={(t) =>
            setForm((f) => (/^\d{1,2}:\d{2}$/.test(t) ? withStart(f, f.startDay, t) : { ...f, startTime: t }))
          }
        />
        <DateTimeRow
          label="Ende"
          day={form.endDay}
          time={form.endTime}
          showTime={!form.allDay}
          minDay={form.startDay}
          onDay={(endDay) => update({ endDay })}
          onTime={(endTime) => update({ endTime })}
        />
      </Card>

      <RecurrenceEditor
        value={form.recurrence}
        startDay={form.startDay}
        onChange={(recurrence) => update({ recurrence })}
      />

      <Card title="Ort und Notizen">
        <TextField
          label="Ort"
          value={form.location}
          onChangeText={(location) => update({ location })}
          maxLength={500}
        />
        <TextField
          label="Notizen"
          value={form.notes}
          onChangeText={(notes) => update({ notes })}
          multiline
          style={styles.notes}
        />
      </Card>

      <Card title="Anreise">
        <ChipRow>
          <Chip
            label="Standard"
            selected={form.travelMode === null}
            onPress={() => update({ travelMode: null })}
          />
          {TRAVEL_MODES.map((m) => (
            <Chip
              key={m}
              label={TRAVEL_MODE_LABELS[m]}
              selected={form.travelMode === m}
              onPress={() => update({ travelMode: m })}
            />
          ))}
        </ChipRow>
        <View style={styles.twoCols}>
          <View style={styles.flex}>
            <TextField
              label="Fahrzeit (Min.)"
              value={form.travelMinutes}
              onChangeText={(travelMinutes) => update({ travelMinutes })}
              keyboardType="number-pad"
              placeholder="Standard"
              maxLength={4}
            />
          </View>
          <View style={styles.flex}>
            <TextField
              label="Vorbereitung (Min.)"
              value={form.prepMinutes}
              onChangeText={(prepMinutes) => update({ prepMinutes })}
              keyboardType="number-pad"
              placeholder="Standard"
              maxLength={4}
            />
          </View>
        </View>
      </Card>

      <Card title="Erinnerungen">
        <ChipRow>
          {REMINDER_PRESETS.map((m) => (
            <Chip
              key={m}
              label={reminderLabel(m)}
              selected={form.reminders.includes(m)}
              onPress={() => toggleReminder(m)}
            />
          ))}
          {customValues.map((m) => (
            <Chip key={m} label={reminderLabel(m)} selected onPress={() => toggleReminder(m)} />
          ))}
        </ChipRow>
        <View style={styles.inline}>
          <TextInput
            value={customReminder}
            onChangeText={setCustomReminder}
            keyboardType="number-pad"
            maxLength={5}
            placeholder="Minuten"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Eigene Erinnerung in Minuten"
            selectionColor={colors.accent}
            style={[styles.field, styles.customInput]}
          />
          <Button
            label="Hinzufügen"
            variant="secondary"
            disabled={!/^\d+$/.test(customReminder)}
            onPress={() => {
              const minutes = Number(customReminder);
              if (!form.reminders.includes(minutes)) toggleReminder(minutes);
              setCustomReminder('');
            }}
          />
        </View>
      </Card>

      {error !== null && (
        <AppText style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      )}
      <Button
        label="Speichern"
        loading={busy}
        onPress={() => (recurring ? setDialog('save') : void persist('all'))}
      />
      {existing !== null && (
        <Button
          label="Löschen"
          variant="danger"
          disabled={busy}
          onPress={() => (recurring ? setDialog('delete') : void remove('all'))}
        />
      )}

      <ChoiceDialog
        visible={dialog !== null}
        title={dialog === 'delete' ? 'Wiederholenden Termin löschen' : 'Wiederholenden Termin ändern'}
        message={
          dialog === 'save' ? 'Bei „Nur dieser Termin“ wird die Wiederholung nicht geändert.' : undefined
        }
        choices={EDIT_SCOPES.map((s) => ({
          value: s,
          label: EDIT_SCOPE_LABELS[s],
          variant: dialog === 'delete' ? 'danger' : 'secondary',
        }))}
        onCancel={() => setDialog(null)}
        onChoose={(scope) => {
          const action = dialog;
          setDialog(null);
          if (action === 'delete') void remove(scope);
          else void persist(scope);
        }}
      />
    </FormScreen>
  );
}

type EventFormScreenProps = {
  eventId?: string;
  /** Original start of the occurrence being edited. */
  occurrenceStart?: string;
  /** New events: prefilled values. */
  start?: string;
  allDay?: boolean;
  areaId?: string;
  title?: string;
  inboxId?: string;
};

type LoadedData = { areas: Area[]; event: AppEvent | null; reminders: number[] };

function buildSetup(
  data: LoadedData,
  props: EventFormScreenProps,
  mode: ReturnType<typeof useModeStore.getState>['mode'],
) {
  if (data.event === null) {
    const areas = data.areas.filter((a) => !a.archived);
    const areaFromMode = areas.find((a) => matchesMode(a.scope, mode)) ?? areas[0];
    const areaId = props.areaId ?? areaFromMode?.id ?? null;
    const start = props.start !== undefined ? new Date(props.start) : nextFullHour(new Date());
    return {
      areas,
      existing: null,
      initial: newEventForm({
        start,
        allDay: props.allDay,
        areaId,
        title: props.title,
        reminders: data.reminders,
      }),
    };
  }
  const event = data.event;
  const at = new Date(props.occurrenceStart ?? event.start_at);
  const occurrence =
    event.rrule === null
      ? { start: new Date(event.start_at), end: new Date(event.end_at) }
      : (expandEvent(event, { start: at, end: new Date(at.getTime() + 1) }).find(
          (o) => o.originalStart === at.toISOString(),
        ) ?? { start: new Date(event.start_at), end: new Date(event.end_at) });
  return {
    // Archived areas stay selectable for events that already use them.
    areas: data.areas.filter((a) => !a.archived || a.id === event.area_id),
    existing: { event, originalStart: at.toISOString() },
    initial: eventToForm(event, occurrence, data.reminders),
  };
}

/** Builds the form state once: later reloads (e.g. a sync) must not reset what the user typed. */
function EventFormInit({ data, props }: { data: LoadedData; props: EventFormScreenProps }) {
  const mode = useModeStore((s) => s.mode);
  const [setup] = useState(() => buildSetup(data, props, mode));
  return (
    <EventForm
      initial={setup.initial}
      areas={setup.areas}
      existing={setup.existing}
      inboxId={props.inboxId ?? null}
    />
  );
}

export function EventFormScreen(props: EventFormScreenProps) {
  const repos = useRepos();
  const isNew = props.eventId === undefined;
  const loaded = useData(
    ['events', 'areas', 'reminders', 'settings'],
    ['event-form', props.eventId ?? 'new'],
    async (): Promise<LoadedData> => {
      const [areas, defaultReminders] = await Promise.all([
        repos.areas.list({ includeArchived: true }),
        repos.settings.get('default_reminders'),
      ]);
      if (props.eventId === undefined) return { areas, event: null, reminders: defaultReminders };
      const [event, reminders] = await Promise.all([
        repos.events.get(props.eventId),
        repos.reminders.listFor('event', props.eventId),
      ]);
      return {
        areas,
        event: event !== null && event.deleted_at === null ? event : null,
        reminders: reminders.filter((r) => r.kind === 'notification').map((r) => r.offset_minutes),
      };
    },
  );

  const title = isNew ? 'Neuer Termin' : 'Termin';
  const data = loaded.data;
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
  if (!isNew && data.event === null) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        <AppText>Diesen Termin gibt es nicht mehr. Vielleicht wurde er gelöscht.</AppText>
        <Button label="Zurück" variant="secondary" onPress={() => router.back()} />
      </FormScreen>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title }} />
      <EventFormInit
        key={`${props.eventId ?? 'new'}|${props.occurrenceStart ?? ''}`}
        data={data}
        props={props}
      />
    </>
  );
}

const styles = StyleSheet.create({
  dateBlock: {
    gap: space.sm,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  dateLabel: {
    width: 56,
  },
  field: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    color: colors.text,
    fontSize: fontSize.body,
  },
  fieldActive: {
    borderColor: colors.accent,
  },
  timeInput: {
    width: 84,
    textAlign: 'center',
  },
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  numberInput: {
    width: 64,
    textAlign: 'center',
  },
  customInput: {
    flex: 1,
  },
  notes: {
    minHeight: 96,
    paddingTop: space.sm,
    textAlignVertical: 'top',
  },
  twoCols: {
    flexDirection: 'row',
    gap: space.md,
  },
  flex: {
    flex: 1,
  },
  error: {
    color: colors.danger,
  },
});
