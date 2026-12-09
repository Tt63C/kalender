import { atLocalTime } from '@/shared/utils/wallTime';

import {
  checklistFromText,
  formFromTemplate,
  habitTicks,
  templateFromEvent,
  type TemplateInput,
} from './logic';

const AREA = '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12';
const NOW = atLocalTime('2026-12-09', 12, 0);

const template = (patch: Partial<TemplateInput> = {}): TemplateInput => ({
  area_id: AREA,
  title: 'Drehtag',
  duration_min: 600,
  default_start: '08:00',
  reminders: [{ offset_minutes: 60, kind: 'notification' }],
  travel_mode: 'car',
  prep_minutes: 30,
  film_defaults: { film_status: 'fix', call_before_minutes: 60, wrap_after_minutes: 660 },
  checklist_items: ['Akkus', 'Karten'],
  habit_id: null,
  ...patch,
});

describe('template logic', () => {
  it('turns an event into a template with relative film times', () => {
    const t = templateFromEvent(
      {
        title: 'Drehtag',
        start_at: atLocalTime('2026-12-10', 8, 0).toISOString(),
        end_at: atLocalTime('2026-12-10', 18, 0).toISOString(),
        all_day: false,
        rrule: null,
        location_text: 'Offenbach',
        notes: null,
        travel_mode: 'car',
        travel_minutes: 40,
        prep_minutes: 30,
        film_status: 'fix',
        call_at: atLocalTime('2026-12-10', 7, 0).toISOString(),
        wrap_at: atLocalTime('2026-12-10', 19, 0).toISOString(),
        shoot_day_no: 2,
        shoot_day_total: 5,
      },
      AREA,
      [60],
      [' Akkus ', '', 'Karten'],
    );
    expect(t).toEqual(template());
  });

  it('builds the event form on a chosen day', () => {
    const f = formFromTemplate(template(), '2026-12-12', NOW);
    expect([f.startDay, f.startTime, f.endDay, f.endTime]).toEqual([
      '2026-12-12',
      '08:00',
      '2026-12-12',
      '18:00',
    ]);
    expect([f.filmStatus, f.callTime, f.wrapTime, f.travelMode, f.prepMinutes, f.reminders]).toEqual([
      'fix',
      '07:00',
      '19:00',
      'car',
      '30',
      [60],
    ]);
    const noStart = formFromTemplate(template({ default_start: null, film_defaults: null }), null, NOW);
    expect([noStart.startDay, noStart.startTime, noStart.callTime]).toEqual(['2026-12-09', '13:00', '']);
    const allDay = formFromTemplate(template({ default_start: null, duration_min: 2880 }), '2026-12-12', NOW);
    expect([allDay.allDay, allDay.startDay, allDay.endDay]).toEqual([true, '2026-12-12', '2026-12-13']);
  });

  it('reads checklist lines', () => {
    expect(checklistFromText('- Akkus\n\n[ ] Karten\n• Stativ  \n')).toEqual(['Akkus', 'Karten', 'Stativ']);
  });

  it('ticks linked habits after the appointment ended', () => {
    const templates = new Map([
      ['t1', { habit_id: 'h1' }],
      ['t2', { habit_id: null }],
    ]);
    const item = (start: Date, end: Date, templateId: string | null, filmStatus: string | null = null) => ({
      start,
      end,
      templateId,
      filmStatus,
    });
    expect(
      habitTicks(
        [
          item(atLocalTime('2026-12-09', 7, 0), atLocalTime('2026-12-09', 8, 0), 't1'),
          item(atLocalTime('2026-12-09', 11, 0), atLocalTime('2026-12-09', 13, 0), 't1'),
          item(atLocalTime('2026-12-08', 7, 0), atLocalTime('2026-12-08', 8, 0), 't2'),
          item(atLocalTime('2026-12-08', 9, 0), atLocalTime('2026-12-08', 10, 0), 't1', 'cancelled'),
          item(atLocalTime('2026-12-01', 9, 0), atLocalTime('2026-12-01', 10, 0), 't1'),
          item(atLocalTime('2026-12-08', 9, 0), atLocalTime('2026-12-08', 10, 0), null),
        ],
        templates,
        NOW,
      ),
    ).toEqual([{ habitId: 'h1', day: '2026-12-09' }]);
  });
});
