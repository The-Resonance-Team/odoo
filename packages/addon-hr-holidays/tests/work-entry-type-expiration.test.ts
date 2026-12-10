import { describe, expect, test } from 'bun:test';

import {
  getClosestExpiringLeavesDateAndCount,
  hasAccrualAllocation,
  hasFutureAllocation,
} from '../index';
import type { AllocationPeriod, ExpiringAllocationValues } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py
//   has_accrual_allocation :476-492, has_future_allocation :494-506,
//   _get_closest_expiring_leaves_date_and_count :700-759.

const TODAY = '2024-06-03';

const allocationOf = (overrides: Partial<AllocationPeriod> = {}): AllocationPeriod => ({
  state: 'validate',
  accrualPlanId: 1n,
  dateFrom: '2024-01-01',
  dateTo: null,
  ...overrides,
});

describe('hasAccrualAllocation (:476-492)', () => {
  test('a validated open-ended accrual allocation is running', () => {
    expect(hasAccrualAllocation([allocationOf()], TODAY)).toBe(true);
  });

  test('an allocation ending in the future is running, one ending today is not', () => {
    expect(hasAccrualAllocation([allocationOf({ dateTo: '2024-06-04' })], TODAY)).toBe(true);
    // ('date_to', '>', date.today())
    expect(hasAccrualAllocation([allocationOf({ dateTo: TODAY })], TODAY)).toBe(false);
  });

  test('unvalidated or non-accrual allocations do not count', () => {
    expect(hasAccrualAllocation([allocationOf({ state: 'confirm' })], TODAY)).toBe(false);
    expect(hasAccrualAllocation([allocationOf({ accrualPlanId: null })], TODAY)).toBe(false);
    expect(hasAccrualAllocation([], TODAY)).toBe(false);
  });
});

describe('hasFutureAllocation (:494-506)', () => {
  test('a validated allocation starting after today counts', () => {
    expect(hasFutureAllocation([allocationOf({ dateFrom: '2024-06-04' })], TODAY)).toBe(true);
  });

  test('one starting today or earlier does not', () => {
    // ('date_from', '>', date.today())
    expect(hasFutureAllocation([allocationOf({ dateFrom: TODAY })], TODAY)).toBe(false);
    expect(hasFutureAllocation([allocationOf({ dateFrom: '2024-01-01' })], TODAY)).toBe(false);
  });

  test('an unvalidated one does not count', () => {
    expect(
      hasFutureAllocation([allocationOf({ state: 'confirm', dateFrom: '2024-06-04' })], TODAY),
    ).toBe(false);
    expect(hasFutureAllocation([], TODAY)).toBe(false);
  });
});

const expiringOf = (
  overrides: Partial<ExpiringAllocationValues> = {},
): ExpiringAllocationValues => ({
  expirationDate: null,
  carryoverDate: null,
  carriedOverDaysExpirationDate: null,
  carriedOverDaysExpiring: 0,
  virtualRemainingLeaves: 0,
  maxCarriedOverDuration: 0,
  ...overrides,
});

describe('getClosestExpiringLeavesDateAndCount (:700-759)', () => {
  test('the earliest expiration wins with its remaining time', () => {
    expect(
      getClosestExpiringLeavesDateAndCount([
        expiringOf({ expirationDate: '2024-08-01', virtualRemainingLeaves: 5 }),
        expiringOf({ expirationDate: '2024-07-01', virtualRemainingLeaves: 2 }),
      ]),
    ).toEqual({ date: '2024-07-01', count: 2 });
  });

  test('everything expiring on the same date is summed', () => {
    // An expiration date and a carry-over date can be the same day.
    expect(
      getClosestExpiringLeavesDateAndCount([
        expiringOf({ expirationDate: '2024-07-01', virtualRemainingLeaves: 2 }),
        expiringOf({
          carryoverDate: '2024-07-01',
          virtualRemainingLeaves: 5,
          maxCarriedOverDuration: 3,
        }),
        expiringOf({
          carriedOverDaysExpirationDate: '2024-07-01',
          carriedOverDaysExpiring: 1.5,
        }),
      ]),
    ).toEqual({ date: '2024-07-01', count: 5.5 });
  });

  test('a carry-over keeps at most its maximum, never a negative count', () => {
    expect(
      getClosestExpiringLeavesDateAndCount([
        expiringOf({
          carryoverDate: '2024-07-01',
          virtualRemainingLeaves: 5,
          maxCarriedOverDuration: 3,
        }),
      ]),
    ).toEqual({ date: '2024-07-01', count: 2 });
    expect(
      getClosestExpiringLeavesDateAndCount([
        expiringOf({
          carryoverDate: '2024-07-01',
          virtualRemainingLeaves: 2,
          maxCarriedOverDuration: 5,
        }),
      ]),
    ).toEqual({ date: null, count: 0 });
  });

  test('carried over days expire with their own count', () => {
    expect(
      getClosestExpiringLeavesDateAndCount([
        expiringOf({ carriedOverDaysExpirationDate: '2024-07-01', carriedOverDaysExpiring: 1.5 }),
      ]),
    ).toEqual({ date: '2024-07-01', count: 1.5 });
  });

  test('a date with nothing expiring is skipped', () => {
    expect(
      getClosestExpiringLeavesDateAndCount([
        expiringOf({ expirationDate: '2024-07-01', virtualRemainingLeaves: 0 }),
        expiringOf({ expirationDate: '2024-08-01', virtualRemainingLeaves: 3 }),
      ]),
    ).toEqual({ date: '2024-08-01', count: 3 });
  });

  test('nothing expiring returns no date and zero', () => {
    expect(getClosestExpiringLeavesDateAndCount([])).toEqual({ date: null, count: 0 });
    expect(getClosestExpiringLeavesDateAndCount([expiringOf()])).toEqual({ date: null, count: 0 });
  });
});
