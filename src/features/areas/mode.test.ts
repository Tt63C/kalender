import { matchesMode } from './mode';

describe('matchesMode', () => {
  it('shows everything in "Alle"', () => {
    expect(matchesMode('work', 'all')).toBe(true);
    expect(matchesMode(null, 'all')).toBe(true);
  });

  it('filters by scope', () => {
    expect(matchesMode('work', 'work')).toBe(true);
    expect(matchesMode('private', 'work')).toBe(false);
    expect(matchesMode(null, 'private')).toBe(false);
  });
});
