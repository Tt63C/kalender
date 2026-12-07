import { areaColors, colors } from './theme';
import { contrastRatio, isHexColor } from './utils/contrast';

describe('theme', () => {
  it('provides exactly 12 area colors', () => {
    expect(areaColors).toHaveLength(12);
  });

  it('uses unique keys and hex values for area colors', () => {
    expect(new Set(areaColors.map((c) => c.key)).size).toBe(areaColors.length);
    expect(new Set(areaColors.map((c) => c.hex.toUpperCase())).size).toBe(areaColors.length);
  });

  it.each(areaColors.map((c) => [c.key, c.hex]))(
    'area color %s (%s) has contrast >= 4.5:1 on surface',
    (_key, hex) => {
      expect(isHexColor(hex)).toBe(true);
      expect(contrastRatio(hex, colors.surface)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('keeps body and muted text readable on all surfaces', () => {
    for (const bg of [colors.background, colors.surface, colors.surface2]) {
      expect(contrastRatio(colors.text, bg)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(colors.textMuted, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.accent, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps text on accent buttons readable', () => {
    expect(contrastRatio(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(4.5);
  });
});
