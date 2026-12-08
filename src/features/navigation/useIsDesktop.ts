import { Platform, useWindowDimensions } from 'react-native';

import { desktopMinWidth } from '@/shared/theme';

/** PWA desktop layout from 1024 px (PROMPT.md §7.17, §13.1): permanent sidebar instead of drawer. */
export function useIsDesktop(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= desktopMinWidth;
}
