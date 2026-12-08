import { Drawer } from 'expo-router/drawer';

import { AppMenu } from '@/features/navigation/AppMenu';
import { DRAWER_ROUTES } from '@/features/navigation/drawerRoutes';
import { MenuFooter } from '@/features/navigation/MenuFooter';
import { useIsDesktop } from '@/features/navigation/useIsDesktop';
import { colors } from '@/shared/theme';

/**
 * Main screens live in the drawer (PROMPT.md §13.1). Swiping from the left edge opens it only here;
 * sub pages are pushed on the parent stack and keep the iOS back gesture.
 * Desktop PWA (≥ 1024 px): the menu is a permanent sidebar.
 * expo-router 58 shows only screens declared here (Drawer.Screen); the list is DRAWER_ROUTES.
 */
export default function DrawerLayout() {
  const desktop = useIsDesktop();
  return (
    <Drawer
      drawerContent={(props) => <AppMenu {...props} footer={<MenuFooter />} />}
      screenOptions={{
        headerShown: false,
        drawerType: desktop ? 'permanent' : 'front',
        swipeEnabled: !desktop,
        swipeEdgeWidth: 32,
        drawerStyle: {
          backgroundColor: colors.surface,
          borderRightColor: colors.line,
          width: desktop ? 280 : 300,
        },
        overlayColor: 'rgba(0, 0, 0, 0.5)',
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {DRAWER_ROUTES.map((name) => (
        <Drawer.Screen key={name} name={name} />
      ))}
    </Drawer>
  );
}
