import { describe, expect, test } from 'bun:test';
import {
  convertHoursToDays,
  defaultUser,
  getTimesheetTimeDay,
  hourlyCost,
  isTimesheetEncodeUomDay,
  isUpdatableTimesheet,
  splitAmountFname,
} from '@odoo/addon-hr-timesheet';
import type { UnitOfMeasure } from '@odoo/addon-uom';

// Odoo 20 source: odoo-old/addons/hr_timesheet/models/account_analytic_line.py
// (pinned 67611077d3ee). Cases cite the Odoo test when one exists.
// uom.product_uom_hour is the reference unit (factor 1) and
// uom.product_uom_day is 8 hours (relative factor 8).

const hour: UnitOfMeasure = { id: 1n, factor: 1 };
const day: UnitOfMeasure = { id: 2n, factor: 8 };
const digits = 2;

describe('convert hours to days', () => {
  // _convert_hours_to_days (:498-501): round(uom_hour._compute_quantity(
  // time, uom_day), 2). Odoo case: test_uom_change_timesheet
  // (tests/test_timesheet.py:879-896) expects 8 hours to be 1 day.
  test('8 hours is one day', () => {
    expect(convertHoursToDays({ unitAmount: 8, hourUnit: hour, dayUnit: day, digits })).toBe(1);
  });

  // Odoo case: test_calendar_display_name (tests/test_timesheet.py:879-896)
  // expects 8 hours as "1d" and 12 hours as "1.5d".
  test('12 hours is one and a half days', () => {
    expect(convertHoursToDays({ unitAmount: 12, hourUnit: hour, dayUnit: day, digits })).toBe(1.5);
  });

  // _compute_quantity rounds UP at the Product Unit precision (2 digits):
  // 1 hour is 0.125 day, rounded up to 0.13, then Python round(..., 2).
  // No Odoo test covers this case; it derives from the source.
  test('the product unit precision rounds up before the Python round', () => {
    expect(convertHoursToDays({ unitAmount: 1, hourUnit: hour, dayUnit: day, digits })).toBe(0.13);
    expect(convertHoursToDays({ unitAmount: 1.5, hourUnit: hour, dayUnit: day, digits })).toBe(
      0.19,
    );
    expect(convertHoursToDays({ unitAmount: 4, hourUnit: hour, dayUnit: day, digits })).toBe(0.5);
  });

  // _compute_quantity returns the quantity unchanged when it is zero.
  test('zero hours stays zero', () => {
    expect(convertHoursToDays({ unitAmount: 0, hourUnit: hour, dayUnit: day, digits })).toBe(0);
  });

  // _get_timesheet_time_day (:503-504) is the same conversion on unit_amount.
  test('the timesheet time in days delegates to the conversion', () => {
    expect(getTimesheetTimeDay({ unitAmount: 12, hourUnit: hour, dayUnit: day, digits })).toBe(1.5);
    expect(getTimesheetTimeDay({ unitAmount: 8, hourUnit: hour, dayUnit: day, digits })).toBe(1);
  });
});

describe('hourly cost', () => {
  // _hourly_cost (:506-508): employee_id.hourly_cost or 0.0. No Odoo test
  // covers it; cases derive from the source.
  test('an unset or zero cost is zero', () => {
    expect(hourlyCost(null)).toBe(0);
    expect(hourlyCost(0)).toBe(0);
  });

  test('a set cost is kept', () => {
    expect(hourlyCost(12.5)).toBe(12.5);
  });
});

describe('default user', () => {
  // _default_user (:516-517): context.get('user_id', env.user.id).
  test('the context user wins', () => {
    expect(defaultUser(7n, 3n)).toBe(7n);
  });

  test('without a context user the environment user is used', () => {
    expect(defaultUser(null, 3n)).toBe(3n);
  });
});

describe('split amount field', () => {
  // _split_amount_fname (:485-488): 'unit_amount' on a timesheet line, else
  // the analytic base 'amount' (addons/analytic/models/analytic_line.py:279-280).
  test('a line with a project splits its quantity', () => {
    expect(splitAmountFname(true)).toBe('unit_amount');
  });

  test('a line without a project keeps the analytic amount', () => {
    expect(splitAmountFname(false)).toBe('amount');
  });
});

describe('timesheet encoding unit', () => {
  // _is_timesheet_encode_uom_day (:490-492): the company UoM equals
  // uom.product_uom_day.
  test('the day unit matches itself', () => {
    expect(isTimesheetEncodeUomDay(day, day)).toBe(true);
  });

  test('another unit or no unit does not match', () => {
    expect(isTimesheetEncodeUomDay(hour, day)).toBe(false);
    expect(isTimesheetEncodeUomDay(null, day)).toBe(false);
  });
});

describe('updatable timesheet', () => {
  // _is_updatable_timesheet (:494-495): the base line is updatable.
  test('the base implementation is updatable', () => {
    expect(isUpdatableTimesheet()).toBe(true);
  });
});
