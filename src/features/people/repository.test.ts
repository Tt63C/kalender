import { testContext } from '@/data/testing/context';
import { createTrashRepository } from '@/features/trash/repository';

import { createPeopleRepository, type PersonInput } from './repository';

const MAX: PersonInput = {
  name: ' Max Muster ',
  emails: ['max@example.de', ' max@example.de', ''],
  phones: ['+49 171 1234567'],
  role: ' Kamera ',
  notes: '',
};

describe('people repository', () => {
  it('creates cleaned people and finds them by name or role', async () => {
    const { ctx } = testContext();
    const people = createPeopleRepository(ctx);
    await people.create(MAX);
    await people.create({ ...MAX, name: 'Anna', role: 'Regie' });
    expect((await people.list()).map((p) => p.name)).toEqual(['Anna', 'Max Muster']);
    expect((await people.list('kam')).map((p) => p.name)).toEqual(['Max Muster']);
    expect((await people.list())[1]).toMatchObject({
      emails: ['max@example.de'],
      role: 'Kamera',
      notes: null,
    });
  });

  it('imports a contact once and only adds new details', async () => {
    const { ctx } = testContext();
    const people = createPeopleRepository(ctx);
    const first = await people.importContact({ ...MAX, deviceContactId: 'c1' });
    await people.update(first.id, { ...MAX, name: 'Max (Kamera)' });
    const second = await people.importContact({ ...MAX, phones: ['+49 30 123'], deviceContactId: 'c1' });
    expect(second).toMatchObject({ id: first.id, created: false });
    expect(await people.get(first.id)).toMatchObject({
      name: 'Max (Kamera)',
      phones: ['+49 171 1234567', '+49 30 123'],
    });
    expect((await people.importContact({ ...MAX, deviceContactId: 'c1' })).changes.entries).toEqual([]);
  });

  it('links people to events once and unlinks them', async () => {
    const { ctx } = testContext();
    const people = createPeopleRepository(ctx);
    const { id } = await people.create(MAX);
    const target = { type: 'event' as const, ref: 'e1' };
    await people.link(target, id);
    expect((await people.link(target, id)).entries).toEqual([]);
    expect((await people.forTarget(target)).map((p) => p.id)).toEqual([id]);
    await people.unlink(target, id);
    expect(await people.forTarget(target)).toEqual([]);
    await people.link(target, id);
    expect(await people.linksOf(id)).toHaveLength(1);
  });

  it('moves a deleted person with its links through the trash', async () => {
    const { ctx } = testContext();
    const people = createPeopleRepository(ctx);
    const trash = createTrashRepository(ctx);
    const { id } = await people.create(MAX);
    await people.link({ type: 'external_event', ref: 'x1' }, id);
    await people.remove(id);
    expect(await trash.list()).toEqual([expect.objectContaining({ kind: 'person', title: 'Max Muster' })]);
    await trash.restore('person', id);
    expect(await people.linksOf(id)).toHaveLength(1);
  });
});
