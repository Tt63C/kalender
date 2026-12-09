import { dropIndex, reordered, shiftFor } from './dragOrder';

describe('drag order', () => {
  const heights = [40, 40, 60, 40];

  it('passes a neighbour after half of its height', () => {
    expect(dropIndex(heights, 0, 19)).toBe(0);
    expect(dropIndex(heights, 0, 21)).toBe(1);
    expect(dropIndex(heights, 0, 71)).toBe(2);
    expect(dropIndex(heights, 0, 500)).toBe(3);
    expect(dropIndex(heights, 3, -31)).toBe(2);
    expect(dropIndex(heights, 3, -500)).toBe(0);
    expect(dropIndex(heights, 2, 0)).toBe(2);
  });

  it('shifts the rows in between by the dragged height', () => {
    expect([0, 1, 2, 3].map((i) => shiftFor(i, 0, 2, 40))).toEqual([0, -40, -40, 0]);
    expect([0, 1, 2, 3].map((i) => shiftFor(i, 3, 1, 40))).toEqual([0, 40, 40, 0]);
  });

  it('moves an element', () => {
    expect(reordered(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(reordered(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
  });
});
