/**
 * Universal capture (PROMPT.md §13.2): one line with keyboard focus. The text is recognized while typing
 * (date/time → Termin, "-"/"[]"/"!" → Aufgabe, otherwise Notiz in der Inbox); a chip shows the type and a
 * tap changes it before saving.
 */
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { matchesMode } from '@/features/areas/mode';
import { useModeStore } from '@/features/areas/modeStore';
import { formatTime } from '@/features/calendar/items';
import type { CaptureKind } from '@/features/capture/parse';
import { recognize } from '@/features/capture/parse';
import { CaptureError, saveCapture } from '@/features/capture/save';
import { eventKitAvailable } from '@/features/ical/eventKit';
import { createInIcloud } from '@/features/ical/icloudTarget';
import { dueLabel } from '@/features/lists/labels';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, fonts, fontSize, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Chip, ChipRow } from '@/shared/ui/Chip';
import { formatLongDate } from '@/shared/utils/date';
import { useNow } from '@/shared/utils/useNow';
import { today } from '@/shared/utils/wallTime';

import { closeCapture } from './QuickCapture';
import { INBOX_MAX_LENGTH } from './repository';

const KIND_LABELS: Record<CaptureKind, string> = { event: 'Termin', task: 'Aufgabe', note: 'Notiz' };
const KINDS: CaptureKind[] = ['event', 'task', 'note'];

export function CaptureSheet() {
  const repos = useRepos();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const mode = useModeStore((s) => s.mode);
  const pushUndo = useUndoStore((s) => s.push);
  const [text, setText] = useState('');
  const [override, setOverride] = useState<CaptureKind | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const context = useData(['areas', 'people', 'settings', 'templates'], ['capture-context'], async () => {
    const [areas, people, reminders, templates] = await Promise.all([
      repos.areas.list(),
      repos.people.list(''),
      repos.settings.get('default_reminders'),
      repos.templates.list(),
    ]);
    return { areas, people, reminders, templates };
  });
  const areas = useMemo(() => context.data?.areas ?? [], [context.data]);
  const people = useMemo(() => context.data?.people ?? [], [context.data]);
  const rec = useMemo(() => recognize(text, { now, areas, people }), [text, now, areas, people]);
  const kind = override ?? rec.kind;
  const defaultArea = areas.find((a) => matchesMode(a.scope, mode)) ?? areas[0];
  const area = areas.find((a) => a.id === (rec.areaId ?? defaultArea?.id));

  async function save() {
    if (text.trim() === '' || saving) return;
    setSaving(true);
    setError(null);
    try {
      const result = await saveCapture(repos, text, rec, kind, {
        source: Platform.OS === 'web' ? 'web' : 'app',
        defaultAreaId: defaultArea?.id ?? null,
        reminders: context.data?.reminders ?? [],
        now: new Date(),
        createInIcloud: eventKitAvailable ? createInIcloud(repos) : null,
      });
      if (result.undoable) pushUndo(result.label, result.changes, result.revert);
      closeCapture();
    } catch (e) {
      setError(
        e instanceof CaptureError
          ? e.message
          : 'Speichern hat nicht geklappt. Bitte versuche es noch einmal.',
      );
      setSaving(false);
    }
  }

  const details: string[] = [];
  if (kind === 'event') {
    if (rec.start === null) details.push('Nächste volle Stunde');
    else if (rec.allDay) details.push(`${formatLongDate(rec.start)} · ganztägig`);
    else
      details.push(
        `${formatLongDate(rec.start)} · ${formatTime(rec.start)}${rec.end !== null ? `–${formatTime(rec.end)}` : ''}`,
      );
  }
  if (kind === 'task' && rec.dueDay !== null) details.push(`fällig ${dueLabel(rec.dueDay, today(now)).text}`);
  if (kind !== 'note' && area !== undefined)
    details.push(kind === 'task' ? `Aufgaben · ${area.name}` : area.name);
  if (kind === 'note')
    details.push(rec.areaId !== null && area !== undefined ? `Inbox · ${area.name}` : 'Inbox');
  if (kind === 'event' && rec.personIds.length > 0) {
    details.push(rec.personIds.map((id) => people.find((p) => p.id === id)?.name ?? '').join(', '));
  }
  const warnings = [
    ...(rec.unknownArea !== null ? [`Bereich „${rec.unknownArea}“ gibt es nicht`] : []),
    ...rec.unknownPeople.map((p) => `Person „${p}“ gibt es nicht`),
  ];

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + space.lg }]}>
      <AppText variant="title">Erfassen</AppText>
      <TextInput
        autoFocus
        value={text}
        onChangeText={(t) => {
          setText(t);
          setError(null);
        }}
        onSubmitEditing={() => void save()}
        returnKeyType="done"
        submitBehavior="submit"
        maxLength={INBOX_MAX_LENGTH}
        placeholder="z. B. Do 7 Uhr Dreh #Arbeit"
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        accessibilityLabel="Eingabe"
        accessibilityHint="Datum und Uhrzeit ergeben einen Termin, Bindestrich eine Aufgabe, sonst eine Notiz in der Inbox"
        style={styles.input}
      />
      {text.trim() !== '' && (
        <View style={styles.preview}>
          <ChipRow>
            {KINDS.map((k) => (
              <Chip key={k} label={KIND_LABELS[k]} selected={kind === k} onPress={() => setOverride(k)} />
            ))}
          </ChipRow>
          {rec.title !== '' && kind !== 'note' && <AppText numberOfLines={2}>{rec.title}</AppText>}
          <AppText variant="mono" muted>
            {details.filter((d) => d !== '').join(' · ')}
          </AppText>
          {warnings.map((w) => (
            <AppText key={w} variant="small" style={styles.warning}>
              {w}
            </AppText>
          ))}
        </View>
      )}
      {(context.data?.templates ?? []).length > 0 && (
        <View style={styles.preview}>
          <AppText variant="label" muted>
            VORLAGEN
          </AppText>
          <ChipRow>
            {(context.data?.templates ?? []).map((t) => (
              <Chip
                key={t.id}
                label={t.title}
                color={areas.find((a) => a.id === t.area_id)?.color}
                selected={false}
                onPress={() => router.replace({ pathname: '/event/new', params: { templateId: t.id } })}
              />
            ))}
          </ChipRow>
        </View>
      )}
      {error !== null && (
        <AppText variant="small" style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      )}
      <View style={styles.buttons}>
        <View style={styles.flex}>
          <Button label="Abbrechen" variant="secondary" onPress={closeCapture} />
        </View>
        <View style={styles.flex}>
          <Button
            label="Speichern"
            loading={saving}
            disabled={text.trim() === '' || context.data === undefined}
            onPress={() => void save()}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: space.lg,
    gap: space.md,
    backgroundColor: colors.surface,
  },
  input: {
    minHeight: touchTarget,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
  preview: { gap: space.sm },
  warning: { color: colors.danger },
  error: {
    color: colors.danger,
  },
  buttons: {
    flexDirection: 'row',
    gap: space.md,
  },
  flex: {
    flex: 1,
  },
});
