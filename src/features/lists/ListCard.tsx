/**
 * One list as a card (PROMPT.md §7.10): open items sortable by dragging the grip, tick off, optional due
 * date, quick add at the bottom, done items collapsed. Tap an item to edit it.
 */
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useRepos } from '@/data/context';
import { useUndoStore } from '@/features/undo/undoStore';
import { colors, fonts, fontSize, radius, space, touchTarget } from '@/shared/theme';
import { AppText } from '@/shared/ui/AppText';
import { DragList } from '@/shared/ui/DragList';
import { IconButton } from '@/shared/ui/IconButton';
import { Check, ChevronDown, ChevronRight, Pencil } from '@/shared/ui/icons';
import type { Day } from '@/shared/utils/wallTime';

import { dueLabel, type DueTone } from './labels';
import type { List, ListItem } from './repository';

const TONE_COLORS: Record<DueTone, string> = {
  overdue: colors.danger,
  today: colors.accent,
  soon: colors.text,
  later: colors.textMuted,
};

export function ItemCheckbox({
  item,
  color,
  onToggle,
}: {
  item: ListItem;
  color: string;
  onToggle: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={item.text}
      accessibilityState={{ checked: item.done }}
      onPress={onToggle}
      hitSlop={8}
      style={styles.checkTouch}
    >
      <View
        style={[
          styles.check,
          { borderColor: item.done ? color : colors.textMuted },
          item.done && { backgroundColor: color },
        ]}
      >
        {item.done && <Check color={colors.onAccent} size={14} strokeWidth={3} />}
      </View>
    </Pressable>
  );
}

export function DueText({ due, today }: { due: Day; today: Day }) {
  const { text, tone } = dueLabel(due, today);
  return (
    <AppText variant="label" style={{ color: TONE_COLORS[tone] }}>
      {text}
    </AppText>
  );
}

export function useToggleItem() {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  return async (item: ListItem) => {
    const changes = await repos.lists.updateItem(item.id, { done: !item.done });
    if (!item.done && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
    pushUndo(item.done ? 'Wieder offen' : 'Erledigt', changes);
  };
}

function ItemRow({
  item,
  list,
  color,
  today,
  handle,
}: {
  item: ListItem;
  list: List;
  color: string;
  today: Day;
  handle?: React.ReactNode;
}) {
  const toggle = useToggleItem();
  return (
    <View style={styles.itemRow}>
      {list.kind === 'checklist' ? (
        <ItemCheckbox item={item} color={color} onToggle={() => void toggle(item)} />
      ) : (
        <View style={styles.bulletTouch}>
          <View style={[styles.bullet, { backgroundColor: color }]} />
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Bearbeiten"
        onPress={() => router.push({ pathname: '/list-item/[id]', params: { id: item.id } })}
        style={({ pressed }) => [styles.itemText, pressed && styles.pressed]}
      >
        <AppText style={item.done ? styles.doneText : undefined}>{item.text}</AppText>
        {item.due_date !== null && !item.done && <DueText due={item.due_date} today={today} />}
      </Pressable>
      {handle}
    </View>
  );
}

export function ListCard({
  list,
  items,
  color,
  today,
}: {
  list: List;
  items: ListItem[];
  color: string;
  today: Day;
}) {
  const repos = useRepos();
  const pushUndo = useUndoStore((s) => s.push);
  const [draft, setDraft] = useState('');
  const [showDone, setShowDone] = useState(false);
  const checklist = list.kind === 'checklist';
  const open = checklist ? items.filter((i) => !i.done) : items;
  const done = checklist ? items.filter((i) => i.done) : [];

  async function add() {
    const text = draft;
    setDraft('');
    await repos.lists.addItem(list.id, text);
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="title" numberOfLines={1}>
            {list.title === '' ? 'Liste' : list.title}
          </AppText>
          {checklist && items.length > 0 && (
            <AppText variant="label" muted>
              {`${done.length}/${items.length}`}
            </AppText>
          )}
        </View>
        <IconButton
          icon={Pencil}
          accessibilityLabel={`${list.title} bearbeiten`}
          size={18}
          onPress={() => router.push({ pathname: '/list-edit', params: { id: list.id } })}
        />
      </View>

      <DragList
        items={open}
        keyOf={(i) => i.id}
        labelOf={(i) => i.text}
        onReorder={(next) =>
          void repos.lists
            .reorderItems(list.id, [...next.map((i) => i.id), ...done.map((i) => i.id)])
            .then((c) => pushUndo('Reihenfolge geändert', c))
        }
        renderItem={(item, handle) => (
          <ItemRow item={item} list={list} color={color} today={today} handle={handle} />
        )}
      />

      <TextInput
        value={draft}
        onChangeText={setDraft}
        onSubmitEditing={() => void add()}
        submitBehavior="submit"
        returnKeyType="done"
        placeholder="Punkt hinzufügen"
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        accessibilityLabel={`Punkt zu ${list.title} hinzufügen`}
        maxLength={500}
        style={styles.add}
      />

      {done.length > 0 && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showDone }}
            onPress={() => setShowDone((v) => !v)}
            style={styles.doneToggle}
          >
            {showDone ? (
              <ChevronDown color={colors.textMuted} size={16} />
            ) : (
              <ChevronRight color={colors.textMuted} size={16} />
            )}
            <AppText variant="small" muted>
              Erledigt ({done.length})
            </AppText>
          </Pressable>
          {showDone && (
            <>
              {done.map((item) => (
                <ItemRow key={item.id} item={item} list={list} color={color} today={today} />
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  void repos.lists.clearDone(list.id).then((c) => pushUndo('Erledigte gelöscht', c))
                }
                style={styles.doneToggle}
              >
                <AppText variant="small" style={styles.danger}>
                  Erledigte löschen
                </AppText>
              </Pressable>
            </>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.xs,
    padding: space.lg,
    paddingRight: space.sm,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  headerText: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  itemRow: { flexDirection: 'row', alignItems: 'center', minHeight: touchTarget },
  checkTouch: { width: 36, height: touchTarget, justifyContent: 'center' },
  check: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bulletTouch: { width: 36, height: touchTarget, justifyContent: 'center', paddingLeft: 8 },
  bullet: { width: 6, height: 6, borderRadius: 3 },
  itemText: { flex: 1, paddingVertical: space.sm, gap: 2 },
  doneText: { color: colors.textMuted, textDecorationLine: 'line-through' },
  pressed: { opacity: 0.6 },
  add: {
    minHeight: touchTarget,
    paddingLeft: 36,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
  doneToggle: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: touchTarget },
  danger: { color: colors.danger },
});
