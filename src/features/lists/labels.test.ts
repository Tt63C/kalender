import { dueLabel } from './labels';

describe('dueLabel', () => {
  it('names due dates relative to today', () => {
    expect(dueLabel('2026-12-09', '2026-12-09')).toEqual({ text: 'Heute', tone: 'today' });
    expect(dueLabel('2026-12-10', '2026-12-09')).toEqual({ text: 'Morgen', tone: 'soon' });
    expect(dueLabel('2026-12-08', '2026-12-09')).toEqual({ text: 'Gestern', tone: 'overdue' });
    expect(dueLabel('2026-12-01', '2026-12-09').text).toBe('Überfällig · Di., 1. Dez.');
    expect(dueLabel('2026-12-11', '2026-12-09')).toEqual({ text: 'Fr., 11. Dez.', tone: 'soon' });
    expect(dueLabel('2027-01-20', '2026-12-09').tone).toBe('later');
  });
});
