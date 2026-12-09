/**
 * Note editor (PROMPT.md §7.11): title, Markdown body with a small toolbar, preview with tickable tasks,
 * area link. Saves automatically while typing (the first save creates the note) and when leaving.
 */
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useData } from '@/data/useData';
import { AttachmentsCard } from '@/features/attachments/AttachmentsCard';
import { useUndoStore } from '@/features/undo/undoStore';
import { applyFormat, continueList, type FormatKind, type Selection } from '@/shared/markdown/format';
import { Markdown } from '@/shared/markdown/Markdown';
import { toggleTask } from '@/shared/markdown/parse';
import { colors, fonts, fontSize, radius, space } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { Card } from '@/shared/ui/Card';
import { Chip } from '@/shared/ui/Chip';
import { FormScreen } from '@/shared/ui/FormScreen';
import { IconButton } from '@/shared/ui/IconButton';
import { Trash } from '@/shared/ui/icons';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';

import { NOTE_BODY_MAX, NOTE_TITLE_MAX, type Note, type NoteInput, type NoteTarget } from './repository';
import { TargetLabel } from './TargetLabel';

const SAVE_DELAY_MS = 700;

const TOOLS: { kind: FormatKind; label: string; text: string }[] = [
  { kind: 'heading', label: 'Überschrift', text: 'H' },
  { kind: 'bold', label: 'Fett', text: 'B' },
  { kind: 'italic', label: 'Kursiv', text: 'I' },
  { kind: 'bullet', label: 'Aufzählung', text: '•' },
  { kind: 'task', label: 'Aufgabe', text: '☐' },
];

export function NoteEditorScreen({
  noteId,
  areaId,
  target,
}: {
  noteId: string | undefined;
  areaId?: string;
  target?: NoteTarget;
}) {
  const repos = useRepos();
  const existing = useData(['notes'], ['note', noteId], () =>
    noteId === undefined ? Promise.resolve(null) : repos.notes.get(noteId),
  );
  if (noteId !== undefined && existing.data === undefined) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'Notiz' }} />
        {existing.error !== null ? (
          <AppText>Die Notiz konnte nicht geladen werden.</AppText>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </FormScreen>
    );
  }
  const note = existing.data ?? null;
  if (noteId !== undefined && (note === null || note.deleted_at !== null)) {
    return (
      <FormScreen>
        <Stack.Screen options={{ title: 'Notiz' }} />
        <AppText>Diese Notiz gibt es nicht mehr.</AppText>
      </FormScreen>
    );
  }
  return <Editor key={note?.id ?? 'new'} note={note} areaId={areaId ?? null} target={target ?? null} />;
}

function inputOf(note: Note | null, areaId: string | null, target: NoteTarget | null): NoteInput {
  if (note === null) return { title: '', body_md: '', area_id: areaId, target };
  return {
    title: note.title,
    body_md: note.body_md,
    area_id: note.area_id,
    target:
      note.target_type !== null && note.target_ref !== null
        ? { type: note.target_type, ref: note.target_ref }
        : null,
  };
}

