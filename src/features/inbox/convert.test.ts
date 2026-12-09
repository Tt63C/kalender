import { createRepositories } from '@/data/repositories';
import { testContext } from '@/data/testing/context';
import { recognize } from '@/features/capture/parse';
import { atLocalTime } from '@/shared/utils/wallTime';

import { inboxToNote, inboxToTask } from './convert';

const NOW = atLocalTime('2026-12-09', 12, 0);

describe('inbox conversion', () => {
  it('turns entries into tasks of the area task list and into notes', async () => {
    const repos = createRepositories(testContext().ctx);
    const area = await repos.areas.create({
      name: 'Privat',
      color: '#9AD7FF',
      icon: 'house',
      scope: 'private',
      film_enabled: false,
      default_occasion: 'casual',
    });
    const context = { now: NOW, areas: [{ id: area.id, name: 'Privat' }], people: [] };
    const a = await repos.inbox.add('- Geschenk kaufen morgen #Privat', 'app');
    const b = await repos.inbox.add('Idee: Kurzfilm über Bahnhöfe', 'app');
    const [itemA, itemB] = await Promise.all(
      [a, b].map(async (x) => (await repos.inbox.listOpen()).find((i) => i.id === x?.id)),
    );
    if (itemA === undefined || itemB === undefined) throw new Error('missing');

    await inboxToTask(repos, itemA, recognize(itemA.text, context), null);
    const tasks = await repos.lists.items((await repos.lists.ensureTaskList(area.id)).id);
    expect(tasks.map((t) => [t.text, t.due_date])).toEqual([['Geschenk kaufen', '2026-12-10']]);

    const note = await inboxToNote(repos, itemB, recognize(itemB.text, context));
    expect((await repos.notes.get(note.id))?.body_md).toBe('Idee: Kurzfilm über Bahnhöfe');
    expect(await repos.inbox.listOpen()).toEqual([]);
  });

  it('needs an area for tasks', async () => {
    const repos = createRepositories(testContext().ctx);
    await repos.inbox.add('- Ohne Bereich', 'app');
    const [item] = await repos.inbox.listOpen();
    if (item === undefined) throw new Error('missing');
    await expect(
      inboxToTask(repos, item, recognize(item.text, { now: NOW, areas: [], people: [] }), null),
    ).rejects.toThrow('Lege zuerst einen Bereich an.');
  });
});
