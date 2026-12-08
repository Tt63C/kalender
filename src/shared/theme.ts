/**
 * Design tokens – "Minimal Dark", restyled in Phase 2 (docs/DECISIONS.md "Design-System Phase 2"):
 * always dark, Bricolage Grotesque + DM Mono, ice-blue accent, orange only on the plus button.
 * All UI code reads colors, spacing and type from here; no inline hex values elsewhere.
 */

export const colors = {
  background: '#0B0B0C',
  surface: '#151517',
  surface2: '#1E1E21',
  line: '#2A2A2E',
  text: '#F2F2F3',
  textMuted: '#9A9AA0',
  accent: '#9AD7FF',
  /** Only the plus button of the glass bar uses this. */
  plus: '#FF6B3D',
  danger: '#FF7A7A',
  onAccent: '#0B0B0C',
  /** Glass bar fill when no system blur is available (Reduce Transparency, old iOS). */
  glassFallback: '#1E1E21',
  glassBorder: 'rgba(255,255,255,0.12)',
  /** Tint over the blur, so the bar stays readable above bright event colors. */
  glassTint: 'rgba(38,38,42,0.55)',
} as const;

export type ColorToken = keyof typeof colors;

/**
 * Palette for user-defined areas. Every color has a contrast ratio of at least 4.5:1
 * on `colors.surface` (verified in theme.test.ts).
 */
export const areaColors = [
  { key: 'blue', label: 'Blau', hex: '#7C9CFF' },
  { key: 'red', label: 'Rot', hex: '#FF7A7A' },
  { key: 'orange', label: 'Orange', hex: '#FFA552' },
  { key: 'yellow', label: 'Gelb', hex: '#F5D04A' },
  { key: 'green', label: 'Grün', hex: '#7BD88F' },
  { key: 'teal', label: 'Türkis', hex: '#4FD1C5' },
  { key: 'sky', label: 'Himmelblau', hex: '#5CC8FF' },
  { key: 'purple', label: 'Violett', hex: '#B392F0' },
  { key: 'pink', label: 'Pink', hex: '#F28BD0' },
  { key: 'sand', label: 'Sand', hex: '#C9A27E' },
  { key: 'lime', label: 'Limette', hex: '#A3E635' },
  { key: 'slate', label: 'Schiefer', hex: '#9AA5B1' },
  { key: 'rose', label: 'Rosé', hex: '#FF8FA3' },
  { key: 'coral', label: 'Koralle', hex: '#FF9472' },
  { key: 'amber', label: 'Bernstein', hex: '#FFBF47' },
  { key: 'olive', label: 'Oliv', hex: '#C2C26B' },
  { key: 'mint', label: 'Mint', hex: '#8EF0C4' },
  { key: 'emerald', label: 'Smaragd', hex: '#34D399' },
  { key: 'cyan', label: 'Cyan', hex: '#22D3EE' },
  { key: 'lavender', label: 'Lavendel', hex: '#C9B6FF' },
  { key: 'magenta', label: 'Magenta', hex: '#E879F9' },
  { key: 'peach', label: 'Pfirsich', hex: '#FFC6A0' },
  { key: 'copper', label: 'Kupfer', hex: '#D98E5A' },
  { key: 'steel', label: 'Stahlblau', hex: '#7FA6C9' },
] as const;

export type AreaColor = (typeof areaColors)[number];

/** 4-pt grid. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

/** Minimum touch target (Apple HIG). */
export const touchTarget = 44;

export const fontSize = {
  label: 11,
  caption: 12,
  mono: 13,
  small: 14,
  body: 16,
  title: 20,
  headline: 28,
  display: 36,
} as const;

/**
 * Font families, one per face (loaded with expo-font in app/_layout.tsx). Custom fonts select
 * the weight by family name, so code never sets `fontWeight` together with these.
 */
export const fonts = {
  regular: 'BricolageGrotesque_400Regular',
  medium: 'BricolageGrotesque_500Medium',
  semibold: 'BricolageGrotesque_600SemiBold',
  bold: 'BricolageGrotesque_700Bold',
  extrabold: 'BricolageGrotesque_800ExtraBold',
  mono: 'DMMono_400Regular',
  monoMedium: 'DMMono_500Medium',
} as const;

/** Breakpoint for the desktop layout of the PWA (PROMPT.md §7.17). */
export const desktopMinWidth = 1024;
