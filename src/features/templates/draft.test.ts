import { draftToInput } from './draft';

jest.mock(
  '@/shared/ui/icons',
  () => new Proxy({}, { get: (_t, name) => (name === '__esModule' ? false : () => null) }),
);
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));

const draft = {
  title: ' Drehtag ',
  areaId: 'a1',
  duration: '600',
  start: '8:00',
  reminders: [60],
  travelMode: 'car' as const,
  prep: '30',
  filmStatus: 'fix' as const,
  callBefore: '60',
  wrapAfter: '',
  checklist: '- Akkus\nKarten\n',
  habitId: null,
};

describe('template draft', () => {
  it('validates and converts the form', () => {
    expect(draftToInput(draft, true)).toEqual({
      area_id: 'a1',
      title: 'Drehtag',
      duration_min: 600,
      default_start: '08:00',
      reminders: [{ offset_minutes: 60, kind: 'notification' }],
      travel_mode: 'car',
      prep_minutes: 30,
      film_defaults: { film_status: 'fix', call_before_minutes: 60, wrap_after_minutes: null },
      checklist_items: ['Akkus', 'Karten'],
      habit_id: null,
    });
    expect(draftToInput(draft, false)).toMatchObject({ film_defaults: null });
    expect(draftToInput({ ...draft, title: ' ' }, true)).toBe('Bitte gib einen Namen ein.');
    expect(draftToInput({ ...draft, duration: '0' }, true)).toBe(
      'Dauer: bitte Minuten zwischen 1 und 10080 eingeben.',
    );
    expect(draftToInput({ ...draft, start: '25:00' }, true)).toBe(
      'Startzeit: bitte eine Uhrzeit wie 08:00 oder leer lassen.',
    );
  });
});
