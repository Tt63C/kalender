/**
 * Default areas created on first start (PROMPT.md §7.1): "Arbeit" (work, film module on) and
 * "Privat" (private). Their ids are UUID v5 of the user id, so the iPhone and the PC can both seed
 * them without creating duplicates – the second upsert hits the same primary key.
 */
import { v5 as uuidv5 } from 'uuid';

import type { Area } from '@/shared/models/tables';
import { areaColors } from '@/shared/theme';

/** Fixed namespace for this app's deterministic ids (random, never change). */
const NAMESPACE = '6d1f3a8e-5c2b-4f7a-9e0d-2b8c4a6f1e39';

export const DEFAULT_AREA_KEYS = ['work', 'private'] as const;
export type DefaultAreaKey = (typeof DEFAULT_AREA_KEYS)[number];

export function defaultAreaId(userId: string, key: DefaultAreaKey): string {
  return uuidv5(`${userId}:area:${key}`, NAMESPACE);
}

/** Every column the client sets; server_updated_at is filled by the server. */
export type NewArea = Omit<Area, 'server_updated_at'>;

export function defaultAreas(userId: string, now: Date): NewArea[] {
  const ts = now.toISOString();
  const common = { user_id: userId, created_at: ts, updated_at: ts, deleted_at: null, archived: false };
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
