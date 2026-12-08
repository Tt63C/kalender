/**
 * Routes of app/(app)/(drawer). expo-router 58 shows only screens a drawer layout declares, so every
 * drawer route must be listed here (drawerRoutes.test.ts compares this list with the files).
 */
export const DRAWER_ROUTES = [
  'index',
  'calendar',
  'inbox',
  'habits',
  'notes',
  'people',
  'trash',
  'settings',
  'area/[id]',
] as const;
