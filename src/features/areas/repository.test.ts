import { testContext, TEST_USER } from '@/data/testing/context';

import { defaultAreaId } from './defaults';
import { createAreaRepository } from './repository';

const input = {
  name: '  Kunde X ',
  color: '#7C9CFF',
  icon: 'clapperboard',
  scope: 'work' as const,
  film_enabled: true,
  default_occasion: 'set' as const,
};

describe('area repository', () => {
  it('seeds the default areas once', async () => {
    const { ctx } = testContext();
    const repo = createAreaRepository(ctx);
    expect(await repo.ensureDefaults()).toBe(true);
    expect(await repo.ensureDefaults()).toBe(false);
    const areas = await repo.list();
    expect(areas.map((a) => a.name)).toEqual(['Arbeit', 'Privat']);
    expect(areas[0]?.id).toBe(defaultAreaId(TEST_USER, 'work'));
  });

  it('appends new areas, trims names and reorders', async () => {
    const { ctx } = testContext();
    const repo = createAreaRepository(ctx);
    await repo.ensureDefaults();
    const { id } = await repo.create(input);
    let areas = await repo.list();
    expect(areas.map((a) => a.name)).toEqual(['Arbeit', 'Privat', 'Kunde X']);
    await repo.reorder([id, ...areas.filter((a) => a.id !== id).map((a) => a.id)]);
    areas = await repo.list();
    expect(areas[0]?.name).toBe('Kunde X');
  });

  it('hides archived areas unless requested', async () => {
    const { ctx } = testContext();
    const repo = createAreaRepository(ctx);
    const { id } = await repo.create(input);
    await repo.setArchived(id, true);
    expect(await repo.list()).toHaveLength(0);
    expect(await repo.list({ includeArchived: true })).toHaveLength(1);
  });

  it('rejects invalid colors', async () => {
    const { ctx } = testContext();
    await expect(createAreaRepository(ctx).create({ ...input, color: 'blue' })).rejects.toThrow(/color/);
  });
});
