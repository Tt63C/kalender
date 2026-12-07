/**
 * All icons used by the app, imported one by one. Metro does not tree-shake, so importing from
 * the "lucide-react-native" barrel would bundle every icon (~2 MB on web). ESLint enforces this file.
 * Icon names: https://lucide.dev/icons/
 */
export type { LucideIcon } from 'lucide-react-native';

export { default as CalendarCheck } from 'lucide-react-native/icons/calendar-check';
export { default as CalendarDays } from 'lucide-react-native/icons/calendar-days';
export { default as CircleHelp } from 'lucide-react-native/icons/circle-question-mark';
export { default as DatabaseZap } from 'lucide-react-native/icons/database-zap';
export { default as LayoutGrid } from 'lucide-react-native/icons/layout-grid';
export { default as Settings } from 'lucide-react-native/icons/settings';
export { default as Sun } from 'lucide-react-native/icons/sun';
export { default as Wrench } from 'lucide-react-native/icons/wrench';
