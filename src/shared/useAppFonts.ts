/**
 * Loads the app's font faces (theme.ts `fonts`). The files ship inside the app bundle, so this
 * works offline; on the web expo-font injects @font-face rules.
 * Docs: https://docs.expo.dev/versions/v58.0.0/sdk/font/ (useFonts)
 */
// Per-weight subpaths, so the bundle only carries the faces the app uses.
import { BricolageGrotesque_400Regular } from '@expo-google-fonts/bricolage-grotesque/400Regular';
import { BricolageGrotesque_500Medium } from '@expo-google-fonts/bricolage-grotesque/500Medium';
import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { DMMono_400Regular } from '@expo-google-fonts/dm-mono/400Regular';
import { DMMono_500Medium } from '@expo-google-fonts/dm-mono/500Medium';
import { useFonts } from 'expo-font';

import { fonts } from './theme';

const FONT_FILES: Record<(typeof fonts)[keyof typeof fonts], number> = {
  [fonts.regular]: BricolageGrotesque_400Regular,
  [fonts.medium]: BricolageGrotesque_500Medium,
  [fonts.semibold]: BricolageGrotesque_600SemiBold,
  [fonts.bold]: BricolageGrotesque_700Bold,
  [fonts.extrabold]: BricolageGrotesque_800ExtraBold,
  [fonts.mono]: DMMono_400Regular,
  [fonts.monoMedium]: DMMono_500Medium,
};

/** true once the fonts are ready, or loading failed (the system font is used then). */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts(FONT_FILES);
  return loaded || error !== null;
}
