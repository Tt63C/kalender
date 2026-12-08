/**
 * Side-by-side layout of overlapping events in a day column (PROMPT.md §7.2 "Anzeige von Überschneidungen").
 * Pure function: minutes in, columns out.
 */

export type TimedBlock = {
  id: string;
  /** Minutes since local midnight, clipped to the day by the caller. */
  startMin: number;
  endMin: number;
};

export type PlacedBlock = TimedBlock & {
  /** 0-based column inside its overlap group. */
  column: number;
  /** Number of columns of the overlap group. */
  columns: number;
};

/** Blocks shorter than this still occupy this much height, so they must not overlap visually either. */
export const MIN_BLOCK_MINUTES = 15;

function visualEnd(b: TimedBlock): number {
  return Math.max(b.endMin, b.startMin + MIN_BLOCK_MINUTES);
}

/**
 * Greedy column assignment per group of transitively overlapping blocks.
 * Sorted by start, longer first, then id for stable output.
 */
export function layoutDay(blocks: TimedBlock[]): PlacedBlock[] {
  const sorted = [...blocks].sort(
    (a, b) => a.startMin - b.startMin || visualEnd(b) - visualEnd(a) || a.id.localeCompare(b.id),
  );
  const placed: PlacedBlock[] = [];
  let group: PlacedBlock[] = [];
  let columnEnds: number[] = [];
  let groupEnd = -Infinity;

  const closeGroup = () => {
    for (const b of group) b.columns = columnEnds.length;
    placed.push(...group);
    group = [];
    columnEnds = [];
  };

  for (const block of sorted) {
    if (block.startMin >= groupEnd) {
      closeGroup();
      groupEnd = -Infinity;
    }
    let column = columnEnds.findIndex((end) => end <= block.startMin);
    if (column < 0) {
      column = columnEnds.length;
      columnEnds.push(0);
    }
    columnEnds[column] = visualEnd(block);
    groupEnd = Math.max(groupEnd, visualEnd(block));
    group.push({ ...block, column, columns: 0 });
  }
  closeGroup();
  return placed;
}
