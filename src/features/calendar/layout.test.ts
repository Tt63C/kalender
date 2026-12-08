import { layoutDay, type TimedBlock } from './layout';

const b = (id: string, startMin: number, endMin: number): TimedBlock => ({ id, startMin, endMin });

function columnsById(blocks: TimedBlock[]) {
  return Object.fromEntries(layoutDay(blocks).map((p) => [p.id, [p.column, p.columns]]));
}

describe('layoutDay', () => {
  it('gives separate events the full width', () => {
    expect(columnsById([b('a', 60, 120), b('b', 120, 180)])).toEqual({ a: [0, 1], b: [0, 1] });
  });

  it('puts overlapping events side by side', () => {
    expect(columnsById([b('a', 60, 180), b('b', 90, 150), b('c', 100, 200)])).toEqual({
      a: [0, 3],
      b: [1, 3],
      c: [2, 3],
    });
  });

  it('reuses a free column inside a group', () => {
    // a overlaps b and c, b and c do not overlap → 2 columns
    expect(columnsById([b('a', 0, 240), b('b', 30, 90), b('c', 120, 180)])).toEqual({
      a: [0, 2],
      b: [1, 2],
      c: [1, 2],
    });
  });

  it('treats very short events as at least 15 minutes', () => {
    expect(columnsById([b('a', 60, 60), b('b', 70, 90)])).toEqual({ a: [0, 2], b: [1, 2] });
  });

  it('starts a new group after the previous one ends', () => {
    const result = columnsById([b('a', 0, 60), b('b', 30, 60), b('c', 60, 90)]);
    expect(result.c).toEqual([0, 1]);
    expect(result.a).toEqual([0, 2]);
  });

  it('is stable for identical blocks', () => {
    expect(columnsById([b('y', 0, 60), b('x', 0, 60)])).toEqual({ x: [0, 2], y: [1, 2] });
  });
});
