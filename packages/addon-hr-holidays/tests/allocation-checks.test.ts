import { describe, expect, test } from 'bun:test';
import {
  checkAccrualPlanId,
  checkAccrualPlanWorkEntryType,
  checkNegativeAllocation,
} from '@odoo/addon-hr-holidays';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py:170-177
// (_check_accrual_plan_id, _check_accrual_plan_work_entry_type).
describe('accrual plan checks', () => {
  test('a plan without a time type is rejected', () => {
    expect(checkAccrualPlanId({ hasAccrualPlan: true, accrualPlanWorkEntryTypeId: null })).toBe(
      'The selected accrual plan has no time type set. Please set a time type on the accrual plan.',
    );
    expect(checkAccrualPlanId({ hasAccrualPlan: true, accrualPlanWorkEntryTypeId: 3n })).toBeNull();
    expect(checkAccrualPlanId({ hasAccrualPlan: false })).toBeNull();
  });

  test('the allocation and the plan must share the time type', () => {
    expect(
      checkAccrualPlanWorkEntryType({
        hasAccrualPlan: true,
        accrualPlanWorkEntryTypeId: 3n,
        workEntryTypeId: 4n,
      }),
    ).toBe('Selected Time Type must be the same one set on accrual plan');
    expect(
      checkAccrualPlanWorkEntryType({
        hasAccrualPlan: true,
        accrualPlanWorkEntryTypeId: 3n,
        workEntryTypeId: 3n,
      }),
    ).toBeNull();
    expect(checkAccrualPlanWorkEntryType({ hasAccrualPlan: false })).toBeNull();
  });
});

// Odoo 20 source: hr_leave_allocation.py:367-404 (_check_negative_allocation).
// Odoo case: test_allocations.py:test_negative_allocation_open_end_overlap_limit:
// a -3 allocation exists, a second -3 is more than the cap of 5 in total.
describe('checkNegativeAllocation', () => {
  const base = {
    numberOfDays: -3,
    numberOfHours: -24,
    typeRequestUnit: 'day' as const,
    allowsNegative: true,
    maxAllowedNegative: 5,
    aggregateNegativeTotal: -3,
  };

  test('positive allocations are always allowed', () => {
    expect(checkNegativeAllocation({ ...base, numberOfDays: 3 })).toBeNull();
  });

  test('negative allocations need a type allowing them', () => {
    expect(checkNegativeAllocation({ ...base, allowsNegative: false })).toBe(
      'Negative allocations are not allowed for this time type.',
    );
  });

  test('the overlapping total must stay within the negative cap', () => {
    expect(checkNegativeAllocation(base)).toBe(
      'The total negative allocation within this validity period cannot exceed 5 days.',
    );
    expect(checkNegativeAllocation({ ...base, aggregateNegativeTotal: -2 })).toBeNull();
    // Exactly at the cap is allowed: the check is a strict greater than.
    expect(
      checkNegativeAllocation({ ...base, aggregateNegativeTotal: -2, maxAllowedNegative: 5 }),
    ).toBeNull();
  });

  test('an hour allocation compares hours', () => {
    expect(
      checkNegativeAllocation({
        ...base,
        typeRequestUnit: 'hour',
        numberOfHours: -4,
        aggregateNegativeTotal: -4,
        maxAllowedNegative: 5,
      }),
    ).toBe('The total negative allocation within this validity period cannot exceed 5 hours.');
  });
});
