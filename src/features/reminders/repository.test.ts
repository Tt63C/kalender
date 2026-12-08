import { testContext } from '@/data/testing/context';

import { createReminderRepository, reminderLabel } from './repository';

describe('reminder repository', () => {
  it('replaces the reminders of a target', async () => {
    const { ctx } = testContext();
    const repo = createReminderRepository(ctx);
    await repo.setFor('event', 'e1', [15, 60, 15]);
    await repo.setFor('event', 'e1', [60, 1440]);
    expect((await repo.listFor('event', 'e1')).map((r) => r.offset_minutes)).toEqual([60, 1440]);
  });

  it('labels offsets in German', () => {
    expect(reminderLabel(0)).toBe('Zum Beginn');
    expect(reminderLabel(15)).toBe('15 Minuten vorher');
    expect(reminderLabel(60)).toBe('1 Stunde vorher');
    expect(reminderLabel(1440)).toBe('1 Tag vorher');
    expect(reminderLabel(2880)).toBe('2 Tage vorher');
  });
});
