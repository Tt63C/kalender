import { computeCheckinTime, DEFAULT_CHECKIN_SETTINGS, type CheckinItem } from './time';

const S = DEFAULT_CHECKIN_SETTINGS;
const item = (start: string, end: string, patch: Partial<CheckinItem> = {}): CheckinItem => ({
  start: new Date(start),
  end: new Date(end),
  allDay: false,
  cancelled: false,
  ...patch,
});
const berlin = (d: Date) =>
  new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(
    d,
  );

describe('computeCheckinTime', () => {
  it('uses the window start without appointments', () => {
    expect(berlin(computeCheckinTime('2026-12-09', [], S))).toBe('20:00');
  });

  it('keeps the window start when the last appointment ends early', () => {
    const items = [item('2026-12-09T08:00:00Z', '2026-12-09T17:00:00Z')]; // ends 18:00 Berlin
    expect(berlin(computeCheckinTime('2026-12-09', items, S))).toBe('20:00');
  });

  it('comes 30 minutes after a late appointment', () => {
    const items = [
      item('2026-12-09T18:00:00Z', '2026-12-09T20:15:00Z'), // ends 21:15
      item('2026-12-09T10:00:00Z', '2026-12-09T11:00:00Z'),
    ];
    expect(berlin(computeCheckinTime('2026-12-09', items, S))).toBe('21:45');
  });

  it('never comes later than the latest time', () => {
    const items = [item('2026-12-09T19:00:00Z', '2026-12-09T21:50:00Z')]; // ends 22:50
    expect(berlin(computeCheckinTime('2026-12-09', items, S))).toBe('23:00');
  });

  it('caps an appointment past midnight at the latest time', () => {
    const items = [item('2026-12-09T21:00:00Z', '2026-12-10T02:00:00Z')];
    expect(berlin(computeCheckinTime('2026-12-09', items, S))).toBe('23:00');
  });

  it('ignores all-day, cancelled and other days', () => {
    const items = [
      item('2026-12-08T23:00:00Z', '2026-12-09T23:00:00Z', { allDay: true }),
      item('2026-12-09T20:00:00Z', '2026-12-09T21:00:00Z', { cancelled: true }),
      item('2026-12-10T20:00:00Z', '2026-12-10T21:00:00Z'),
      item('2026-12-08T20:00:00Z', '2026-12-08T22:30:00Z'),
    ];
    expect(berlin(computeCheckinTime('2026-12-09', items, S))).toBe('20:00');
  });

  it('honours custom window, buffer and latest', () => {
    const settings = { ...S, window_start: '19:00', latest: '22:00', buffer_minutes: 15 };
    expect(berlin(computeCheckinTime('2026-12-09', [], settings))).toBe('19:00');
    const items = [item('2026-12-09T17:00:00Z', '2026-12-09T18:20:00Z')]; // ends 19:20
    expect(berlin(computeCheckinTime('2026-12-09', items, settings))).toBe('19:35');
  });

  it('treats a latest time before the window start as the window start', () => {
    expect(berlin(computeCheckinTime('2026-12-09', [], { ...S, latest: '18:00' }))).toBe('20:00');
  });

  it('works across the daylight-saving change', () => {
    // 2026-03-29: clocks jump to summer time; 20:00 CEST = 18:00 UTC.
    expect(computeCheckinTime('2026-03-29', [], S).toISOString()).toBe('2026-03-29T18:00:00.000Z');
    expect(computeCheckinTime('2026-10-25', [], S).toISOString()).toBe('2026-10-25T19:00:00.000Z');
  });

  it('rounds up to whole minutes', () => {
    const items = [item('2026-12-09T19:00:00Z', '2026-12-09T20:10:30Z')];
    expect(computeCheckinTime('2026-12-09', items, S).toISOString()).toBe('2026-12-09T20:41:00.000Z');
  });
});
