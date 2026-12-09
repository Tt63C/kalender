import { testContext } from '@/data/testing/context';
import { createTrashRepository } from '@/features/trash/repository';

import { createNoteRepository, noteTitle } from './repository';

const AREA = '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12';

describe('note repository', () => {
  it('creates, filters and searches notes, newest first', async () => {
    const { ctx, advance } = testContext();
    const notes = createNoteRepository(ctx);
    await notes.create({ title: 'Drehplan', body_md: 'Szene 4 am Hafen', area_id: AREA, target: null });
    advance(1000);
    const linked = await notes.create({
      title: '',
      body_md: '# Briefing\nKunde will mehr Licht',
      area_id: null,
      target: { type: 'event', ref: 'e1' },
    });
    expect((await notes.list()).map(noteTitle)).toEqual(['Briefing', 'Drehplan']);
    expect((await notes.list({ areaId: AREA })).map((n) => n.title)).toEqual(['Drehplan']);
    expect((await notes.list({ target: { type: 'event', ref: 'e1' } })).map((n) => n.id)).toEqual([
      linked.id,
    ]);
    expect((await notes.list({ text: 'hafen' })).map((n) => n.title)).toEqual(['Drehplan']);
  });

  it('skips writes without changes and keeps the edit order', async () => {
    const { ctx, advance } = testContext();
    const notes = createNoteRepository(ctx);
    const input = { title: 'A', body_md: 'x', area_id: null, target: null };
    const { id } = await notes.create(input);
    advance(1000);
    expect((await notes.update(id, input)).entries).toEqual([]);
    await notes.update(id, { ...input, body_md: 'y' });
    expect((await notes.get(id))?.body_md).toBe('y');
  });

  it('names untitled notes by their first line', () => {
    expect(noteTitle({ title: '', body_md: '\n- [ ] Kamera laden\n' })).toBe('Kamera laden');
    expect(noteTitle({ title: '  ', body_md: '' })).toBe('Neue Notiz');
  });

  it('moves deleted notes to the trash', async () => {
    const { ctx } = testContext();
    const notes = createNoteRepository(ctx);
    const trash = createTrashRepository(ctx);
    const { id } = await notes.create({ title: '', body_md: 'Idee', area_id: null, target: null });
    await notes.remove(id);
    expect(await trash.list()).toEqual([
      expect.objectContaining({ kind: 'note', title: 'Idee', detail: 'Notiz' }),
    ]);
    await trash.restore('note', id);
    expect(await notes.list()).toHaveLength(1);
  });
});
