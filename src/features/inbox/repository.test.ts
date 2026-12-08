import { testContext } from '@/data/testing/context';

import { createInboxRepository } from './repository';

describe('inbox repository', () => {
  it('adds trimmed items and ignores empty input', async () => {
    const { ctx, advance } = testContext();
    const repo = createInboxRepository(ctx);
    expect(await repo.add('   ', 'app')).toBeNull();
    await repo.add(' Idee Musikvideo ', 'app');
    advance(1000);
    await repo.add('Kamera reinigen', 'web');
    expect((await repo.listOpen()).map((i) => i.text)).toEqual(['Kamera reinigen', 'Idee Musikvideo']);
  });

  it('assigns an area, processes and deletes items', async () => {
    const { ctx } = testContext();
    const repo = createInboxRepository(ctx);
    const a = await repo.add('A', 'app');
    const b = await repo.add('B', 'app');
    await repo.assignArea(a?.id ?? '', '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12');
    await repo.markProcessed(a?.id ?? '');
    await repo.remove(b?.id ?? '');
    expect(await repo.listOpen()).toEqual([]);
  });
});
