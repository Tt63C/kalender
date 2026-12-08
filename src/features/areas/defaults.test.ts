import { areaSchema } from '@/shared/models/tables';

import { defaultAreaId, defaultAreas } from './defaults';

const USER = '9b2f6c1e-2d4a-4c7e-8f10-1a2b3c4d5e6f';

describe('default areas', () => {
  it('derives stable ids per user', () => {
    expect(defaultAreaId(USER, 'work')).toBe(defaultAreaId(USER, 'work'));
    expect(defaultAreaId(USER, 'work')).not.toBe(defaultAreaId(USER, 'private'));
    expect(defaultAreaId(USER, 'work')).not.toBe(
      defaultAreaId('00000000-0000-4000-8000-000000000001', 'work'),
    );
  });

  it('creates "Arbeit" with film module and "Privat" as valid rows', () => {
    const now = new Date('2026-12-08T10:00:00Z');
    const [work, priv] = defaultAreas(USER, now);
    expect(work).toMatchObject({ name: 'Arbeit', scope: 'work', film_enabled: true });
    expect(priv).toMatchObject({ name: 'Privat', scope: 'private', film_enabled: false });
    for (const area of [work, priv]) {
      expect(areaSchema.safeParse({ ...area, server_updated_at: now.toISOString() }).success).toBe(true);
    }
  });
});
