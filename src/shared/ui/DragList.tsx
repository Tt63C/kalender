/**
 * Vertical list sortable by dragging a grip handle (PROMPT.md §7.10). Works with touch (iPhone) and
 * mouse (PWA). Rows may have different heights. VoiceOver: the handle offers "Nach oben"/"Nach unten".
 * Small lists only (state updates on the JS thread).
 */
import * as Haptics from 'expo-haptics';
import { useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { colors, radius, touchTarget } from '@/shared/theme';

import { dropIndex, reordered, shiftFor } from './dragOrder';
import { GripVertical } from './icons';

type Drag = { from: number; dy: number };

type DragListProps<T> = {
  items: T[];
  keyOf: (item: T) => string;
  /** The row content; `handle` is the grip to place at the row's end. */
  renderItem: (item: T, handle: ReactNode) => ReactNode;
  /** Spoken name of an item for the handle ("<name> verschieben"). */
  labelOf: (item: T) => string;
  onReorder: (items: T[]) => void;
};

function tick() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
}

function Handle({
  label,
  index,
  count,
  onStart,
  onMove,
  onEnd,
  onStep,
}: {
  label: string;
  index: number;
  count: number;
  onStart: () => void;
  onMove: (dy: number) => void;
  onEnd: (cancelled: boolean) => void;
  onStep: (to: number) => void;
}) {
  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 2,
    onActivate: () => onStart(),
    onUpdate: (e) => onMove(e.translationY),
    onDeactivate: (e) => onEnd(e.canceled),
  });
  return (
    <GestureDetector gesture={pan}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`${label} verschieben`}
        accessibilityActions={[
          { name: 'increment', label: 'Nach oben' },
          { name: 'decrement', label: 'Nach unten' },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment' && index > 0) onStep(index - 1);
          if (e.nativeEvent.actionName === 'decrement' && index < count - 1) onStep(index + 1);
        }}
        style={styles.handle}
      >
        <GripVertical color={colors.textMuted} size={18} />
      </View>
    </GestureDetector>
  );
}

export function DragList<T>({ items, keyOf, renderItem, labelOf, onReorder }: DragListProps<T>) {
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [drag, setDrag] = useState<Drag | null>(null);
  const lastTarget = useRef<number | null>(null);
  // Latest translation, read when the gesture ends (callbacks may be from an earlier render).
  const lastDy = useRef(0);

  const heightList = () => items.map((i) => heights[keyOf(i)] ?? touchTarget);
  const target = drag === null ? null : dropIndex(heightList(), drag.from, drag.dy);
  const draggedHeight = drag === null ? 0 : (heightList()[drag.from] ?? 0);

  return (
    <View>
      {items.map((item, index) => {
        const key = keyOf(item);
        const active = drag !== null && drag.from === index;
        const offset =
          drag === null || target === null
            ? 0
            : active
              ? drag.dy
              : shiftFor(index, drag.from, target, draggedHeight);
        const handle = (
          <Handle
            label={labelOf(item)}
            index={index}
            count={items.length}
            onStart={() => {
              lastTarget.current = index;
              lastDy.current = 0;
              setDrag({ from: index, dy: 0 });
              tick();
            }}
            onMove={(dy) => {
              const next = dropIndex(heightList(), index, dy);
              if (next !== lastTarget.current) {
                lastTarget.current = next;
                tick();
              }
              lastDy.current = dy;
              setDrag({ from: index, dy });
            }}
            onEnd={(cancelled) => {
              const to = dropIndex(heightList(), index, lastDy.current);
              setDrag(null);
              lastTarget.current = null;
              if (!cancelled && to !== index) onReorder(reordered(items, index, to));
            }}
            onStep={(to) => onReorder(reordered(items, index, to))}
          />
        );
        return (
          <View
            key={key}
            onLayout={(e) => {
              const h = e.nativeEvent.layout.height;
              setHeights((prev) => (prev[key] === h ? prev : { ...prev, [key]: h }));
            }}
            style={[{ transform: [{ translateY: offset }] }, active && styles.active]}
          >
            {renderItem(item, handle)}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  handle: {
    width: touchTarget,
    height: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: {
    zIndex: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
    boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
  },
});
