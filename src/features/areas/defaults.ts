/**
 * Default areas created on first start (PROMPT.md §7.1): "Arbeit" (work, film module on) and
 * "Privat" (private).
 * - Ids are derived from the user id (stableId), so the iPhone and the PC can both seed them
 *   without creating duplicates.
 * - created_at/updated_at are a fixed old timestamp, so any real version of these rows (renamed,
 *   recoloured, archived on another device) wins last-write-wins against a fresh seed.
 */
import type { Row } from '@/data/types';
import { stableId } from '@/data/stableId';
import { areaColors } from '@/shared/theme';

export const SEED_TIMESTAMP = '2000-01-01T00:00:00.000Z';

export const DEFAULT_AREA_KEYS = ['work', 'private'] as const;
export type DefaultAreaKey = (typeof DEFAULT_AREA_KEYS)[number];

export function defaultAreaId(userId: string, key: DefaultAreaKey): string {
  return stableId(userId, 'area', key);
}

export function defaultAreas(userId: string): Row<'areas'>[] {
  const common = {
    user_id: userId,
    created_at: SEED_TIMESTAMP,
    updated_at: SEED_TIMESTAMP,
    server_updated_at: null,
    deleted_at: null,
    archived: false,
  };
  return [
    {
      ...common,
      id: defaultAreaId(userId, 'work'),
      name: 'Arbeit',
      color: areaColors[0].hex,
      icon: 'briefcase',
      scope: 'work',
      film_enabled: true,
      default_occasion: 'set',
      sort_order: 0,
    },
    {
      ...common,
      id: defaultAreaId(userId, 'private'),
      name: 'Privat',
      color: areaColors[4].hex,
      icon: 'house',
      scope: 'private',
      film_enabled: false,
      default_occasion: 'casual',
      sort_order: 1,
    },
  ];
}
