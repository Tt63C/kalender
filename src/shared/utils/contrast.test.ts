import { contrastRatio, isHexColor, relativeLuminance } from './contrast';

describe('contrast', () => {
  it('computes the extremes', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 10);
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 10);
  });

  it('is symmetric', () => {
    expect(contrastRatio('#7C9CFF', '#151517')).toBeCloseTo(contrastRatio('#151517', '#7C9CFF'), 10);
  });

  it('matches a known WCAG reference value', () => {
    // #767676 on white is the classic 4.54:1 example.
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
  });

  it('validates hex colors', () => {
    expect(isHexColor('#a1B2c3')).toBe(true);
    expect(isHexColor('#abc')).toBe(false);
    expect(isHexColor('red')).toBe(false);
    expect(() => relativeLuminance('#abc')).toThrow('#RRGGBB');
  });
});
