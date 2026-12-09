import type { CalendarItem } from '@/features/calendar/items';

import {
  diffSchedule,
  EVENT_NOTIFICATION_BUDGET,
  IOS_NOTIFICATION_LIMIT,
  planNotifications,
  signatureOf,
} from './planner';
import type { Reminder } from './repository';

const NOW = new Date('2026-12-08T10:00:00Z'); // 11:00 Berlin

function item(overrides: Partial<CalendarItem> = {}): CalendarItem {
  return {
    key: 'app:e1|2026-12-08T13:00:00.000Z',
    source: 'app',
    ref: 'e1',
    originalStart: '2026-12-08T13:00:00.000Z',
    title: 'Dreh',
    start: new Date('2026-12-08T13:00:00Z'),
    end: new Date('2026-12-08T15:00:00Z'),
    allDay: false,
    recurring: false,
    areaId: null,
    color: '#7C9CFF',
    locationText: 'Offenbach',
    filmStatus: null,
    film: null,
    templateId: null,
    readOnly: false,
    ...overrides,
  };
}

function reminder(target: string, offset: number, overrides: Partial<Reminder> = {}): Reminder {
  return {
    id: `r-${target}-${offset}`,
    user_id: 'u',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    server_updated_at: null,
    deleted_at: null,
    target_type: 'event',
    target_ref: target,
    offset_minutes: offset,
    kind: 'notification',
    ...overrides,
  };
}

describe('notification planner', () => {
  it('plans future reminders with German text and a deep link', () => {
    const [n] = planNotifications([item()], [reminder('e1', 15)], NOW);
    expect(n).toEqual({
      identifier: 'event|app:e1|2026-12-08T13:00:00.000Z|15',
      fireAt: new Date('2026-12-08T12:45:00Z'),
      title: 'Dreh',
      body: 'In 15 Minuten · 14:00–16:00 · Offenbach',
      url: '/event/e1?start=2026-12-08T13%3A00%3A00.000Z',
    });
  });

  it('skips reminders in the past, cancelled shoots and alarms', () => {
    const planned = planNotifications(
      [item(), item({ key: 'app:e2|x', ref: 'e2', filmStatus: 'cancelled' })],
      [reminder('e1', 240), reminder('e1', 0), reminder('e2', 5), reminder('e1', 30, { kind: 'alarm' })],
      NOW,
    );
    expect(planned.map((p) => p.identifier)).toEqual(['event|app:e1|2026-12-08T13:00:00.000Z|0']);
    expect(planned[0]?.body).toMatch(/^Jetzt · /);
  });

  it('names the day for reminders a day ahead', () => {
    const tomorrow = item({ start: new Date('2026-12-09T12:00:00Z'), end: new Date('2026-12-09T13:00:00Z') });
    const [n] = planNotifications([tomorrow], [reminder('e1', 1440)], NOW);
    expect(n?.body).toBe('Morgen · Mi., 9. Dez., 13:00–14:00 · Offenbach');
  });

  it('uses series-wide reminders for iCloud occurrences', () => {
    const icloud = item({
      key: 'ext:ABC|2026-12-08T13:00:00.000Z',
      source: 'icloud',
      ref: 'ABC|2026-12-08T13:00:00.000Z',
    });
    const [n] = planNotifications([icloud], [reminder('ABC', 60, { target_type: 'external_event' })], NOW);
    expect(n?.url).toBe('/external/ABC%7C2026-12-08T13%3A00%3A00.000Z');
    expect(n?.body).toMatch(/^In 1 Stunde/);
  });

  it('keeps only the next due ones within the budget, leaving room under the iOS limit', () => {
    const many = Array.from({ length: 80 }, (_, i) =>
      item({
        key: `app:e|${i}`,
        start: new Date(NOW.getTime() + (i + 1) * 3_600_000),
        end: new Date(NOW.getTime() + (i + 2) * 3_600_000),
      }),
    );
    const planned = planNotifications(many, [reminder('e1', 0)], NOW);
    expect(planned).toHaveLength(EVENT_NOTIFICATION_BUDGET);
    expect(EVENT_NOTIFICATION_BUDGET).toBeLessThan(IOS_NOTIFICATION_LIMIT);
    expect(planned[0]?.identifier).toBe('event|app:e|0|0');
  });

  it('changes only what differs and leaves foreign notifications alone', () => {
    const [a, b] = planNotifications(
      [
        item(),
        item({
          key: 'app:e1|y',
          start: new Date('2026-12-08T16:00:00Z'),
          end: new Date('2026-12-08T17:00:00Z'),
        }),
      ],
      [reminder('e1', 15)],
      NOW,
    );
    const diff = diffSchedule(
      [
        { identifier: a!.identifier, signature: signatureOf(a!) },
        { identifier: b!.identifier, signature: 'old' },
        { identifier: 'event|gone|15', signature: 'x' },
        { identifier: 'smartwake-2026-12-09', signature: null },
      ],
      [a!, b!],
    );
    expect(diff.cancel).toEqual([b!.identifier, 'event|gone|15']);
    expect(diff.schedule.map((s) => s.identifier)).toEqual([b!.identifier]);
  });
});
