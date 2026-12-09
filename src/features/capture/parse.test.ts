import { atLocalTime } from '@/shared/utils/wallTime';

import { matchNamed, recognize, type Recognized } from './parse';

// Wednesday, 9 December 2026, 12:00 in Berlin.
const NOW = atLocalTime('2026-12-09', 12, 0);
const AREAS = [
  { id: 'work', name: 'Arbeit' },
  { id: 'private', name: 'Privat' },
  { id: 'sport', name: 'Sport & Fitness' },
];
const PEOPLE = [
  { id: 'anna', name: 'Anna Schmidt' },
  { id: 'paul', name: 'Paul Becker' },
  { id: 'jo', name: 'Jörg Müller' },
];

const r = (text: string) => recognize(text, { now: NOW, areas: AREAS, people: PEOPLE });
const at = (day: string, h: number, m = 0) => atLocalTime(day, h, m);

type Expect = Partial<Recognized>;

/** [input, expected] – at least 30 German sentences (PROMPT.md §13.2). */
const CASES: [string, Expect][] = [
  [
    'Do 7 Uhr Dreh Offenbach 10h',
    { kind: 'event', title: 'Dreh Offenbach', start: at('2026-12-10', 7), end: at('2026-12-10', 17) },
  ],
  [
    'morgen 9 Uhr Dreh',
    { kind: 'event', title: 'Dreh', start: at('2026-12-10', 9), end: null, allDay: false },
  ],
  ['Morgen Zahnarzt', { kind: 'event', title: 'Zahnarzt', start: at('2026-12-10', 0), allDay: true }],
  ['am Freitag um 14:30 Meeting', { kind: 'event', title: 'Meeting', start: at('2026-12-11', 14, 30) }],
  ['übermorgen 18 Uhr Kino', { kind: 'event', title: 'Kino', start: at('2026-12-11', 18) }],
  ['12.12. 10 Uhr Probe', { kind: 'event', title: 'Probe', start: at('2026-12-12', 10) }],
  ['Probe am 12.12. um 10', { kind: 'event', title: 'Probe', start: at('2026-12-12', 10) }],
  [
    '24.12.2026 Weihnachten',
    { kind: 'event', title: 'Weihnachten', start: at('2026-12-24', 0), allDay: true },
  ],
  ['Meeting 3.1.', { kind: 'event', title: 'Meeting', start: at('2027-01-03', 0), allDay: true }],
  ['heute 20 Uhr Anruf Mama', { kind: 'event', title: 'Anruf Mama', start: at('2026-12-09', 20) }],
  ['nächsten Montag Schnitt', { kind: 'event', title: 'Schnitt', start: at('2026-12-14', 0), allDay: true }],
  [
    'von 9 bis 12 Uhr Meeting morgen',
    { kind: 'event', title: 'Meeting', start: at('2026-12-10', 9), end: at('2026-12-10', 12) },
  ],
  [
    'Sa 10-14 Uhr Markt',
    { kind: 'event', title: 'Markt', start: at('2026-12-12', 10), end: at('2026-12-12', 14) },
  ],
  [
    'morgen Dreh 9-18 Uhr',
    { kind: 'event', title: 'Dreh', start: at('2026-12-10', 9), end: at('2026-12-10', 18) },
  ],
  ['Fr. 19 Uhr Konzert', { kind: 'event', title: 'Konzert', start: at('2026-12-11', 19) }],
  ['Mittwoch 9:00 Dreh', { kind: 'event', title: 'Dreh', start: at('2026-12-16', 9) }],
  ['Montag 7.30 Uhr Call', { kind: 'event', title: 'Call', start: at('2026-12-14', 7, 30) }],
  ['am 3. Januar Urlaub', { kind: 'event', title: 'Urlaub', start: at('2027-01-03', 0), allDay: true }],
  ['Kino 20h', { kind: 'event', title: 'Kino', start: at('2026-12-09', 20), end: null }],
  ['15:00 Telefonat', { kind: 'event', title: 'Telefonat', start: at('2026-12-09', 15) }],
  [
    'morgen 10 Uhr Workshop 90 min',
    { kind: 'event', title: 'Workshop', start: at('2026-12-10', 10), end: at('2026-12-10', 11, 30) },
  ],
  [
    'Fr 22 Uhr Nachtdreh bis 4 Uhr',
    { kind: 'event', title: 'Nachtdreh', start: at('2026-12-11', 22), end: at('2026-12-12', 4) },
  ],
  ['Dienstag Abend Essen', { kind: 'event', title: 'Essen', start: at('2026-12-15', 18), allDay: false }],
  [
    'Treffen mit @Paul am Sonntag',
    { kind: 'event', title: 'Treffen mit Paul', start: at('2026-12-13', 0), personIds: ['paul'] },
  ],
  ['morgen früh Joggen', { kind: 'event', title: 'früh Joggen', start: at('2026-12-10', 0), allDay: true }],
  ['- Rechnung schreiben', { kind: 'task', title: 'Rechnung schreiben', dueDay: null }],
  ['[] Akkus laden', { kind: 'task', title: 'Akkus laden' }],
  ['[ ] Festplatte kaufen #arbeit', { kind: 'task', title: 'Festplatte kaufen', areaId: 'work' }],
  ['- Steuer morgen', { kind: 'task', title: 'Steuer', dueDay: '2026-12-10' }],
  ['Rückruf Studio !', { kind: 'task', title: 'Rückruf Studio', dueDay: '2026-12-09' }],
  [
    '! Miete überweisen #privat',
    { kind: 'task', title: 'Miete überweisen', areaId: 'private', dueDay: '2026-12-09' },
  ],
  ['Idee für Musikvideo', { kind: 'note', title: 'Idee für Musikvideo', start: null }],
  ['Bericht schreiben', { kind: 'note', title: 'Bericht schreiben' }],
  ['Frühstück mit Anna', { kind: 'note', title: 'Frühstück mit Anna', start: null }],
  ['Kamera reinigen #Sport', { kind: 'note', title: 'Kamera reinigen', areaId: 'sport' }],
  [
    'Drehbuch lesen #unbekannt',
    { kind: 'note', title: 'Drehbuch lesen', areaId: null, unknownArea: 'unbekannt' },
  ],
  [
    'Kaffee mit @anna und @jörg morgen 9 Uhr',
    { kind: 'event', title: 'Kaffee mit anna und jörg', personIds: ['anna', 'jo'] },
  ],
  ['Call mit @Max', { kind: 'note', unknownPeople: ['Max'], personIds: [] }],
  [
    'Dreh 2 Std morgen 8 Uhr #Arbeit',
    { kind: 'event', title: 'Dreh', areaId: 'work', end: at('2026-12-10', 10) },
  ],
];

describe('capture recognition', () => {
  it('has at least 30 German example sentences', () => {
    expect(CASES.length).toBeGreaterThanOrEqual(30);
  });

  it.each(CASES)('%s', (input, expected) => {
    expect(r(input)).toMatchObject(expected);
  });

  it('matches areas and people by exact name or unique prefix', () => {
    expect(matchNamed('arb', AREAS)?.id).toBe('work');
    expect(matchNamed('Fitness', AREAS)?.id).toBe('sport');
    expect(matchNamed('becker', PEOPLE)?.id).toBe('paul');
    expect(matchNamed('joerg', PEOPLE)).toBeNull();
    expect(matchNamed('jorg', PEOPLE)?.id).toBe('jo');
    expect(matchNamed('a', [...PEOPLE, { id: 'alex', name: 'Alex' }])).toBeNull();
  });

  it('treats a lone dash as an empty note and survives empty input', () => {
    expect(r('-')).toMatchObject({ kind: 'note', title: '' });
    expect(r('   ')).toMatchObject({ kind: 'note', title: '' });
  });
});
