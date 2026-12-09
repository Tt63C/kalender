import { undoChanges } from '@/data/rows';
import { testContext } from '@/data/testing/context';

import { createCheckinRepository } from './repository';

describe('checkin repository', () => {
  it('saves one check-in per day and overwrites it', async () => {
    const { ctx, advance } = testContext();
    const repo = createCheckinRepository(ctx);
    expect(await repo.get('2026-12-08')).toBeNull();
    await repo.save('2026-12-08', { rating: 4, text: '  Guter Drehtag ' });
    advance(1000);
    const changes = await repo.save('2026-12-08', { rating: 5, text: '' });
    expect(await repo.get('2026-12-08')).toMatchObject({ rating: 5, text: null });
    await undoChanges(ctx, changes);
    expect(await repo.get('2026-12-08')).toMatchObject({ rating: 4, text: 'Guter Drehtag' });
  });

  it('lists recent check-ins newest first', async () => {
    const { ctx } = testContext();
    const repo = createCheckinRepository(ctx);
    await repo.save('2026-12-01', { rating: 3, text: '' });
    await repo.save('2026-12-07', { rating: null, text: 'kurz' });
    await repo.save('2026-12-05', { rating: 2, text: '' });
    expect((await repo.listSince('2026-12-02')).map((c) => c.day)).toEqual(['2026-12-07', '2026-12-05']);
  });
});
