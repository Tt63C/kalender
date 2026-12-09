/** Edit or create a template (PROMPT.md §13.4): all defaults, packing list and linked habit. */
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import type { Area } from '@/features/areas/repository';
import { TRAVEL_MODE_LABELS } from '@/features/calendar/ui/EventFormScreen';
import { FILM_STATUS_LABELS } from '@/features/film/logic';
import { REMINDER_PRESETS, reminderLabel } from '@/features/reminders/repository';
import { useUndoStore } from '@/features/undo/undoStore';
import { FILM_STATUSES, TRAVEL_MODES } from '@/shared/models/enums';
import { colors } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Chip, ChipRow } from '@/shared/ui/Chip';
import { FormScreen } from '@/shared/ui/FormScreen';
import { TextField } from '@/shared/ui/TextField';

import { draftToInput, toDraft, type Draft } from './draft';
import type { Template } from './logic';

type Habit = { id: string; title: string };

function TemplateForm({
  template,
  areas,
  habits,
}: {
  template: Template | null;
  areas: Area[];
  habits: Habit[];
}) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const [d, setD] = useState(() => toDraft(template, areas));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const update = (patch: Partial<Draft>) => {
    setD((x) => ({ ...x, ...patch }));
    setError(null);
  };
  const filmArea = areas.find((a) => a.id === d.areaId)?.film_enabled === true;

  async function save() {
    const input = draftToInput(d, filmArea);
    if (typeof input === 'string') {
      setError(input);
      return;
    }
    setBusy(true);
    try {
      if (template === null) pushUndo('Vorlage angelegt', (await repos.templates.create(input)).changes);
      else pushUndo('Vorlage geändert', await repos.templates.update(template.id, input));
      router.back();
    } catch {
      setError('Speichern hat nicht geklappt.');
      setBusy(false);
    }
  }

  async function remove() {
    if (template === null) return;
    pushUndo('Vorlage gelöscht', await repos.templates.remove(template.id));
    router.back();
  }

  return (
    <FormScreen>
      <TextField
        label="Name"
        value={d.title}
        onChangeText={(title) => update({ title })}
        maxLength={200}
        autoFocus={template === null}
      />
      <Card title="Bereich">
        <ChipRow>
          {areas.map((a) => (
            <Chip
              key={a.id}
              label={a.name}
              color={a.color}
              selected={d.areaId === a.id}
              onPress={() => update({ areaId: a.id })}
            />
          ))}
        </ChipRow>
      </Card>
      <Card title="Zeit">
        <TextField
          label="Dauer in Minuten"
          value={d.duration}
          onChangeText={(duration) => update({ duration })}
          keyboardType="number-pad"
        />
        <TextField
          label="Startzeit (optional)"
          value={d.start}
          onChangeText={(start) => update({ start })}
          placeholder="z. B. 08:00"
          keyboardType="numbers-and-punctuation"
        />
      </Card>
      <Card title="Erinnerungen">
        <ChipRow>
          {REMINDER_PRESETS.map((m) => (
            <Chip
              key={m}
              label={reminderLabel(m)}
              selected={d.reminders.includes(m)}
              onPress={() =>
                update({
                  reminders: d.reminders.includes(m)
                    ? d.reminders.filter((x) => x !== m)
                    : [...d.reminders, m].sort((a, b) => a - b),
                })
              }
            />
          ))}
        </ChipRow>
      </Card>
      <Card title="Anreise">
        <ChipRow>
          {TRAVEL_MODES.map((m) => (
            <Chip
              key={m}
              label={TRAVEL_MODE_LABELS[m]}
              selected={d.travelMode === m}
              onPress={() => update({ travelMode: d.travelMode === m ? null : m })}
            />
          ))}
        </ChipRow>
        <TextField
          label="Vorbereitung in Minuten"
          value={d.prep}
          onChangeText={(prep) => update({ prep })}
          keyboardType="number-pad"
        />
      </Card>
      {filmArea && (
        <Card title="Film">
          <ChipRow>
            {FILM_STATUSES.map((s) => (
              <Chip
                key={s}
                label={FILM_STATUS_LABELS[s]}
                selected={d.filmStatus === s}
                onPress={() => update({ filmStatus: d.filmStatus === s ? null : s })}
              />
            ))}
          </ChipRow>
          <TextField
            label="Call: Minuten vor Beginn"
            value={d.callBefore}
            onChangeText={(callBefore) => update({ callBefore })}
            keyboardType="number-pad"
          />
          <TextField
            label="Wrap: Minuten nach Beginn"
            value={d.wrapAfter}
            onChangeText={(wrapAfter) => update({ wrapAfter })}
            keyboardType="number-pad"
          />
        </Card>
      )}
      <Card title="Packliste">
        <TextField
          label="Ein Punkt pro Zeile"
          value={d.checklist}
          onChangeText={(checklist) => update({ checklist })}
          multiline
          style={styles.checklist}
        />
        <AppText variant="small" muted>
          Jeder Termin aus dieser Vorlage bekommt eine eigene, frische Checkliste.
        </AppText>
      </Card>
      {habits.length > 0 && (
        <Card title="Habit">
          <ChipRow>
            {habits.map((h) => (
              <Chip
                key={h.id}
                label={h.title}
                selected={d.habitId === h.id}
                onPress={() => update({ habitId: d.habitId === h.id ? null : h.id })}
              />
            ))}
          </ChipRow>
          <AppText variant="small" muted>
            Nach dem Termin wird das Habit für den Tag abgehakt. Im Check-in kannst du es korrigieren.
          </AppText>
        </Card>
      )}
      {error !== null && <AppText style={styles.error}>{error}</AppText>}
      <Button label="Speichern" loading={busy} onPress={() => void save()} />
      {template !== null && (
        <Button label="Vorlage löschen" variant="secondary" onPress={() => void remove()} />
      )}
    </FormScreen>
  );
}

export function TemplateEditScreen({ templateId }: { templateId?: string }) {
  const repos = useRepos();
  const data = useData(['templates', 'areas', 'habits'], ['template-edit', templateId ?? 'new'], async () => {
    const [template, areas, habits] = await Promise.all([
      templateId === undefined ? Promise.resolve(null) : repos.templates.get(templateId),
      repos.areas.list(),
      repos.habits.list(),
    ]);
    return {
      template,
      areas,
      habits: habits.filter((h) => h.active).map((h) => ({ id: h.id, title: h.title })),
    };
  });
  const title = templateId === undefined ? 'Neue Vorlage' : 'Vorlage';
  if (data.data === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        <ActivityIndicator color={colors.accent} />
      </FormScreen>
    );
  }
  const { template, areas, habits } = data.data;
  if (templateId !== undefined && (template === null || template.deleted_at !== null)) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title }} />
        <AppText>Diese Vorlage gibt es nicht mehr.</AppText>
      </FormScreen>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title }} />
      <TemplateForm template={template} areas={areas} habits={habits} />
    </>
  );
}

const styles = StyleSheet.create({
  checklist: { minHeight: 120, textAlignVertical: 'top' },
  error: { color: colors.danger },
});
