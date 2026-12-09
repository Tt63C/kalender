import { testContext, TEST_USER } from '@/data/testing/context';
import { createTrashRepository } from '@/features/trash/repository';

import { createAttachmentRepository } from './repository';

describe('attachment repository', () => {
  it('drafts rows with a per-user storage path and lists them per owner', async () => {
    const { ctx, advance } = testContext();
    const repo = createAttachmentRepository(ctx);
    const owner = { type: 'event' as const, ref: 'e1' };
    const a = repo.draft(owner, { fileName: 'Dispo/1.pdf', mimeType: 'application/pdf', sizeBytes: 2048.4 });
    expect(a).toMatchObject({
      file_name: 'Dispo_1.pdf',
      size_bytes: 2048,
      storage_path: `${TEST_USER}/${a.id}/Dispo_1.pdf`,
    });
    await repo.save(a);
    advance(1000);
    const b = repo.draft(owner, { fileName: 'Foto.jpg', mimeType: 'image/jpeg', sizeBytes: 1000 });
    await repo.save(b);
    await repo.save(
      repo.draft({ type: 'note', ref: 'n1' }, { fileName: 'x.txt', mimeType: 'text/plain', sizeBytes: 1 }),
    );
    expect((await repo.forOwner(owner)).map((r) => r.file_name)).toEqual(['Foto.jpg', 'Dispo_1.pdf']);
    expect(await repo.totalBytes()).toBe(3049);
    await repo.setPinned(a.id, true);
    expect((await repo.get(a.id))?.pinned_offline).toBe(true);
  });

  it('puts deleted attachments into the trash', async () => {
    const { ctx } = testContext();
    const repo = createAttachmentRepository(ctx);
    const trash = createTrashRepository(ctx);
    const a = repo.draft(
      { type: 'area', ref: 'a1' },
      { fileName: 'Logo.png', mimeType: 'image/png', sizeBytes: 5 },
    );
    await repo.save(a);
    await repo.remove(a.id);
    expect(await trash.list()).toEqual([expect.objectContaining({ kind: 'attachment', title: 'Logo.png' })]);
    expect(await repo.totalBytes()).toBe(0);
  });
});
