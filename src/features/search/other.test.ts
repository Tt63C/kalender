import { createRepositories } from '@/data/repositories';
import { testContext } from '@/data/testing/context';

import { buildOtherResults } from './search';
import { findOther } from './sources';

// The PC variant (ILIKE + all-words rule) runs on the in-memory store; the FTS5 queries of the iPhone
// variant are measured in tests/node/search-performance.test.mjs.
jest.mock('./sources', () => jest.requireActual('./sources.ts'));

describe('search beyond appointments', () => {
  it('finds notes, people, list items, open inbox entries, areas and file names', async () => {
    const repos = createRepositories(testContext().ctx);
    const area = await repos.areas.create({
      name: 'Kamera-Verleih',
      color: '#9AD7FF',
      icon: 'camera',
      scope: 'work',
      film_enabled: true,
      default_occasion: 'set',
    });
    await repos.notes.create({
      title: 'Kamera Setup',
      body_md: 'Objektive prüfen',
      area_id: area.id,
      target: null,
    });
    await repos.notes.create({ title: 'Einkauf', body_md: 'Milch', area_id: null, target: null });
    await repos.people.create({ name: 'Anna Kamerafrau', emails: [], phones: [], role: 'DoP', notes: null });
    const list = await repos.lists.ensureTaskList(area.id);
    await repos.lists.addItem(list.id, 'Kamera reinigen');
    const done = await repos.inbox.add('Kamera Akku bestellen', 'app');
    await repos.inbox.add('Kamera mieten', 'app');
    if (done !== null) await repos.inbox.markProcessed(done.id);
    await repos.attachments.save(
      repos.attachments.draft(
        { type: 'area', ref: area.id },
        { fileName: 'Kamera-Liste.pdf', mimeType: 'application/pdf', sizeBytes: 1 },
      ),
    );

    const hits = await findOther(repos, 'kamera');
    const results = buildOtherResults('kamera', hits, {
      areas: await repos.areas.list({ includeArchived: true }),
      lists: new Map([[list.id, list]]),
    });
    expect(results.map((r) => [r.group, r.title])).toEqual([
      ['notes', 'Kamera Setup'],
      ['people', 'Anna Kamerafrau'],
      ['tasks', 'Kamera reinigen'],
      ['inbox', 'Kamera mieten'],
      ['areas', 'Kamera-Verleih'],
      ['files', 'Kamera-Liste.pdf'],
    ]);
    expect(results.find((r) => r.group === 'tasks')).toMatchObject({
      subtitle: 'Aufgaben',
      color: '#9AD7FF',
    });
    expect(results.find((r) => r.group === 'people')?.url).toMatch(/^\/person\//);
  });
});
