import { describe, expect, test } from 'bun:test';

import { computeFullTimeRequiredHours, computeIsFulltime, computeWorkTimeRate } from '../index';

// Odoo 20 source: odoo-old/addons/resource/models/resource_calendar.py
// (pinned 67611077d3ee): _compute_is_fulltime :269-272 and
// _compute_work_time_rate :274-280. The hour computes these rates read are
// tested in calendar-hours.test.ts (the base slice). Odoo case:
// odoo-old/addons/resource/tests/test_resource_calendar.py
// test_reference_calendar_of_other_company (:302-333).

describe('computeIsFulltime / computeWorkTimeRate (:269-280)', () => {
  test('half time against a 40 hour company calendar', () => {
    // test_reference_calendar_of_other_company (:302-333):
    // full_time_required_hours 40, work_time_rate 0.5, is_fulltime False.
    const fullTime = computeFullTimeRequiredHours({
      referenceCalendarHoursPerWeek: null,
      companyCalendarHoursPerWeek: 40,
      hoursPerWeek: 20,
    });
    expect(computeIsFulltime(fullTime, 20)).toBe(false);
    expect(computeWorkTimeRate(20, fullTime)).toBe(0.5);
  });

  test('the rate follows a 32 hour company calendar', () => {
    // Same test after a Friday attendance is removed: rate 0.625.
    expect(computeWorkTimeRate(20, 32)).toBe(0.625);
  });

  test('full time compares at 3 digits', () => {
    // float_compare(..., 3) (odoo/tools/float_utils.py:216-261): 38.0004
    // rounds to 38.0, 38.0006 does not.
    expect(computeIsFulltime(38, 38.0004)).toBe(true);
    expect(computeIsFulltime(38, 38.0006)).toBe(false);
  });

  test('a zero or missing full time target is a rate of 1', () => {
    // :279-280: the else branch assigns 1.0.
    expect(computeWorkTimeRate(20, 0)).toBe(1);
    expect(computeWorkTimeRate(20, null)).toBe(1);
  });
});
