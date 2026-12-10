import { describe, expect, test } from 'bun:test';
import {
  computeLvlsBoundaries,
  getCurrentAccrualPlanLevelIdx,
  getCurrentAccrualPlanLevelIdxForAccrual,
  getCurrentAccrualPlanLevels,
  getNextLvlStart,
} from '@odoo/addon-hr-holidays';

import { level } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py:782-812
// (_get_lvls_boundaries, _get_next_lvl_start).
// Odoo cases: test_accrual_allocations.py:test_accrual_transition_immediately and
// test_accrual_transition_after_period (2 level plan: starts 1 and 10 days after).
describe('accrual level boundaries', () => {
  const first = level({ startCount: 1, frequency: 'weekly' });
  const second = level({ startCount: 10, frequency: 'weekly' });

  test('immediately uses the raw start dates', () => {
    expect(
      computeLvlsBoundaries({
        dateFrom: '2017-12-05',
        transitionMode: 'immediately',
        levels: [first, second],
      }),
    ).toEqual(['2017-12-06', '2017-12-15']);
  });

  test('end_of_accrual moves later levels to their first accrual date', () => {
    // 2025-07-18 is a Friday, so the weekly level starts on Monday 2025-07-21.
    expect(
      computeLvlsBoundaries({
        dateFrom: '2025-07-08',
        transitionMode: 'end_of_accrual',
        levels: [first, second],
      }),
    ).toEqual(['2025-07-09', '2025-07-21']);
  });

  test('without levels there are no boundaries', () => {
    expect(
      computeLvlsBoundaries({ dateFrom: '2025-07-08', transitionMode: 'immediately', levels: [] }),
    ).toEqual([]);
  });

  test('the next level start is null for the last level', () => {
    const boundaries = ['2017-12-06', '2017-12-15'];
    expect(getNextLvlStart({ levelIdx: 0, boundaries })).toBe('2017-12-15');
    expect(getNextLvlStart({ levelIdx: 1, boundaries })).toBeNull();
  });
});

// Odoo 20 source: hr_leave_allocation.py:531-593
// (_get_current_accrual_plan_levels and its idx variants).
// Odoo case: test_accrual_transition_immediately asserts the level per date.
describe('current accrual level', () => {
  const levels = [level({ startCount: 1 }), level({ startCount: 10 })];
  const boundaries = ['2017-12-06', '2017-12-15'];
  const base = { levels, boundaries, targetDate: '2017-12-06' };

  test('before the first level there is none', () => {
    expect(getCurrentAccrualPlanLevels({ ...base, targetDate: '2017-12-05' })).toBeNull();
  });

  test('after date_to there is none', () => {
    expect(
      getCurrentAccrualPlanLevels({ ...base, targetDate: '2017-12-20', dateTo: '2017-12-19' }),
    ).toBeNull();
  });

  test('the level in effect is returned, both on a transition', () => {
    expect(getCurrentAccrualPlanLevels(base)).toEqual({
      currentLevel: { level: levels[0], index: 0 },
    });
    expect(
      getCurrentAccrualPlanLevels({ ...base, targetDate: '2017-12-14' })?.currentLevel.index,
    ).toBe(0);
    expect(getCurrentAccrualPlanLevels({ ...base, targetDate: '2017-12-15' })).toEqual({
      previousLevel: { level: levels[0], index: 0 },
      currentLevel: { level: levels[1], index: 1 },
    });
    expect(
      getCurrentAccrualPlanLevels({ ...base, targetDate: '2018-01-01' })?.currentLevel.index,
    ).toBe(1);
  });

  test('the idx variant returns the level starting on a transition', () => {
    expect(getCurrentAccrualPlanLevelIdx({ ...base, targetDate: '2017-12-15' })?.index).toBe(1);
  });

  test('the accrual level is the previous one on a transition only when accruing at the end', () => {
    const transition = { ...base, targetDate: '2017-12-15' };
    expect(
      getCurrentAccrualPlanLevelIdxForAccrual({ ...transition, accruedGainTime: 'end' }),
    ).toMatchObject({ currentLevel: { index: 1 }, accrualLevel: { index: 0 } });
    expect(
      getCurrentAccrualPlanLevelIdxForAccrual({ ...transition, accruedGainTime: 'start' }),
    ).toMatchObject({ currentLevel: { index: 1 }, accrualLevel: { index: 1 } });
    expect(
      getCurrentAccrualPlanLevelIdxForAccrual({
        ...base,
        targetDate: '2017-12-07',
        accruedGainTime: 'end',
      }),
    ).toMatchObject({ accrualLevel: { index: 0 } });
  });
});
