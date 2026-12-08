import { testContext, TEST_USER } from '@/data/testing/context';

import { createSettingsRepository, settingId } from './repository';

describe('settings repository', () => {
  it('returns defaults and stores values under a stable id', async () => {
    const { ctx, store } = testContext();
    const repo = createSettingsRepository(ctx);
    expect(await repo.get('default_travel_mode')).toBe('car');
    await repo.set('default_travel_mode', 'transit');
    expect(await repo.get('default_travel_mode')).toBe('transit');
    expect((await store.list('settings')).map((r) => r.id)).toEqual([
      settingId(TEST_USER, 'default_travel_mode'),
    ]);
  });

  it('falls back to the default for invalid stored values and rejects invalid input', async () => {
    const { ctx, store } = testContext();
    const repo = createSettingsRepository(ctx);
    await repo.set('default_reminders', [5]);
    const [row] = await store.list('settings');
    await store.save('settings', [{ ...row!, value: 'kaputt' }]);
    expect(await repo.get('default_reminders')).toEqual([15]);
    await expect(repo.set('default_reminders', [-1])).rejects.toThrow();
  });
});
