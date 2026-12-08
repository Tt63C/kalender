import { areaColors, colors, fonts } from './theme';
import { contrastRatio, isHexColor } from './utils/contrast';

/** sRGB hex → CIE Lab (D65). */
function lab(hex: string): [number, number, number] {
  const lin = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = [lin(1), lin(3), lin(5)];
  const f = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  const fx = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047);
  const fy = f(r * 0.2126 + g * 0.7152 + b * 0.0722);
  const fz = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function deltaE(a: string, b: string): number {
  const [la, aa, ba] = lab(a);
  const [lb, ab, bb] = lab(b);
  return Math.hypot(la - lb, aa - ab, ba - bb);
}

describe('theme', () => {
  it('provides 24 area colors', () => {
    expect(areaColors).toHaveLength(24);
  });

  it('keeps area colors visibly different (CIE76 ΔE ≥ 12 for every pair)', () => {
    for (const [i, a] of areaColors.entries()) {
      for (const b of areaColors.slice(i + 1)) {
        expect([a.key, b.key, deltaE(a.hex, b.hex) >= 12]).toEqual([a.key, b.key, true]);
      }
    }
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

  it('keeps text and icons on accent and plus buttons readable', () => {
    expect(contrastRatio(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.onAccent, colors.plus)).toBeGreaterThanOrEqual(4.5);
  });

  it('sets the plus button apart from the accent', () => {
    expect(deltaE(colors.plus, colors.accent)).toBeGreaterThanOrEqual(40);
  });

  it('lists every font face with a unique family name', () => {
    const names = Object.values(fonts);
    expect(new Set(names).size).toBe(names.length);
  });
});
