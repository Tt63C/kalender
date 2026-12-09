import { createRepositories } from '@/data/repositories';
import { testContext } from '@/data/testing/context';

import { applyTemplate } from './apply';
import type { TemplateInput } from './logic';

const AREA = '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12';
const INPUT: TemplateInput = {
  area_id: AREA,
  title: ' Drehtag ',
  duration_min: 600,
  default_start: '08:00',
  reminders: [],
  travel_mode: null,
  prep_minutes: null,
  film_defaults: null,
  checklist_items: ['Akkus', ' ', 'Karten'],
  habit_id: null,
};

describe('templates', () => {
  it('stores templates and gives each new appointment its own packing list', async () => {
    const repos = createRepositories(testContext().ctx);
    const { id } = await repos.templates.create(INPUT);
    const template = await repos.templates.get(id);
    expect(template).toMatchObject({ title: 'Drehtag', checklist_items: ['Akkus', 'Karten'] });
    if (template === null) throw new Error('missing');
    const event = await repos.events.create({
      area_id: AREA,
      title: 'Drehtag',
      start_at: '2026-12-10T07:00:00.000Z',
      end_at: '2026-12-10T17:00:00.000Z',
      all_day: false,
      rrule: null,
      location_text: null,
      notes: null,
      travel_mode: null,
      travel_minutes: null,
      prep_minutes: null,
    });
    await applyTemplate(repos, { type: 'event', ref: event.id }, template, AREA);
    expect((await repos.events.get(event.id))?.template_id).toBe(id);
    // The packing list hangs on the appointment, not among the area's lists.
    expect(await repos.lists.forArea(AREA)).toEqual([]);
    const [packing] = await repos.lists.forTarget({ type: 'event', ref: event.id });
    expect(packing?.title).toBe('Packliste');
    expect((await repos.lists.items(packing?.id ?? '')).map((i) => i.text)).toEqual(['Akkus', 'Karten']);
  });

  it('ticks a habit only when the day has no log yet', async () => {
    const repos = createRepositories(testContext().ctx);
    expect(
      (await repos.habits.autoTick('9b1d2c3e-4f50-4a61-8b72-93a4b5c6d7e8', '2026-12-09')).entries,
    ).toHaveLength(1);
    await repos.habits.setLog('9b1d2c3e-4f50-4a61-8b72-93a4b5c6d7e8', '2026-12-09', null);
    expect(
      (await repos.habits.autoTick('9b1d2c3e-4f50-4a61-8b72-93a4b5c6d7e8', '2026-12-09')).entries,
    ).toHaveLength(0);
  });
});
