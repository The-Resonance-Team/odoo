import { describe, expect, test } from 'bun:test';
import {
  checkDateFromDateTo,
  computeAccrualPlanOnchange,
  getDaysAfterExpiration,
  getInitAccrualPlanValues,
  getNextCarryoverDate,
  hasExpiringDays,
} from '@odoo/addon-hr-holidays';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py:165-167
// (_check_date_from_date_to).
describe('checkDateFromDateTo', () => {
  test('an end date before the start date is rejected', () => {
    expect(checkDateFromDateTo({ dateFrom: '2024-02-01', dateTo: '2024-01-31' })).toBe(
      'The Start Date of the Validity Period must be anterior to the End Date.',
    );
  });

  test('the same day and an open end are valid', () => {
    expect(checkDateFromDateTo({ dateFrom: '2024-01-31', dateTo: '2024-01-31' })).toBeNull();
    expect(checkDateFromDateTo({ dateFrom: '2024-01-31', dateTo: null })).toBeNull();
  });
});

// Odoo 20 source: hr_leave_allocation.py:430-453 (_get_next_carryover_date).
// Odoo cases: test_accrual_allocations.py:test_unused_accrual_lost (year start),
// test_accrual_carryover_at_allocation (allocation date) and
// test_accrual_carryover_at_other (custom date).
describe('getNextCarryoverDate', () => {
  const yearStart = {
    allocationDateFrom: '2023-04-26',
    plan: { carryoverDate: 'year_start' as const, carryoverMonth: '1', carryoverDay: '1' },
  };

  test('year start is the next January 1st', () => {
    expect(getNextCarryoverDate({ ...yearStart, referenceDate: '2023-12-01' })).toBe('2024-01-01');
  });

  test('the reference date is included unless excluded', () => {
    expect(getNextCarryoverDate({ ...yearStart, referenceDate: '2023-01-01' })).toBe('2023-01-01');
    expect(
      getNextCarryoverDate({ ...yearStart, referenceDate: '2023-01-01', dateFromIncluded: false }),
    ).toBe('2024-01-01');
  });

  test('allocation uses the allocation start in the reference year', () => {
    const values = {
      allocationDateFrom: '2023-04-26',
      plan: { carryoverDate: 'allocation' as const, carryoverMonth: '1', carryoverDay: '1' },
    };
    expect(getNextCarryoverDate({ ...values, referenceDate: '2023-04-26' })).toBe('2023-04-26');
    expect(getNextCarryoverDate({ ...values, referenceDate: '2023-12-01' })).toBe('2024-04-26');
  });

  test('a custom date clamps the day to the month length', () => {
    const values = {
      allocationDateFrom: '2023-04-26',
      plan: { carryoverDate: 'other' as const, carryoverMonth: '2', carryoverDay: '31' },
    };
    expect(getNextCarryoverDate({ ...values, referenceDate: '2023-02-10' })).toBe('2023-02-28');
    expect(getNextCarryoverDate({ ...values, referenceDate: '2023-03-01' })).toBe('2024-02-28');
  });

  test('February 29 is clamped when the year moves', () => {
    expect(
      getNextCarryoverDate({
        allocationDateFrom: '2024-02-29',
        referenceDate: '2024-02-29',
        dateFromIncluded: false,
        plan: { carryoverDate: 'allocation', carryoverMonth: '1', carryoverDay: '1' },
      }),
    ).toBe('2025-02-28');
  });
});

// Odoo 20 source: hr_leave_allocation.py:745-754 (_has_expiring_days),
// :661-670 (_get_days_after_expiration).
describe('expiring carried-over days', () => {
  test('days expire while nextcall is on or before the expiration date', () => {
    expect(
      hasExpiringDays({ nextcall: '2024-01-01', carriedOverDaysExpirationDate: '2024-01-01' }),
    ).toBe(true);
    expect(
      hasExpiringDays({ nextcall: '2023-12-31', carriedOverDaysExpirationDate: '2024-01-01' }),
    ).toBe(true);
    expect(
      hasExpiringDays({ nextcall: '2024-01-02', carriedOverDaysExpirationDate: '2024-01-01' }),
    ).toBe(false);
    expect(hasExpiringDays({ nextcall: null, carriedOverDaysExpirationDate: '2024-01-01' })).toBe(
      false,
    );
    expect(hasExpiringDays({ nextcall: '2024-01-01', carriedOverDaysExpirationDate: null })).toBe(
      false,
    );
  });

  test('the expiration removes the carried-over time not taken, never below leaves taken', () => {
    // 10 allocated, 8 carried over, 3 taken: 5 carried days remain to expire.
    expect(
      getDaysAfterExpiration({
        allocatedDuration: 10,
        previousCarryoverAllocatedDuration: 8,
        leavesTaken: 3,
      }),
    ).toBe(5);
    // All carried days were taken: nothing expires.
    expect(
      getDaysAfterExpiration({
        allocatedDuration: 10,
        previousCarryoverAllocatedDuration: 8,
        leavesTaken: 8,
      }),
    ).toBe(10);
  });
});

// Odoo 20 source: hr_leave_allocation.py:1295-1308
// (_get_init_accrual_plan_values), :1311-1316 (_onchange_accrual_plan_id).
describe('accrual plan onchange', () => {
  test('the init values reset the accrual fields', () => {
    expect(getInitAccrualPlanValues()).toEqual({
      lastAccrual: null,
      lastcall: null,
      nextcall: null,
      numberOfDays: 0,
      yearlyAccruedDays: 0,
      carriedOverDaysExpirationDate: null,
      previousCarryoverNumberOfDays: 0,
    });
  });

  test('selecting a plan resets the duration, clearing it restores the default', () => {
    expect(
      computeAccrualPlanOnchange({ hasAccrualPlan: true, numberOfDaysDisplay: 5, numberOfDays: 5 }),
    ).toBe(0);
    expect(
      computeAccrualPlanOnchange({
        hasAccrualPlan: false,
        numberOfDaysDisplay: 0,
        numberOfDays: 0,
      }),
    ).toBe(1);
    expect(
      computeAccrualPlanOnchange({
        hasAccrualPlan: false,
        numberOfDaysDisplay: 5,
        numberOfDays: 3,
      }),
    ).toBe(3);
  });
});
