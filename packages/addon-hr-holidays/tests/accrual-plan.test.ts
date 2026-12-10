import { describe, expect, test } from 'bun:test';
import {
  computeCarryoverDay,
  computeEmployeeCount,
  computeIsBasedOnWorkedTime,
  computeLevelCount,
  computeShowTransitionMode,
} from '@odoo/addon-hr-holidays';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave_accrual_plan.py:83-121.
describe('accrual plan computes', () => {
  test('the transition mode only shows with several levels', () => {
    expect(computeShowTransitionMode({ levelCount: 2 })).toBe(true);
    expect(computeShowTransitionMode({ levelCount: 1 })).toBe(false);
  });

  test('the level and employee counts come from the read groups, defaulting to 0', () => {
    const levels = new Map<bigint, number>([[1n, 3]]);
    expect(computeLevelCount({ levelCountByPlanId: levels, planId: 1n })).toBe(3);
    expect(computeLevelCount({ levelCountByPlanId: levels, planId: 2n })).toBe(0);

    const employees = new Map<bigint, number>([[1n, 2]]);
    expect(computeEmployeeCount({ employeeCountByPlanId: employees, planId: 1n })).toBe(2);
    expect(computeEmployeeCount({ employeeCountByPlanId: employees, planId: 2n })).toBe(0);
  });

  test('accruing at the start is never based on worked time', () => {
    expect(
      computeIsBasedOnWorkedTime({ accruedGainTime: 'start', isBasedOnWorkedTime: true }),
    ).toBe(false);
    expect(computeIsBasedOnWorkedTime({ accruedGainTime: 'end', isBasedOnWorkedTime: true })).toBe(
      true,
    );
  });

  test('the carry-over day is clamped to the month length in the leap year 2020', () => {
    expect(computeCarryoverDay({ carryoverMonth: '2', carryoverDay: '31' })).toBe('29');
    expect(computeCarryoverDay({ carryoverMonth: '4', carryoverDay: '31' })).toBe('30');
    expect(computeCarryoverDay({ carryoverMonth: '5', carryoverDay: '20' })).toBe('20');
  });
});
