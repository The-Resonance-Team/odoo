import { describe, expect, test } from 'bun:test';

import {
  computeValidAllocationScope,
  getWorkEntryTypesWithValidAllocations,
  hasUsableAllocation,
  selectValidWorkEntryType,
} from '../index';
import type { WorkEntryTypeAllocationValues } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py
//   get_work_entry_types_with_valid_allocations :222-260, _search_valid :128-163.
// Odoo case: addons/hr_holidays/tests/test_hr_work_entry_type.py:134-162
// (test_valid_allocations_are_approved) and :108-131 (test_users_tz_shift_back).

const typeOf = (
  overrides: Partial<WorkEntryTypeAllocationValues> = {},
): WorkEntryTypeAllocationValues => ({
  id: 1n,
  requiresAllocation: true,
  allowsNegative: false,
  maxAllowedNegative: 0,
  allocations: [],
  ...overrides,
});

describe('hasUsableAllocation (:252-255)', () => {
  test('an accrual plan allocation is usable even with no balance', () => {
    expect(
      hasUsableAllocation({ accrualPlanId: 2n, maxLeaves: 0, virtualRemainingLeaves: 0 }, 0),
    ).toBe(true);
  });

  test('a plain allocation needs allocated time and a balance above the cap', () => {
    expect(
      hasUsableAllocation({ accrualPlanId: null, maxLeaves: 10, virtualRemainingLeaves: 5 }, 0),
    ).toBe(true);
    // max_leaves > 0 and virtual_remaining_leaves > -allowed_excess, strictly.
    expect(
      hasUsableAllocation({ accrualPlanId: null, maxLeaves: 10, virtualRemainingLeaves: 0 }, 0),
    ).toBe(false);
    expect(
      hasUsableAllocation({ accrualPlanId: null, maxLeaves: 0, virtualRemainingLeaves: 5 }, 0),
    ).toBe(false);
  });

  test('the negative cap shifts the accepted balance', () => {
    expect(
      hasUsableAllocation({ accrualPlanId: null, maxLeaves: 10, virtualRemainingLeaves: -2 }, 3),
    ).toBe(true);
    expect(
      hasUsableAllocation({ accrualPlanId: null, maxLeaves: 10, virtualRemainingLeaves: -3 }, 3),
    ).toBe(false);
  });
});

describe('getWorkEntryTypesWithValidAllocations (:222-260)', () => {
  test('a type not requiring an allocation is always valid', () => {
    const type = typeOf({ requiresAllocation: false });
    expect(getWorkEntryTypesWithValidAllocations([type])).toEqual([type]);
  });

  test('a type requiring an allocation without any is invalid', () => {
    expect(getWorkEntryTypesWithValidAllocations([typeOf()])).toEqual([]);
  });

  test('Odoo test_valid_allocations_are_approved: a validated accrual allocation makes the type requestable', () => {
    // The allocation to approve is not passed by the caller (state = confirm).
    const type = typeOf();
    expect(getWorkEntryTypesWithValidAllocations([type])).toEqual([]);
    // After action_approve, the accrual allocation counts even with 0 days.
    const approved = typeOf({
      allocations: [{ accrualPlanId: 7n, maxLeaves: 0, virtualRemainingLeaves: 0 }],
    });
    expect(getWorkEntryTypesWithValidAllocations([approved])).toEqual([approved]);
  });

  test('an allocation covering the period with a balance above the cap makes the type valid', () => {
    const type = typeOf({
      allowsNegative: true,
      maxAllowedNegative: 2,
      allocations: [{ accrualPlanId: null, maxLeaves: 8, virtualRemainingLeaves: -1 }],
    });
    expect(getWorkEntryTypesWithValidAllocations([type])).toEqual([type]);
    const atCap = typeOf({
      allowsNegative: true,
      maxAllowedNegative: 2,
      allocations: [{ accrualPlanId: null, maxLeaves: 8, virtualRemainingLeaves: -2 }],
    });
    expect(getWorkEntryTypesWithValidAllocations([atCap])).toEqual([]);
  });

  test('the order of the types is kept', () => {
    const first = typeOf({ id: 1n, requiresAllocation: false });
    const second = typeOf({ id: 2n, requiresAllocation: false });
    const third = typeOf({ id: 3n });
    expect(getWorkEntryTypesWithValidAllocations([first, third, second]).map((t) => t.id)).toEqual([
      1n,
      2n,
    ]);
  });
});

describe('selectValidWorkEntryType (_onchange_work_entry_type_id, hr_leave.py:836-851)', () => {
  const noAllocation = typeOf({ id: 1n, requiresAllocation: false });
  const withAllocation = typeOf({
    id: 2n,
    allocations: [{ accrualPlanId: null, maxLeaves: 4, virtualRemainingLeaves: 2 }],
  });

  test('a still valid current type is kept', () => {
    expect(
      selectValidWorkEntryType({ currentId: 1n, allowedTypes: [noAllocation, withAllocation] }),
    ).toBe(1n);
  });

  test('an invalid current type is replaced, preferring one requiring an allocation', () => {
    expect(
      selectValidWorkEntryType({ currentId: 9n, allowedTypes: [noAllocation, withAllocation] }),
    ).toBe(2n);
  });

  test('without an allocation-requiring type the first valid one is taken', () => {
    expect(selectValidWorkEntryType({ currentId: 9n, allowedTypes: [noAllocation] })).toBe(1n);
  });

  test('no valid type selects nothing', () => {
    expect(selectValidWorkEntryType({ currentId: 9n, allowedTypes: [typeOf()] })).toBeNull();
    expect(selectValidWorkEntryType({ currentId: null, allowedTypes: [] })).toBeNull();
  });
});

describe('computeValidAllocationScope (_search_valid, :128-163)', () => {
  test('context datetimes are cast to dates in the user timezone', () => {
    // Odoo test_users_tz_shift_back: default_date_from '2024-08-20 21:00:00',
    // default_date_to '2024-08-21 09:00:00', tz Pacific/Saipan (UTC+10).
    expect(
      computeValidAllocationScope({
        context: {
          defaultDateFrom: new Date('2024-08-20T21:00:00Z'),
          defaultDateTo: new Date('2024-08-21T09:00:00Z'),
          tz: 'Pacific/Saipan',
          employeeId: 4n,
        },
        today: '2024-08-20',
        userEmployeeId: 9n,
      }),
    ).toEqual({ dateFrom: '2024-08-21', dateTo: '2024-08-21', employeeId: 4n });
  });

  test('without the three context keys the current year is used', () => {
    expect(
      computeValidAllocationScope({
        context: { defaultDateFrom: new Date('2024-08-20T21:00:00Z') },
        today: '2024-08-20',
        userEmployeeId: 9n,
      }),
    ).toEqual({ dateFrom: '2024-01-01', dateTo: '2024-12-31', employeeId: 9n });
  });

  test('the employee falls back from the default to the context employee to the user', () => {
    const base = { today: '2024-08-20' as const, userEmployeeId: 9n };
    expect(
      computeValidAllocationScope({
        ...base,
        context: { defaultEmployeeId: 5n, employeeId: 4n },
      }).employeeId,
    ).toBe(5n);
    expect(computeValidAllocationScope({ ...base, context: { employeeId: 4n } }).employeeId).toBe(
      4n,
    );
    expect(computeValidAllocationScope({ ...base, context: {} }).employeeId).toBe(9n);
    expect(
      computeValidAllocationScope({ ...base, userEmployeeId: null, context: {} }).employeeId,
    ).toBeNull();
  });
});
