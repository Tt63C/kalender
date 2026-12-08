import { rangeOfDays, shiftAnchor, viewTitle, visibleDays } from './views';

describe('calendar views', () => {
  it('shows one, three or seven days', () => {
    expect(visibleDays('day', '2026-12-08')).toEqual(['2026-12-08']);
    expect(visibleDays('3day', '2026-12-31')).toEqual(['2026-12-31', '2027-01-01', '2027-01-02']);
    const week = visibleDays('week', '2026-12-10');
    expect(week[0]).toBe('2026-12-07');
    expect(week[6]).toBe('2026-12-13');
  });

  it('covers the month with Monday-based weeks', () => {
    const dec = visibleDays('month', '2026-12-08');
    expect(dec[0]).toBe('2026-11-30');
    expect(dec).toHaveLength(35);
    expect(dec[dec.length - 1]).toBe('2027-01-03');
    // February 2027 starts on a Monday and has exactly 4 weeks
    expect(visibleDays('month', '2027-02-14')).toHaveLength(28);
  });

  it('builds a half-open range in UTC', () => {
    expect(rangeOfDays(['2026-12-08'])).toEqual({
      start: new Date('2026-12-07T23:00:00.000Z'),
      end: new Date('2026-12-08T23:00:00.000Z'),
    });
  });

  it('pages per view', () => {
    expect(shiftAnchor('day', '2026-12-08', -1)).toBe('2026-12-07');
    expect(shiftAnchor('3day', '2026-12-08', 1)).toBe('2026-12-11');
    expect(shiftAnchor('week', '2026-12-10', 1)).toBe('2026-12-14');
    expect(shiftAnchor('month', '2027-01-31', 1)).toBe('2027-02-01');
    expect(shiftAnchor('agenda', '2026-12-08', 1)).toBe('2027-01-07');
  });

  it('formats German titles', () => {
    expect(viewTitle('day', '2026-12-08')).toBe('Dienstag, 8. Dezember');
    expect(viewTitle('month', '2026-12-08')).toBe('Dezember 2026');
    expect(viewTitle('week', '2026-12-08')).toBe('7. Dez. – 13. Dez. 2026');
  });
});
