import { testContext } from '@/data/testing/context';
import { createRepositories } from '@/data/repositories';

import { newEventForm } from './eventForm';
import { FormError, newEventTarget, type SaveResult } from './formTargets';

jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000999' }));

const AREA = '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12';

function setup() {
  const { ctx } = testContext();
  return createRepositories(ctx);
}

function form(overrides = {}) {
  return {
    ...newEventForm({
      start: new Date('2026-12-09T06:00:00Z'),
      areaId: AREA,
      reminders: [15],
      title: 'Dreh',
    }),
    ...overrides,
  };
}

describe('form targets', () => {
  it('creates app events with reminders and marks the inbox item processed', async () => {
    const repos = setup();
    const added = await repos.inbox.add('Dreh planen', 'app');
    const target = newEventTarget(repos, added!.id, null);
    const result = await target.save(form(), 'all');
    expect(result.undoable).toBe(true);
    const [event] = await repos.events.listInRange({
      start: new Date('2026-12-09T00:00:00Z'),
      end: new Date('2026-12-10T00:00:00Z'),
    });
    expect(event?.title).toBe('Dreh');
    expect((await repos.reminders.listFor('event', event!.id)).map((r) => r.offset_minutes)).toEqual([15]);
    expect(await repos.inbox.listOpen()).toHaveLength(0);
  });

  it('creates in iCloud when the area has a write target', async () => {
    const repos = setup();
    await repos.ical.setMapping({ id: 'cal-1', title: 'Arbeit' }, { area_id: AREA, is_write_target: true });
    const created: SaveResult = {
      label: 'Termin in iCloud angelegt',
      changes: { entries: [] },
      revert: null,
      undoable: true,
    };
    const createInIcloud = jest.fn(async () => created);
    const result = await newEventTarget(repos, null, createInIcloud).save(form(), 'all');
    expect(createInIcloud).toHaveBeenCalledWith(expect.objectContaining({ title: 'Dreh' }), 'cal-1');
    expect(result.label).toBe('Termin in iCloud angelegt');
    expect(
      await repos.events.listInRange({
        start: new Date('2026-12-01T00:00:00Z'),
        end: new Date('2026-12-31T00:00:00Z'),
      }),
    ).toHaveLength(0);
  });

  it('reports validation errors as FormError', async () => {
    const repos = setup();
    await expect(newEventTarget(repos, null, null).save(form({ title: '' }), 'all')).rejects.toBeInstanceOf(
      FormError,
    );
  });
});
