import { HABIT_ICONS, type HabitIconKey } from './icons';
import { CircleCheck } from '@/shared/ui/icons';

/** The icon stored in habits.icon (falls back to a check circle for unknown keys). */
export function HabitIcon({ name, color, size }: { name: string; color: string; size: number }) {
  if (name in HABIT_ICONS) {
    const { icon: Icon } = HABIT_ICONS[name as HabitIconKey];
    return <Icon color={color} size={size} />;
  }
  return <CircleCheck color={color} size={size} />;
}
