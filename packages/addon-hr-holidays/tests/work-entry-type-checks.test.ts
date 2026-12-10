import { describe, expect, test } from 'bun:test';

import {
  ACCRUAL_RATE_ERROR,
  ALLOCATION_REQUIREMENT_ERROR,
  ALLOW_REQUEST_ON_TOP_ERROR,
  COUNT_DAYS_AS_ERROR,
  OVERLAPPING_PUBLIC_HOLIDAYS_ERROR,
  checkAllocationRequirementEditValidity,
  checkAllowRequestOnTop,
  checkEligibleForAccrualRate,
  checkLeavesForCountDaysAs,
  checkOverlappingPublicHolidays,
  dropUnchangedRequiresAllocation,
  isPrivateLeave,
  isPublicLeave,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py
//   _check_allow_request_on_top :165-170, _check_elligible_for_accrual_rate :172-177,
//   _check_overlapping_public_holidays :179-209, _check_leaves_for_count_days_as :211-220,
//   _load_records_write :271-274, check_allocation_requirement_edit_validity :276-280.
// Public/private leaves: odoo-old/addons/resource/models/resource_calendar.py:587-590.

describe('checkAllowRequestOnTop (_check_allow_request_on_top, :165-170)', () => {
  test('an absence cannot allow requests on top', () => {
    expect(checkAllowRequestOnTop({ countAs: 'absence', allowRequestOnTop: true })).toBe(
      ALLOW_REQUEST_ON_TOP_ERROR,
    );
  });

  test('working time may allow requests on top', () => {
    expect(checkAllowRequestOnTop({ countAs: 'working_time', allowRequestOnTop: true })).toBeNull();
  });

  test('not allowing requests on top always passes', () => {
    expect(checkAllowRequestOnTop({ countAs: 'absence', allowRequestOnTop: false })).toBeNull();
  });
});

describe('checkEligibleForAccrualRate (_check_elligible_for_accrual_rate, :172-177)', () => {
  test('worked time must stay eligible', () => {
    expect(
      checkEligibleForAccrualRate({ countAs: 'working_time', eligibleForAccrualRate: false }),
    ).toBe(ACCRUAL_RATE_ERROR);
  });

  test('an absence may be ineligible', () => {
    expect(
      checkEligibleForAccrualRate({ countAs: 'absence', eligibleForAccrualRate: false }),
    ).toBeNull();
  });

  test('eligible worked time passes', () => {
    expect(
      checkEligibleForAccrualRate({ countAs: 'working_time', eligibleForAccrualRate: true }),
    ).toBeNull();
  });
});

describe('checkOverlappingPublicHolidays (_check_overlapping_public_holidays, :179-209)', () => {
  const holiday = { dateFrom: '2024-05-01', dateTo: '2024-05-01' };

  test('a leave overlapping a public holiday is rejected', () => {
    expect(
      checkOverlappingPublicHolidays([{ dateFrom: '2024-04-29', dateTo: '2024-05-02' }], [holiday]),
    ).toBe(OVERLAPPING_PUBLIC_HOLIDAYS_ERROR);
  });

  test('touching boundaries overlap, as Odoo compares with <= and >=', () => {
    // :207 leave_from_date <= ph_to_date and leave_to_date >= ph_from_date
    expect(
      checkOverlappingPublicHolidays([{ dateFrom: '2024-04-28', dateTo: '2024-05-01' }], [holiday]),
    ).toBe(OVERLAPPING_PUBLIC_HOLIDAYS_ERROR);
    expect(
      checkOverlappingPublicHolidays([{ dateFrom: '2024-05-01', dateTo: '2024-05-03' }], [holiday]),
    ).toBe(OVERLAPPING_PUBLIC_HOLIDAYS_ERROR);
  });

  test('a leave before or after the holiday does not overlap', () => {
    expect(
      checkOverlappingPublicHolidays([{ dateFrom: '2024-04-01', dateTo: '2024-04-30' }], [holiday]),
    ).toBeNull();
    expect(
      checkOverlappingPublicHolidays([{ dateFrom: '2024-05-02', dateTo: '2024-05-03' }], [holiday]),
    ).toBeNull();
  });

  test('no leave or no holiday never overlaps', () => {
    expect(checkOverlappingPublicHolidays([], [holiday])).toBeNull();
    expect(
      checkOverlappingPublicHolidays([{ dateFrom: '2024-05-01', dateTo: '2024-05-01' }], []),
    ).toBeNull();
  });

  test('any leave among many can overlap', () => {
    expect(
      checkOverlappingPublicHolidays(
        [
          { dateFrom: '2024-01-01', dateTo: '2024-01-02' },
          { dateFrom: '2024-05-01', dateTo: '2024-05-01' },
        ],
        [{ dateFrom: '2024-12-25', dateTo: '2024-12-25' }, holiday],
      ),
    ).toBe(OVERLAPPING_PUBLIC_HOLIDAYS_ERROR);
  });
});

describe('checkLeavesForCountDaysAs (_check_leaves_for_count_days_as, :211-220)', () => {
  test('a request of the type blocks the change', () => {
    // search_count(..., limit=1) is 1 when one request exists.
    expect(checkLeavesForCountDaysAs(1)).toBe(COUNT_DAYS_AS_ERROR);
  });

  test('no request lets the change through', () => {
    expect(checkLeavesForCountDaysAs(0)).toBeNull();
  });
});

describe('checkAllocationRequirementEditValidity (:276-280)', () => {
  test('a request of the type blocks the change outside install mode', () => {
    expect(checkAllocationRequirementEditValidity({ installMode: false, leaveCount: 1 })).toBe(
      ALLOCATION_REQUIREMENT_ERROR,
    );
  });

  test('install mode bypasses the check', () => {
    expect(checkAllocationRequirementEditValidity({ installMode: true, leaveCount: 1 })).toBeNull();
  });

  test('no request lets the change through', () => {
    expect(
      checkAllocationRequirementEditValidity({ installMode: false, leaveCount: 0 }),
    ).toBeNull();
  });
});

describe('dropUnchangedRequiresAllocation (_load_records_write, :271-274)', () => {
  test('an unchanged value is dropped from the values', () => {
    expect(
      dropUnchangedRequiresAllocation({ requiresAllocation: true, name: 'Paid leave' }, true),
    ).toEqual({ name: 'Paid leave' });
  });

  test('a changed value is kept', () => {
    expect(
      dropUnchangedRequiresAllocation({ requiresAllocation: false, name: 'Paid leave' }, true),
    ).toEqual({ requiresAllocation: false, name: 'Paid leave' });
  });

  test('values without the field are unchanged', () => {
    expect(dropUnchangedRequiresAllocation({ name: 'Paid leave' }, true)).toEqual({
      name: 'Paid leave',
    });
  });
});

describe('public and private leaves (resource_calendar.py:587-590)', () => {
  test('a leave without a resource is public', () => {
    expect(isPublicLeave({ resourceId: null })).toBe(true);
    expect(isPrivateLeave({ resourceId: null })).toBe(false);
  });

  test('a leave with a resource is private', () => {
    expect(isPublicLeave({ resourceId: 4n })).toBe(false);
    expect(isPrivateLeave({ resourceId: 4n })).toBe(true);
  });
});