function Editor({
  note,
  areaId,
  target,
}: {
  note: Note | null;
  areaId: string | null;
  target: NoteTarget | null;
}) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const areas = useData(['areas'], ['areas', 'active'], () => repos.areas.list());
  const [form, setForm] = useState<NoteInput>(() => inputOf(note, areaId, target));
  const [mode, setMode] = useState<'edit' | 'preview'>(
    note !== null && note.body_md.trim() !== '' ? 'preview' : 'edit',
  );
  // The cursor is tracked in a ref; `forced` is only set for one render after a toolbar action
  // (a permanently controlled selection makes the iOS cursor jump while typing).
  const selection = useRef<Selection>({ start: 0, end: 0 });
  const [forced, setForced] = useState<Selection | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const idRef = useRef<string | null>(note?.id ?? null);
  // Rendered copy of the id: attachments need a saved note.
  const [savedId, setSavedId] = useState<string | null>(note?.id ?? null);
  const latest = useRef(form);
  const saved = useRef(JSON.stringify(form));
  const chain = useRef(Promise.resolve());

  // Saves the latest form if it changed; the first non-empty save creates the note.
  const flush = () => {
    chain.current = chain.current
      .then(async () => {
        const current = latest.current;
        const json = JSON.stringify(current);
        if (json === saved.current) return;
        if (idRef.current === null) {
          if (current.title.trim() === '' && current.body_md.trim() === '') return;
          idRef.current = (await repos.notes.create(current)).id;
          setSavedId(idRef.current);
        } else {
          await repos.notes.update(idRef.current, current);
        }
        saved.current = json;
        setError(null);
      })
      .catch(() => setError('Speichern hat nicht geklappt. Deine Änderungen bleiben hier stehen.'));
  };

  useEffect(() => {
    latest.current = form;
    const timer = setTimeout(flush, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
    // flush only reads refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  // Save when leaving the screen.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => flush(), []);

  const setBody = (body_md: string) => setForm((f) => ({ ...f, body_md }));

  function format(kind: FormatKind) {
    const result = applyFormat(form.body_md, selection.current, kind);
    setBody(result.text);
    selection.current = result.selection;
    setForced(result.selection);
  }

  async function remove() {
    const id = idRef.current;
    if (id === null) {
      router.back();
      return;
    }
    await chain.current;
    saved.current = JSON.stringify(latest.current);
    pushUndo('Notiz gelöscht', await repos.notes.remove(id));
    router.back();
  }

  return (
    <FormScreen>
      <Stack.Screen
        options={{
          title: note === null ? 'Neue Notiz' : 'Notiz',
          headerRight: () => (
            <IconButton icon={Trash} accessibilityLabel="Notiz löschen" onPress={() => void remove()} />
          ),
        }}
      />
      <TextInput
        value={form.title}
        onChangeText={(title) => setForm((f) => ({ ...f, title }))}
        placeholder="Titel"
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        accessibilityLabel="Titel"
        maxLength={NOTE_TITLE_MAX}
        style={styles.title}
      />
      {form.target !== null && <TargetLabel target={form.target} />}
      <SegmentedControl
        accessibilityLabel="Ansicht"
        options={[
          { value: 'edit', label: 'Schreiben' },
          { value: 'preview', label: 'Vorschau' },
        ]}
        value={mode}
        onChange={setMode}
      />
      {mode === 'edit' ? (
        <>
          <View style={styles.toolbar}>
            {TOOLS.map((tool) => (
              <Pressable
                key={tool.kind}
                accessibilityRole="button"
                accessibilityLabel={tool.label}
                onPress={() => format(tool.kind)}
                style={({ pressed }) => [styles.tool, pressed && styles.pressed]}
              >
                <AppText variant="bodyStrong">{tool.text}</AppText>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={form.body_md}
            onChangeText={(next) => {
              const continued = continueList(form.body_md, next);
              if (continued === null) {
                setBody(next);
                return;
              }
              setBody(continued.text);
              selection.current = { start: continued.cursor, end: continued.cursor };
              setForced(selection.current);
            }}
            selection={forced}
            onSelectionChange={(e) => {
              selection.current = e.nativeEvent.selection;
              if (forced !== undefined) setForced(undefined);
            }}
            multiline
            autoFocus={note === null}
            placeholder={'Schreib los … Markdown geht: # Überschrift, **fett**, - [ ] Aufgabe'}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.accent}
            accessibilityLabel="Text der Notiz"
            maxLength={NOTE_BODY_MAX}
            style={styles.body}
          />
        </>
      ) : (
        <Pressable
          accessibilityHint="Zum Bearbeiten tippen"
          onPress={() => setMode('edit')}
          style={styles.preview}
        >
          {form.body_md.trim() === '' ? (
            <AppText muted>Noch kein Text. Tippe zum Schreiben.</AppText>
          ) : (
            <Markdown
              source={form.body_md}
              onToggleTask={(line) => setBody(toggleTask(form.body_md, line))}
            />
          )}
        </Pressable>
      )}
      {error !== null && <AppText style={styles.error}>{error}</AppText>}
      {(areas.data ?? []).length > 0 && (
        <Card title="Bereich">
          <View style={styles.chips}>
            {(areas.data ?? []).map((area) => (
              <Chip
                key={area.id}
                label={area.name}
                color={area.color}
                selected={form.area_id === area.id}
                onPress={() => setForm((f) => ({ ...f, area_id: f.area_id === area.id ? null : area.id }))}
              />
            ))}
          </View>
        </Card>
      )}
      {savedId !== null && <AttachmentsCard owner={{ type: 'note', ref: savedId }} />}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: colors.text,
    fontFamily: fonts.extrabold,
    fontSize: fontSize.headline,
    paddingVertical: space.xs,
  },
  toolbar: { flexDirection: 'row', gap: space.xs },
  tool: {
    minWidth: 44,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
  },
  pressed: { opacity: 0.6 },
  body: {
    minHeight: 260,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
    lineHeight: 24,
    textAlignVertical: 'top',
  },
  preview: {
    minHeight: 120,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  error: { color: colors.danger },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
