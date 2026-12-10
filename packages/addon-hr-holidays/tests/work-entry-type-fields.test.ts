import { describe, expect, test } from 'bun:test';

import { checkNegativeCap, NEGATIVE_CAP_ERROR, WORK_ENTRY_TYPE_DEFAULTS } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_work_entry_type.py
// fields :38-126 and the _check_negative constraint :122-125.

describe('WORK_ENTRY_TYPE_DEFAULTS (field declarations, :38-126)', () => {
  test('matches the Odoo field defaults and selections', () => {
    expect(WORK_ENTRY_TYPE_DEFAULTS).toEqual({
      createCalendarMeeting: true,
      hideOnDashboard: false,
      leaveValidationType: 'hr',
      requiresAllocation: true,
      employeeRequests: false,
      allocationValidationType: 'hr',
      requestUnit: 'day',
      unitOfMeasure: 'hour',
      unpaid: false,
      includePublicHolidaysInDuration: false,
      supportDocument: false,
      allowRequestOnTop: false,
      countDaysAs: 'working',
      allowsNegative: false,
      timeOffSelectable: true,
    });
  });
});

describe('checkNegativeCap (_check_negative, :122-125)', () => {
  test('allowing negative time with a zero cap is rejected', () => {
    // CHECK(NOT allows_negative OR max_allowed_negative > 0)
    expect(checkNegativeCap(true, 0)).toBe(NEGATIVE_CAP_ERROR);
    expect(checkNegativeCap(true, -1)).toBe(NEGATIVE_CAP_ERROR);
  });

  test('a positive cap passes', () => {
    expect(checkNegativeCap(true, 1)).toBeNull();
    expect(checkNegativeCap(true, 5)).toBeNull();
  });

  test('a NULL cap passes the SQL check', () => {
    // NULL > 0 is NULL, which PostgreSQL accepts.
    expect(checkNegativeCap(true, null)).toBeNull();
  });

  test('when negative time is not allowed the cap is irrelevant', () => {
    expect(checkNegativeCap(false, 0)).toBeNull();
    expect(checkNegativeCap(false, null)).toBeNull();
  });
});
