import { describe, expect, test } from 'bun:test';
import {
  getLevelTransitionDate,
  getNextDate,
  getPreviousDate,
  getStartDate,
} from '@odoo/addon-hr-holidays';

import { level } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave_accrual_plan_level.py:306-398
// (_get_next_date, _get_previous_date).
// Odoo cases: test_accrual_allocations.py:test_frequency_weekly, _bimonthly,
// _monthly, _biyearly and _yearly.
describe('getNextDate', () => {
  test('daily is the next day', () => {
    expect(getNextDate(level({ frequency: 'daily' }), '2021-09-03')).toBe('2021-09-04');
  });

  test('weekly is the next selected weekday, tested from a Friday', () => {
    // test_frequency_weekly: date_from 2021-09-03 is a Friday, the next Monday
    // is 2021-09-06, then 2021-09-13.
    expect(getNextDate(level({ frequency: 'weekly', weekDay: '0' }), '2021-09-03')).toBe(
      '2021-09-06',
    );
    expect(getNextDate(level({ frequency: 'weekly', weekDay: '0' }), '2021-09-06')).toBe(
      '2021-09-13',
    );
  });

  test('bimonthly is the next of the two days of the month', () => {
    // test_frequency_bimonthly: days 1 and 15.
    expect(getNextDate(level({ frequency: 'bimonthly' }), '2021-09-03')).toBe('2021-09-15');
    expect(getNextDate(level({ frequency: 'bimonthly' }), '2021-09-15')).toBe('2021-10-01');
  });

  test('monthly is the next first day', () => {
    // test_frequency_monthly: first_day 1.
    expect(getNextDate(level({ frequency: 'monthly' }), '2021-09-30')).toBe('2021-10-01');
    expect(getNextDate(level({ frequency: 'monthly' }), '2021-10-01')).toBe('2021-11-01');
  });

  test('a day past the month length is clamped', () => {
    expect(getNextDate(level({ frequency: 'monthly', firstDay: '31' }), '2021-02-10')).toBe(
      '2021-02-28',
    );
    expect(getNextDate(level({ frequency: 'monthly', firstDay: '31' }), '2021-02-28')).toBe(
      '2021-03-31',
    );
  });

  test('biyearly is the next of the two dates of the year', () => {
    // test_frequency_biyearly: January 1st and July 1st.
    expect(
      getNextDate(
        level({ frequency: 'biyearly', firstMonth: '1', secondMonth: '7' }),
        '2021-09-01',
      ),
    ).toBe('2022-01-01');
    expect(
      getNextDate(
        level({ frequency: 'biyearly', firstMonth: '1', secondMonth: '7' }),
        '2022-01-01',
      ),
    ).toBe('2022-07-01');
  });

  test('yearly is the next selected date', () => {
    // test_frequency_yearly: January 1st.
    expect(getNextDate(level({ frequency: 'yearly' }), '2021-09-01')).toBe('2022-01-01');
    expect(getNextDate(level({ frequency: 'yearly' }), '2022-01-01')).toBe('2023-01-01');
  });
});

describe('getPreviousDate', () => {
  test('daily is the day itself', () => {
    expect(getPreviousDate(level({ frequency: 'daily' }), '2021-09-03')).toBe('2021-09-03');
  });

  test('weekly is the last selected weekday on or before', () => {
    expect(getPreviousDate(level({ frequency: 'weekly', weekDay: '0' }), '2021-09-05')).toBe(
      '2021-08-30',
    );
    expect(getPreviousDate(level({ frequency: 'weekly', weekDay: '0' }), '2021-09-06')).toBe(
      '2021-09-06',
    );
  });

  test('bimonthly picks the last of the two days', () => {
    expect(getPreviousDate(level({ frequency: 'bimonthly' }), '2021-09-15')).toBe('2021-09-15');
    expect(getPreviousDate(level({ frequency: 'bimonthly' }), '2021-09-14')).toBe('2021-09-01');
    expect(getPreviousDate(level({ frequency: 'bimonthly' }), '2021-08-31')).toBe('2021-08-15');
  });

  test('monthly picks the last first day', () => {
    expect(getPreviousDate(level({ frequency: 'monthly' }), '2021-09-30')).toBe('2021-09-01');
    expect(getPreviousDate(level({ frequency: 'monthly' }), '2021-10-01')).toBe('2021-10-01');
  });

  test('biyearly and yearly pick the last date on or before', () => {
    expect(
      getPreviousDate(
        level({ frequency: 'biyearly', firstMonth: '1', secondMonth: '7' }),
        '2022-06-30',
      ),
    ).toBe('2022-01-01');
    expect(getPreviousDate(level({ frequency: 'yearly' }), '2021-12-31')).toBe('2021-01-01');
    expect(getPreviousDate(level({ frequency: 'yearly' }), '2022-01-01')).toBe('2022-01-01');
  });
});

// Odoo 20 source: hr_leave_accrual_plan_level.py:400-422
// (_get_level_transition_date, _get_start_date).
// Odoo case: test_accrual_allocations.py:test_accrual_transition_immediately:
// date_from 2017-12-05, first level +1 day is 2017-12-06.
describe('level start dates', () => {
  test('the start delay is added in days, months or years', () => {
    expect(getStartDate(level({ startCount: 1, startType: 'day' }), '2017-12-05')).toBe(
      '2017-12-06',
    );
    expect(getStartDate(level({ startCount: 1, startType: 'month' }), '2024-01-31')).toBe(
      '2024-02-29',
    );
    expect(getStartDate(level({ startCount: 1, startType: 'year' }), '2024-02-29')).toBe(
      '2025-02-28',
    );
    expect(getLevelTransitionDate(level({ startCount: 10, startType: 'day' }), '2017-12-05')).toBe(
      '2017-12-15',
    );
  });
});
