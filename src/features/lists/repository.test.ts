import { testContext } from '@/data/testing/context';
import { createAreaRepository } from '@/features/areas/repository';
import { createTrashRepository } from '@/features/trash/repository';

import { createListRepository, moveTo, TASK_LIST_TITLE, taskListId } from './repository';

const AREA = '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12';

describe('list repository', () => {
  it('gives every new area a task list with a stable id', async () => {
    const { ctx } = testContext();
    const areas = createAreaRepository(ctx);
    const lists = createListRepository(ctx);
    const { id } = await areas.create({
      name: 'Kunde X',
      color: '#7C9CFF',
      icon: 'star',
      scope: 'work',
      film_enabled: false,
      default_occasion: 'casual',
    });
    expect((await lists.forArea(id)).map((l) => [l.id, l.title])).toEqual([
      [taskListId(ctx.store.userId, id), TASK_LIST_TITLE],
    ]);
  });

  it('creates the task list of an older area once', async () => {
    const { ctx } = testContext();
    const lists = createListRepository(ctx);
    const a = await lists.ensureTaskList(AREA);
    const b = await lists.ensureTaskList(AREA);
    expect(a.id).toBe(b.id);
    expect(await lists.forArea(AREA)).toHaveLength(1);
  });

  it('adds, edits, ticks, reorders and clears items', async () => {
    const { ctx, advance } = testContext();
    const lists = createListRepository(ctx);
    const { id } = await lists.create(AREA, ' Einkauf ', 'checklist');
    expect(await lists.addItem(id, '   ')).toBeNull();
    const milk = await lists.addItem(id, 'Milch');
    advance(10);
    const bread = await lists.addItem(id, 'Brot', '2026-12-09');
    advance(10);
    const tape = await lists.addItem(id, 'Gaffa');
    await lists.updateItem(milk!.id, { done: true, text: 'Hafermilch' });
    await lists.reorderItems(id, moveTo([milk!.id, bread!.id, tape!.id], tape!.id, 0));
    expect((await lists.items(id)).map((i) => i.text)).toEqual(['Gaffa', 'Hafermilch', 'Brot']);
    await lists.clearDone(id);
    expect((await lists.items(id)).map((i) => i.text)).toEqual(['Gaffa', 'Brot']);
    expect((await lists.get(id))?.title).toBe('Einkauf');
  });

  it('finds open items due today or earlier', async () => {
    const { ctx } = testContext();
    const lists = createListRepository(ctx);
    const { id } = await lists.create(AREA, 'Dreh', 'checklist');
    await lists.addItem(id, 'Akkus laden', '2026-12-08');
    await lists.addItem(id, 'Speicherkarten', '2026-12-10');
    const done = await lists.addItem(id, 'Mail', '2026-12-07');
    await lists.updateItem(done!.id, { done: true });
    await lists.addItem(id, 'Ohne Datum');
    expect((await lists.dueItems('2026-12-09')).map((d) => d.item.text)).toEqual(['Akkus laden']);
  });

  it('moves a deleted list with its items through the trash', async () => {
    const { ctx, advance } = testContext();
    const lists = createListRepository(ctx);
    const trash = createTrashRepository(ctx);
    const { id } = await lists.create(AREA, 'Packliste', 'checklist');
    const single = await lists.addItem(id, 'Stativ');
    await lists.addItem(id, 'Licht');
    await lists.removeItem(single!.id);
    advance(1000);
    await lists.remove(id);
    expect((await trash.list()).map((t) => [t.kind, t.title])).toEqual([
      ['list', 'Packliste'],
      ['list_item', 'Stativ'],
    ]);
    await trash.restore('list', id);
    expect((await lists.items(id)).map((i) => i.text)).toEqual(['Licht']);
  });

  it('moves an id to a new index', () => {
    expect(moveTo(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a']);
    expect(moveTo(['a', 'b', 'c'], 'c', -3)).toEqual(['c', 'a', 'b']);
  });
});
