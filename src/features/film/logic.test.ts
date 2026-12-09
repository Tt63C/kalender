import { atLocalTime } from '@/shared/utils/wallTime';

import {
  filmInfo,
  optionBadge,
  passesOnlyFix,
  rebaseFilm,
  shootDayLabel,
  slateItem,
  wrapInstant,
  type FilmInfo,
  type FilmStatus,
} from './logic';

const none = { film_status: null, call_at: null, wrap_at: null, shoot_day_no: null, shoot_day_total: null };

describe('film logic', () => {
  it('moves call and wrap with each occurrence', () => {
    const base = '2026-12-07T08:00:00.000Z';
    const info = filmInfo(
      {
        ...none,
        film_status: 'fix',
        call_at: '2026-12-07T06:30:00.000Z',
        wrap_at: '2026-12-07T18:00:00.000Z',
      },
      base,
      new Date('2026-12-14T08:00:00.000Z'),
    );
    expect(info?.callAt?.toISOString()).toBe('2026-12-14T06:30:00.000Z');
    expect(info?.wrapAt?.toISOString()).toBe('2026-12-14T18:00:00.000Z');
    expect(filmInfo(none, base, new Date(base))).toBeNull();
  });

  it('rebases call and wrap when the start moves', () => {
    const moved = rebaseFilm(
      { call_at: '2026-12-07T06:30:00.000Z', wrap_at: null },
      '2026-12-07T08:00:00.000Z',
      '2026-12-08T09:00:00.000Z',
    );
    expect(moved).toEqual({ call_at: '2026-12-08T07:30:00.000Z', wrap_at: null });
  });

  it('labels options and shoot days and filters "nur Fix"', () => {
    expect(optionBadge('option_1')).toBe('1. Opt.');
    expect(optionBadge('option_2')).toBe('2. Opt.');
    expect(optionBadge('fix')).toBeNull();
    expect(shootDayLabel(3, 12)).toBe('Drehtag 3/12');
    expect(shootDayLabel(3, null)).toBe('Drehtag 3');
    expect(shootDayLabel(null, 12)).toBeNull();
    expect(passesOnlyFix('option_1', true)).toBe(false);
    expect(passesOnlyFix('cancelled', true)).toBe(false);
    expect(passesOnlyFix('fix', true)).toBe(true);
    expect(passesOnlyFix(null, true)).toBe(true);
    expect(passesOnlyFix('option_2', false)).toBe(true);
  });

  it('puts a wrap before the call on the next day', () => {
    const call = atLocalTime('2026-12-09', 18, 0);
    expect(wrapInstant('2026-12-09', 4, 0, call).toISOString()).toBe(
      atLocalTime('2026-12-10', 4, 0).toISOString(),
    );
    expect(wrapInstant('2026-12-09', 20, 0, call).toISOString()).toBe(
      atLocalTime('2026-12-09', 20, 0).toISOString(),
    );
  });

  it('picks the next shoot day for the slate card', () => {
    const now = atLocalTime('2026-12-09', 12, 0);
    const item = (key: string, day: string, hour: number, status: FilmStatus | null, film = true) => {
      const start = atLocalTime(day, hour, 0);
      const info: FilmInfo = { status, callAt: start, wrapAt: null, shootDayNo: 1, shootDayTotal: 2 };
      return {
        key,
        start,
        end: new Date(start.getTime() + 8 * 3_600_000),
        filmStatus: status,
        film: film ? info : null,
      };
    };
    expect(
      slateItem([item('past', '2026-12-09', 2, 'fix'), item('none', '2026-12-09', 13, null, false)], now),
    ).toBeNull();
    expect(
      slateItem(
        [
          item('opt', '2026-12-10', 7, 'option_1'),
          item('fix', '2026-12-10', 9, 'fix'),
          item('x', '2026-12-10', 6, 'cancelled'),
        ],
        now,
      )?.key,
    ).toBe('fix');
    expect(
      slateItem([item('tomorrow', '2026-12-10', 7, 'fix'), item('today', '2026-12-09', 8, 'fix')], now)?.key,
    ).toBe('today');
    expect(slateItem([item('later', '2026-12-11', 7, 'fix')], now)).toBeNull();
  });
});
