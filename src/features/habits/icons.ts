/** Icons to choose from for a habit. Stored as the key in habits.icon. */
import {
  Bike,
  BookOpen,
  Camera,
  Dumbbell,
  Footprints,
  GraduationCap,
  Heart,
  Music,
  Palette,
  Pencil,
  Star,
  Sun,
  type LucideIcon,
} from '@/shared/ui/icons';

export const HABIT_ICONS = {
  dumbbell: { label: 'Training', icon: Dumbbell },
  footprints: { label: 'Laufen', icon: Footprints },
  bike: { label: 'Rad', icon: Bike },
  'book-open': { label: 'Lesen', icon: BookOpen },
  pencil: { label: 'Schreiben', icon: Pencil },
  'graduation-cap': { label: 'Lernen', icon: GraduationCap },
  camera: { label: 'Fotografieren', icon: Camera },
  palette: { label: 'Kreativ', icon: Palette },
  music: { label: 'Musik', icon: Music },
  heart: { label: 'Gesundheit', icon: Heart },
  sun: { label: 'Morgen', icon: Sun },
  star: { label: 'Stern', icon: Star },
} as const satisfies Record<string, { label: string; icon: LucideIcon }>;

export type HabitIconKey = keyof typeof HABIT_ICONS;
