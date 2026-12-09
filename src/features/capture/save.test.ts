import { createRepositories } from '@/data/repositories';
import { testContext } from '@/data/testing/context';
import { atLocalTime } from '@/shared/utils/wallTime';

import { recognize } from './parse';
import { CaptureError, saveCapture } from './save';

const NOW = atLocalTime('2026-12-09', 12, 0);

async function setup() {
  const repos = createRepositories(testContext().ctx);
  const area = await repos.areas.create({
    name: 'Arbeit',
    color: '#9AD7FF',
    icon: 'briefcase',
    scope: 'work',
    film_enabled: true,
    default_occasion: 'set',
  });
  const anna = await repos.people.create({ name: 'Anna', emails: [], phones: [], role: null, notes: null });
  const context = {
    now: NOW,
    areas: [{ id: area.id, name: 'Arbeit' }],
    people: [{ id: anna.id, name: 'Anna' }],
  };
  const options = {
    source: 'app' as const,
    defaultAreaId: area.id,
    reminders: [15],
    now: NOW,
    createInIcloud: null,
  };
  return { repos, areaId: area.id, annaId: anna.id, context, options };
}

describe('saveCapture', () => {
  it('creates an appointment with reminders and linked people', async () => {
    const { repos, annaId, context, options } = await setup();
    const text = 'morgen 9-11 Uhr Dreh mit @Anna';
    const rec = recognize(text, context);
    const saved = await saveCapture(repos, text, rec, rec.kind, options);
    expect(saved.created?.type).toBe('event');
    const event = await repos.events.get(saved.created?.ref ?? '');
    expect(event).toMatchObject({
      title: 'Dreh mit Anna',
      start_at: atLocalTime('2026-12-10', 9, 0).toISOString(),
      end_at: atLocalTime('2026-12-10', 11, 0).toISOString(),
    });
    expect((await repos.people.forTarget({ type: 'event', ref: event?.id ?? '' })).map((p) => p.id)).toEqual([
      annaId,
    ]);
    expect((await repos.reminders.listFor('event', event?.id ?? '')).map((r) => r.offset_minutes)).toEqual([
      15,
    ]);
  });

  it('puts tasks into the area task list and notes into the inbox', async () => {
    const { repos, areaId, context, options } = await setup();
    const task = recognize('- Akkus laden !', context);
    await saveCapture(repos, '- Akkus laden !', task, task.kind, options);
    const items = await repos.lists.items((await repos.lists.ensureTaskList(areaId)).id);
    expect(items.map((i) => [i.text, i.due_date])).toEqual([['Akkus laden', '2026-12-09']]);

    const note = recognize('Idee Musikvideo #Arbeit', context);
    await saveCapture(repos, 'Idee Musikvideo #Arbeit', note, note.kind, options);
    expect((await repos.inbox.listOpen()).map((i) => [i.text, i.area_id])).toEqual([
      ['Idee Musikvideo #Arbeit', areaId],
    ]);
  });

  it('lets the user switch the type and rejects empty titles', async () => {
    const { repos, areaId, context, options } = await setup();
    const rec = recognize('Rechnung schreiben', context);
    await saveCapture(repos, 'Rechnung schreiben', rec, 'task', options);
    expect(
      (await repos.lists.items((await repos.lists.ensureTaskList(areaId)).id)).map((i) => i.text),
    ).toEqual(['Rechnung schreiben']);
    const empty = recognize('morgen', context);
    await expect(saveCapture(repos, 'morgen', empty, 'event', options)).rejects.toBeInstanceOf(CaptureError);
  });
});
