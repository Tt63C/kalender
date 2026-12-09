/**
 * Create / edit an event (PROMPT.md §7.2, §7.3, §13.12). The form saves through a FormTarget: app
 * events, or on the iPhone iCloud events (ExternalEventScreen.native.tsx). Recurring events ask for
 * the scope ("Nur dieser / dieser und folgende / alle") when saving or deleting.
 */
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { matchesMode } from '@/features/areas/mode';
import { useModeStore } from '@/features/areas/modeStore';
import type { Area } from '@/features/areas/repository';
import { eventKitAvailable } from '@/features/ical/eventKit';
import { createInIcloud } from '@/features/ical/icloudTarget';
import { REMINDER_PRESETS, reminderLabel } from '@/features/reminders/repository';
import { AttachmentsCard } from '@/features/attachments/AttachmentsCard';
import { FilmFields, hasFilmData } from '@/features/film/FilmFields';
import { LinkedNotes } from '@/features/notes/LinkedNotes';
import { formFromTemplate, templateFromEvent, type Template } from '@/features/templates/logic';
import { PackingLists } from '@/features/templates/PackingLists';
import { LinkedPeople } from '@/features/people/LinkedPeople';
import type { NoteTarget } from '@/features/notes/repository';
import { useUndoStore } from '@/features/undo/undoStore';
import { TRAVEL_MODES } from '@/shared/models/enums';
import { colors, fonts, fontSize, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Chip, ChipRow } from '@/shared/ui/Chip';
import { ChoiceDialog } from '@/shared/ui/ChoiceDialog';
import { FormScreen } from '@/shared/ui/FormScreen';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';
import { TextField } from '@/shared/ui/TextField';
import { TimeField } from '@/shared/ui/TimeField';
import { TimeWheel } from '@/shared/ui/TimeWheel';
import { ToggleRow } from '@/shared/ui/ToggleRow';
import { dayOf, isoWeekday, type Day } from '@/shared/utils/wallTime';

