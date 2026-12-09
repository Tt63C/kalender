/** Pure helpers for drag-to-reorder lists (see DragList). */

/**
 * Index the dragged row lands on: it passes a neighbour once it has moved more than half of that
 * neighbour's height.
 */
export function dropIndex(heights: number[], from: number, dy: number): number {
  let index = from;
  let travelled = 0;
  if (dy > 0) {
    for (let i = from + 1; i < heights.length; i += 1) {
      const h = heights[i] ?? 0;
      if (dy > travelled + h / 2) {
        index = i;
        travelled += h;
      } else break;
    }
  } else if (dy < 0) {
    for (let i = from - 1; i >= 0; i -= 1) {
      const h = heights[i] ?? 0;
      if (-dy > travelled + h / 2) {
        index = i;
        travelled += h;
      } else break;
    }
  }
  return index;
}

/** How far a non-dragged row moves while another row is dragged from `from` to `to`. */
export function shiftFor(index: number, from: number, to: number, draggedHeight: number): number {
  if (from < to && index > from && index <= to) return -draggedHeight;
  if (from > to && index < from && index >= to) return draggedHeight;
  return 0;
}

export function reordered<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  const [moved] = next.splice(from, 1);
  if (moved === undefined) return items;
  next.splice(to, 0, moved);
  return next;
}
