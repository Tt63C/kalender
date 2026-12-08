/** Icons to choose from for an area. Stored as the key in areas.icon. */
import {
  BookOpen,
  Briefcase,
  Camera,
  Clapperboard,
  Dumbbell,
  Film,
  GraduationCap,
  Heart,
  House,
  Music,
  Palette,
  Plane,
  ShoppingCart,
  Star,
  Users,
  Video,
  type LucideIcon,
} from '@/shared/ui/icons';

export const AREA_ICONS = {
  briefcase: { label: 'Aktentasche', icon: Briefcase },
  house: { label: 'Haus', icon: House },
  clapperboard: { label: 'Filmklappe', icon: Clapperboard },
  camera: { label: 'Kamera', icon: Camera },
  film: { label: 'Film', icon: Film },
  video: { label: 'Video', icon: Video },
  palette: { label: 'Palette', icon: Palette },
  music: { label: 'Musik', icon: Music },
  dumbbell: { label: 'Sport', icon: Dumbbell },
  heart: { label: 'Herz', icon: Heart },
  'book-open': { label: 'Buch', icon: BookOpen },
  'graduation-cap': { label: 'Lernen', icon: GraduationCap },
  plane: { label: 'Reise', icon: Plane },
  users: { label: 'Menschen', icon: Users },
  'shopping-cart': { label: 'Einkauf', icon: ShoppingCart },
  star: { label: 'Stern', icon: Star },
} as const satisfies Record<string, { label: string; icon: LucideIcon }>;

export type AreaIconKey = keyof typeof AREA_ICONS;

/** Unknown keys (e.g. written by a newer app version) fall back to a neutral icon. */
export function areaIcon(key: string): LucideIcon {
  return key in AREA_ICONS ? AREA_ICONS[key as AreaIconKey].icon : Star;
}
