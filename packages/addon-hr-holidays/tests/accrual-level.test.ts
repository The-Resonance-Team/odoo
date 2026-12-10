import { describe, expect, test } from 'bun:test';
import {
  checkLevelDates,
  checkMaximumLeaves,
  computeAccrualValidity,
  computeActionWithUnusedAccruals,
  computeAddedValueType,
  computeCanModifyValueType,
  computeCarryoverOptions,
  computeFirstMonthDay,
  computeMaximumLeave,
  computeMilestoneDate,
  computeSecondMonthDay,
  computeSequence,
  computeYearlyDay,
  computeYearlyGain,
  getHourlyFrequencies,
  inverseAddedValueType,
  inverseMilestoneDate,
  setDay,
} from '@odoo/addon-hr-holidays';

import { level } from './fixtures';

// Odoo 20 source: hr_leave_accrual_plan_level.py:193-201 (_compute_sequence).
describe('computeSequence', () => {
  test('a start delay in days, months and years', () => {
    expect(computeSequence({ startCount: 3, startType: 'day' })).toBe(3);
    expect(computeSequence({ startCount: 2, startType: 'month' })).toBe(60);
    expect(computeSequence({ startCount: 1, startType: 'year' })).toBe(365);
  });
});

// Odoo 20 source: hr_leave_accrual_plan_level.py:274-297 (_compute_yearly_gain).
describe('computeYearlyGain', () => {
  const base = { addedValue: 1, isBasedOnWorkedTime: false, hoursPerWeek: 40, daysPerWeek: 5 };

  test('daily gains use 365 days or the worked week', () => {
    expect(computeYearlyGain({ ...base, frequency: 'daily' })).toBe(365);
    expect(computeYearlyGain({ ...base, frequency: 'daily', isBasedOnWorkedTime: true })).toBe(260);
  });

  test('the other frequencies multiply per period', () => {
    expect(computeYearlyGain({ ...base, frequency: 'hourly' })).toBe(2080);
    expect(computeYearlyGain({ ...base, frequency: 'weekly' })).toBe(52);
    expect(computeYearlyGain({ ...base, frequency: 'monthly' })).toBe(12);
    expect(computeYearlyGain({ ...base, frequency: 'bimonthly' })).toBe(24);
    expect(computeYearlyGain({ ...base, frequency: 'biyearly' })).toBe(2);
    expect(computeYearlyGain({ ...base, frequency: 'yearly' })).toBe(1);
  });
});

// Odoo 20 source: hr_leave_accrual_plan_level.py:221-236 (_set_day and the
// month/day computes).
describe('day clamping', () => {
  test('2020 is a leap year, so February clamps to 29', () => {
    expect(setDay({ day: '31', month: '2' })).toBe('29');
    expect(setDay({ day: '31', month: '4' })).toBe('30');
    expect(setDay({ day: '15', month: '3' })).toBe('15');
  });

  test('the month-day computes clamp each pair', () => {
    expect(computeFirstMonthDay(level({ firstMonth: '2', firstMonthDay: '31' }))).toBe('29');
    expect(computeSecondMonthDay(level({ secondMonth: '9', secondMonthDay: '31' }))).toBe('30');
    expect(computeYearlyDay(level({ yearlyMonth: '2', yearlyDay: '30' }))).toBe('29');
  });
});

