/**
 * Global mode switch "Alle / Arbeit / Privat" (PROMPT.md §7.1). Filters calendar, hub and lists.
 */
import type { AREA_SCOPES } from '@/shared/models/enums';

export const MODES = ['all', 'work', 'private'] as const;
export type Mode = (typeof MODES)[number];
export type AreaScope = (typeof AREA_SCOPES)[number];

export const MODE_LABELS: Record<Mode, string> = { all: 'Alle', work: 'Arbeit', private: 'Privat' };

/** Items without an area (e.g. an unassigned iCloud calendar) only show in "Alle". */
export function matchesMode(scope: AreaScope | null, mode: Mode): boolean {
  return mode === 'all' || scope === mode;
}
