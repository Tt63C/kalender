import {
  areaSchema,
  eventSchema,
  habitSchema,
  inboxItemSchema,
  noteSchema,
  settingSchema,
  trashExternalSchema,
} from './tables';

const base = {
  id: '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d11',
  user_id: '9b2f6c1e-2d4a-4c7e-8f10-1a2b3c4d5e6f',
  created_at: '2026-12-07T10:00:00.000Z',
  updated_at: '2026-12-07T10:00:00.000Z',
  // Supabase returns microseconds and an explicit offset.
  server_updated_at: '2026-12-07T10:00:00.123456+00:00',
  deleted_at: null,
};

const area = {
  ...base,
  name: 'Arbeit',
  color: '#7C9CFF',
  icon: 'briefcase',
  scope: 'work',
  film_enabled: true,
  default_occasion: 'set',
  sort_order: 0,
  archived: false,
};

const event = {
  ...base,
  area_id: '3f0e8a52-6b8e-4f43-9a3a-6f2a9a0c1d12',
  title: 'Dreh',
  start_at: '2026-12-08T06:00:00+00:00',
  end_at: '2026-12-08T16:00:00+00:00',
  all_day: false,
  rrule: null,
  exdates: [],
  location_text: null,
  notes: null,
  travel_minutes: 35,
  prep_minutes: null,
  smart_wake: true,
  film_status: 'option_1',
  call_at: '2026-12-08T06:00:00+00:00',
  wrap_at: null,
  shoot_day_no: 1,
  shoot_day_total: 3,
  travel_mode: 'car',
  template_id: null,
  pending_ical_export: false,
};

describe('zod models', () => {
  it('accepts rows in the shape Supabase returns', () => {
    expect(areaSchema.safeParse(area).success).toBe(true);
    expect(eventSchema.safeParse(event).success).toBe(true);
  });

  it('rejects unknown keys (strict)', () => {
    expect(areaSchema.safeParse({ ...area, secret: 'x' }).success).toBe(false);
  });

  it('rejects invalid enum values and colors', () => {
    expect(areaSchema.safeParse({ ...area, scope: 'hobby' }).success).toBe(false);
    expect(areaSchema.safeParse({ ...area, color: 'blue' }).success).toBe(false);
    expect(eventSchema.safeParse({ ...event, film_status: 'maybe' }).success).toBe(false);
  });

  it('rejects events that end before they start', () => {
    expect(eventSchema.safeParse({ ...event, end_at: '2026-12-08T05:00:00+00:00' }).success).toBe(false);
  });

  it('requires note target type and ref together', () => {
    const note = {
      ...base,
      area_id: null,
      title: 'Idee',
      body_md: '# Idee',
      target_type: null,
      target_ref: null,
    };
    expect(noteSchema.safeParse(note).success).toBe(true);
    expect(noteSchema.safeParse({ ...note, target_type: 'person' }).success).toBe(false);
  });

  it('validates habit weekdays and reminder time', () => {
    const habit = {
      ...base,
      area_id: null,
      title: 'Lesen',
      icon: 'book',
      color: '#7BD88F',
      schedule_type: 'weekdays',
      weekdays: [1, 3, 5],
      target_per_week: null,
      streak_mode: 'freeze',
      freezes_per_week: 1,
      reminder_time: '07:30',
      active: true,
    };
    expect(habitSchema.safeParse(habit).success).toBe(true);
    expect(habitSchema.safeParse({ ...habit, weekdays: [0] }).success).toBe(false);
    expect(habitSchema.safeParse({ ...habit, reminder_time: '24:00' }).success).toBe(false);
  });

  it('accepts arbitrary JSON as setting value', () => {
    expect(settingSchema.safeParse({ ...base, key: 'mode', value: { filter: 'work' } }).success).toBe(true);
  });

  it('validates inbox items and trash snapshots', () => {
    const inbox = { ...base, text: 'Idee', source: 'app', area_id: null, processed_at: null };
    expect(inboxItemSchema.safeParse(inbox).success).toBe(true);
    expect(inboxItemSchema.safeParse({ ...inbox, text: '' }).success).toBe(false);
    expect(inboxItemSchema.safeParse({ ...inbox, source: 'mail' }).success).toBe(false);
    expect(trashExternalSchema.safeParse({ ...base, snapshot: { title: 'Dreh' } }).success).toBe(true);
    expect(trashExternalSchema.safeParse({ ...base, snapshot: [1] }).success).toBe(false);
  });

  it('rejects unknown travel modes', () => {
    expect(eventSchema.safeParse({ ...event, travel_mode: 'plane' }).success).toBe(false);
    expect(eventSchema.safeParse({ ...event, travel_mode: null }).success).toBe(true);
  });
});