// Odoo 20 source: hr_leave_accrual_plan_level.py:204-219
// (_compute_can_modify_value_type, _inverse_added_value_type,
// _compute_added_value_type).
describe('added value type', () => {
  const planLevels = [{ id: 1n, addedValueType: 'hour' as const }, { id: 2n }];

  test('only the first level can modify the type', () => {
    expect(computeCanModifyValueType({ levelId: 1n, planLevelIds: planLevels })).toBe(true);
    expect(computeCanModifyValueType({ levelId: 2n, planLevelIds: planLevels })).toBe(false);
    expect(computeCanModifyValueType({ levelId: 2n, planLevelIds: [] })).toBe(false);
  });

  test('the first level writes its type back to the plan', () => {
    expect(
      inverseAddedValueType({ levelId: 1n, planLevelIds: planLevels, addedValueType: 'day' }),
    ).toBe('day');
    expect(
      inverseAddedValueType({ levelId: 2n, planLevelIds: planLevels, addedValueType: 'day' }),
    ).toBeNull();
  });

  test('later levels follow the first, the first defaults to day', () => {
    expect(
      computeAddedValueType({ levelId: 2n, planLevelIds: planLevels, addedValueType: 'day' }),
    ).toBe('hour');
    expect(computeAddedValueType({ levelId: 1n, planLevelIds: planLevels })).toBe('day');
    expect(computeAddedValueType({ levelId: 1n, planLevelIds: [], addedValueType: 'hour' })).toBe(
      'hour',
    );
  });
});

// Odoo 20 source: hr_leave_accrual_plan_level.py:239-271 (maximum, unused
// accruals, carry-over options, validity, milestone) and :176-190 (checks).
describe('level computes and checks', () => {
  test('without a cap the maximum is reset to 0', () => {
    // test_accrual_allocations.py:test_consistency_between_cap_accrued_time_and_maximum_leave.
    expect(computeMaximumLeave({ capAccruedTime: false, maximumLeave: 10 })).toBe(0);
    expect(computeMaximumLeave({ capAccruedTime: true, maximumLeave: 10 })).toBe(10);
  });

  test('unused accruals are lost without carry-over', () => {
    expect(
      computeActionWithUnusedAccruals({ canBeCarryover: false, actionWithUnusedAccruals: 'all' }),
    ).toBe('lost');
    expect(
      computeActionWithUnusedAccruals({ canBeCarryover: true, actionWithUnusedAccruals: 'all' }),
    ).toBe('all');
  });

  test('lost time cannot be limited and has no validity', () => {
    expect(
      computeCarryoverOptions({ actionWithUnusedAccruals: 'lost', carryoverOptions: 'limited' }),
    ).toBe('unlimited');
    expect(
      computeCarryoverOptions({ actionWithUnusedAccruals: 'all', carryoverOptions: 'limited' }),
    ).toBe('limited');
    expect(
      computeAccrualValidity({ actionWithUnusedAccruals: 'lost', accrualValidity: true }),
    ).toBe(false);
    expect(computeAccrualValidity({ actionWithUnusedAccruals: 'all', accrualValidity: true })).toBe(
      true,
    );
  });

  test('a zero start count starts at creation', () => {
    expect(computeMilestoneDate({ startCount: 0, milestoneDate: 'after' })).toBe('creation');
    expect(computeMilestoneDate({ startCount: 3, milestoneDate: 'after' })).toBe('after');
    expect(inverseMilestoneDate({ milestoneDate: 'creation', startCount: 3 })).toBe(0);
    expect(inverseMilestoneDate({ milestoneDate: 'after', startCount: 3 })).toBe(3);
  });

  test('weekly needs a weekday and bimonthly ordered days', () => {
    // test_accrual_allocations.py:test_accrual_allocation_constraint_1: days 20 and 3.
    expect(checkLevelDates(level({ frequency: 'weekly', weekDay: '' }))).toBe(
      'Weekday must be selected to use the frequency weekly',
    );
    expect(checkLevelDates(level({ frequency: 'bimonthly', firstDay: '20', secondDay: '3' }))).toBe(
      'The first day must be lower than the second day.',
    );
    expect(checkLevelDates(level({ frequency: 'bimonthly' }))).toBeNull();
  });

  test('a balance cap needs a positive maximum', () => {
    expect(checkMaximumLeaves({ capAccruedTime: true, maximumLeave: 0 })).toBe(
      'You cannot have a balance cap on accrued time set to 0.',
    );
    expect(checkMaximumLeaves({ capAccruedTime: false, maximumLeave: 0 })).toBeNull();
  });

  test('hourly is the only hourly frequency', () => {
    expect(getHourlyFrequencies()).toEqual(['hourly']);
  });
});