import {
  eventToForm,
  formToFields,
  newEventForm,
  nextFullHour,
  withStart,
  type EventFormState,
  type TravelMode,
} from '../eventForm';
import { EDIT_SCOPE_LABELS, EDIT_SCOPES, type AppEvent, type EditScope } from '../eventsRepository';
import { appEventTarget, FormError, newEventTarget, type FormTarget, type SaveResult } from '../formTargets';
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
  const [open, setOpen] = useState<'none' | 'date' | 'time'>('none');
  return (
    <View style={styles.dateBlock}>
      <View style={styles.dateRow}>
        <AppText style={styles.dateLabel}>{label}</AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${formatDay(day)}`}
          onPress={() => setOpen((o) => (o === 'date' ? 'none' : 'date'))}
          style={[styles.field, open === 'date' && styles.fieldActive]}
        >
          <AppText>{formatDay(day)}</AppText>
        </Pressable>
        {showTime && (
          <TimeField
            value={time}
            label={`${label} Uhrzeit`}
            onChange={onTime}
            wheelOpen={open === 'time'}
            onWheelOpenChange={(o) => setOpen(o ? 'time' : 'none')}
          />
        )}
      </View>
      {open === 'date' && (
        <MiniMonth
          value={day}
          minDay={minDay}
          onChange={(d) => {
            onDay(d);
            setOpen('none');
          }}
        />
      )}
      {open === 'time' && showTime && (
        <TimeWheel day={day} value={time} label={`${label} Uhrzeit`} onChange={onTime} />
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
  target: FormTarget;
  isNew: boolean;
  /** Existing events: what linked notes hang on (§7.11). */
  notesTarget?: NoteTarget;
  /** Area that applies while none is chosen (iCloud: the calendar's mapping). */
  defaultAreaId?: string | null;
};

export function EventForm({
  initial,
  areas,
  target,
  isNew,
  notesTarget,
  defaultAreaId = null,
}: EventFormProps) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  // "Standard" = the means of travel from the settings (§13.12), shown on the chip.
  const defaultTravel = useData(['settings'], ['setting', 'default_travel_mode'], () =>
    repos.settings.get('default_travel_mode'),
  );
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<'save' | 'delete' | null>(null);
  const [customReminder, setCustomReminder] = useState('');

  const filmArea = areas.find((a) => a.id === (form.areaId ?? defaultAreaId))?.film_enabled === true;

  const update = (patch: Partial<EventFormState>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError(null);
  };

  async function run(action: () => Promise<SaveResult>, failure: string) {
    setBusy(true);
    try {
      const result = await action();
      if (result.undoable) pushUndo(result.label, result.changes, result.revert);
      router.back();
    } catch (e) {
      setError(
        e instanceof FormError ? e.message : `${failure}: ${e instanceof Error ? e.message : String(e)}`,
      );
      setBusy(false);
    }
  }

  async function saveAsTemplate() {
    const fields = formToFields(form);
    if (!fields.ok) {
      setError(fields.error);
      return;
    }
    const areaId = form.areaId ?? defaultAreaId;
    if (areaId === null) {
      setError('Wähle zuerst einen Bereich für die Vorlage.');
      return;
    }
    const checklist: string[] = [];
    if (notesTarget !== undefined && notesTarget.type !== 'person') {
      const lists = await repos.lists.forTarget({ type: notesTarget.type, ref: notesTarget.ref });
      const items = await repos.lists.itemsByList(lists.map((l) => l.id));
      for (const list of lists) checklist.push(...(items.get(list.id) ?? []).map((i) => i.text));
    }
    const created = await repos.templates.create(
      templateFromEvent(fields.fields, areaId, form.reminders, checklist),
    );
    pushUndo('Vorlage gespeichert', created.changes);
    router.push({ pathname: '/template-edit', params: { id: created.id } });
  }

  const persist = (scope: EditScope) =>
    void run(() => target.save(form, scope), 'Speichern hat nicht geklappt');
  const remove = target.remove;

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
        autoFocus={isNew && initial.title === ''}
        placeholder="z. B. Dreh Offenbach"
        maxLength={500}
      />

      <Card title="Bereich">
        <ChipRow>
          {target.areaOptional && (
            <Chip
              label="Wie Kalender"
              selected={form.areaId === null}
              onPress={() => update({ areaId: null })}
            />
          )}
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
          onTime={(t) => setForm((f) => withStart(f, f.startDay, t))}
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

      {target.recurrenceEditable ? (
        <RecurrenceEditor
          value={form.recurrence}
          startDay={form.startDay}
          onChange={(recurrence) => update({ recurrence })}
        />
      ) : (
        target.recurring && (
          <Card title="Wiederholung">
            <AppText muted>
              {form.recurrence !== null ? `${describeRule(form.recurrence, form.startDay)}. ` : ''}
              Die Regel änderst du in Apple Kalender.
            </AppText>
          </Card>
        )
      )}

      {(filmArea || hasFilmData(form)) && (
        <FilmFields value={form} startDay={form.startDay} endDay={form.endDay} onChange={update} />
      )}

      <Card title="Ort und Notizen">
        <TextField
          label={filmArea ? 'Motiv / Ort' : 'Ort'}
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
            label={
              defaultTravel.data === undefined
                ? 'Standard'
                : `Standard (${TRAVEL_MODE_LABELS[defaultTravel.data]})`
            }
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

      {notesTarget !== undefined && !isNew && notesTarget.type !== 'person' && (
        <PackingLists
          target={{ type: notesTarget.type, ref: notesTarget.ref }}
          areaId={form.areaId ?? defaultAreaId}
          color={areas.find((a) => a.id === (form.areaId ?? defaultAreaId))?.color}
        />
      )}
      {notesTarget !== undefined && !isNew && notesTarget.type !== 'person' && (
        <LinkedPeople target={{ type: notesTarget.type, ref: notesTarget.ref }} />
      )}
      {notesTarget !== undefined && !isNew && <LinkedNotes target={notesTarget} areaId={form.areaId} />}
      {notesTarget !== undefined && !isNew && notesTarget.type !== 'person' && (
        <AttachmentsCard owner={{ type: notesTarget.type, ref: notesTarget.ref }} />
      )}

      {error !== null && (
        <AppText style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      )}
      <Button
        label="Speichern"
        loading={busy}
        onPress={() => (target.recurring ? setDialog('save') : persist('all'))}
      />
      {!isNew && (
        <Button
          label="Als Vorlage speichern"
          variant="secondary"
          disabled={busy}
          onPress={() => void saveAsTemplate()}
        />
      )}
      {remove !== null && (
        <Button
          label="Löschen"
          variant="danger"
          disabled={busy}
          onPress={() =>
            target.recurring
              ? setDialog('delete')
              : void run(() => remove('all'), 'Löschen hat nicht geklappt')
          }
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
          if (action === 'delete' && remove !== null) {
            void run(() => remove(scope), 'Löschen hat nicht geklappt');
          } else if (action === 'save') {
            persist(scope);
          }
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
  /** New events: start from this template (PROMPT.md §13.4). */
  templateId?: string;
};

type LoadedData = {
  areas: Area[];
  event: AppEvent | null;
  reminders: number[];
  template: Template | null;
};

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
    if (data.template !== null) {
      const template = data.template;
      return {
        areas,
        existing: null,
        initial: formFromTemplate(template, props.start !== undefined ? dayOf(start) : null, new Date()),
      };
    }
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
  const repos = useRepos();
  const mode = useModeStore((s) => s.mode);
  const [setup] = useState(() => {
    const built = buildSetup(data, props, mode);
    const target =
      built.existing === null
        ? newEventTarget(
            repos,
            props.inboxId ?? null,
            eventKitAvailable ? createInIcloud(repos) : null,
            data.template,
          )
        : appEventTarget(repos, built.existing.event, built.existing.originalStart);
    return { ...built, target };
  });
  return (
    <EventForm
      initial={setup.initial}
      areas={setup.areas}
      target={setup.target}
      isNew={setup.existing === null}
      notesTarget={setup.existing === null ? undefined : { type: 'event', ref: setup.existing.event.id }}
    />
  );
}

export function EventFormScreen(props: EventFormScreenProps) {
  const repos = useRepos();
  const isNew = props.eventId === undefined;
  const loaded = useData(
    ['events', 'areas', 'reminders', 'settings'],
    ['event-form', props.eventId ?? 'new', props.templateId ?? ''],
    async (): Promise<LoadedData> => {
      const [areas, defaultReminders] = await Promise.all([
        repos.areas.list({ includeArchived: true }),
        repos.settings.get('default_reminders'),
      ]);
      if (props.eventId === undefined) {
        const template = props.templateId === undefined ? null : await repos.templates.get(props.templateId);
        return {
          areas,
          event: null,
          reminders: defaultReminders,
          template: template !== null && template.deleted_at === null ? template : null,
        };
      }
      const [event, reminders] = await Promise.all([
        repos.events.get(props.eventId),
        repos.reminders.listFor('event', props.eventId),
      ]);
      return {
        areas,
        event: event !== null && event.deleted_at === null ? event : null,
        reminders: reminders.filter((r) => r.kind === 'notification').map((r) => r.offset_minutes),
        template: null,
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
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
  fieldActive: {
    borderColor: colors.accent,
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
