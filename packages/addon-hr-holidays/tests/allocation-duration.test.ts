import { describe, expect, test } from 'bun:test';
import {
  computeDescription,
  computeDescriptionValidity,
  computeDurationDisplay,
  computeNumberOfHours,
  convertDuration,
  convertFromTypeRequestUnit,
  convertToTypeRequestUnit,
  getRequestUnit,
  getTitle,
  inverseNumberOfDaysDisplay,
  inverseNumberOfHours,
} from '@odoo/addon-hr-holidays';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py:284-288
// (_compute_number_of_hours), :361-364 (_inverse_number_of_hours).
describe('allocation duration', () => {
  test('number_of_hours is number_of_days times the employee hours per day', () => {
    // test_allocations.py:test_allocation_hours_recompute_on_schedule_change:
    // 7 days on an 8 hours/day schedule is 56 hours.
    expect(computeNumberOfHours({ numberOfDays: 7, hoursPerDay: 8 })).toBe(56);
    // Then 8 more days on a 7 hours/day schedule: 8 * 7 hours.
    expect(computeNumberOfHours({ numberOfDays: 8, hoursPerDay: 7 })).toBe(56);
  });

  test('without an employee the compute leaves the default 0', () => {
    expect(computeNumberOfHours({ numberOfDays: 7, hoursPerDay: null })).toBe(0);
  });

  test('the hours inverse divides by hours per day, or yields 0 on a zero-hour schedule', () => {
    // test_allocations.py:test_allocation_hours_0_hour_calendar: 16 hours on a
    // 0 hour/day calendar is 0 days, then 2 days on an 8 hour/day calendar.
    expect(inverseNumberOfHours({ numberOfHours: 16, hoursPerDay: 0 })).toBe(0);
    expect(inverseNumberOfHours({ numberOfHours: 16, hoursPerDay: 8 })).toBe(2);
    expect(inverseNumberOfHours({ numberOfHours: 16, hoursPerDay: null })).toBe(0);
  });

  test('number_of_days_display mirrors number_of_days', () => {
    // test_allocations.py:test_allowed_change_allocation writes 14 to both.
    expect(inverseNumberOfDaysDisplay({ numberOfDaysDisplay: 14 })).toBe(14);
  });
});

// Odoo 20 source: hr_leave_allocation.py:479-497 (_convert_duration).
describe('convertDuration', () => {
  test('days and half days convert to hours with hours per day', () => {
    expect(convertDuration({ duration: 2, srcUnit: 'day', dstUnit: 'hour', hoursPerDay: 8 })).toBe(
      16,
    );
    expect(
      convertDuration({ duration: 3, srcUnit: 'half_day', dstUnit: 'hour', hoursPerDay: 8 }),
    ).toBe(24);
  });

  test('hours convert to days and half days', () => {
    expect(convertDuration({ duration: 16, srcUnit: 'hour', dstUnit: 'day', hoursPerDay: 8 })).toBe(
      2,
    );
    expect(
      convertDuration({ duration: 16, srcUnit: 'hour', dstUnit: 'half_day', hoursPerDay: 8 }),
    ).toBe(2);
  });

  test('a zero-hour schedule converts hours to days as 0', () => {
    expect(convertDuration({ duration: 16, srcUnit: 'hour', dstUnit: 'day', hoursPerDay: 0 })).toBe(
      0,
    );
  });

  test('the same unit is unchanged', () => {
    expect(convertDuration({ duration: 5, srcUnit: 'day', dstUnit: 'day', hoursPerDay: 8 })).toBe(
      5,
    );
    expect(convertDuration({ duration: 5, srcUnit: 'hour', dstUnit: 'hour', hoursPerDay: 8 })).toBe(
      5,
    );
  });

  test('the allocation-unit wrappers swap the source and destination', () => {
    expect(
      convertToTypeRequestUnit({
        duration: 2,
        durationUnit: 'day',
        typeRequestUnit: 'hour',
        hoursPerDay: 8,
      }),
    ).toBe(16);
    expect(
      convertFromTypeRequestUnit({
        duration: 16,
        durationUnit: 'day',
        typeRequestUnit: 'hour',
        hoursPerDay: 8,
      }),
    ).toBe(2);
  });
});

// Odoo 20 source: hr_leave_allocation.py:407-418 (_get_request_unit).
describe('getRequestUnit', () => {
  test('an accrual plan unit wins over the time type unit', () => {
    expect(
      getRequestUnit({ accrualPlanAddedValueType: 'hour', workEntryTypeUnitOfMeasure: 'day' }),
    ).toBe('hour');
  });

  test('without a plan the time type unit of measure is used', () => {
    // test_allocations.py:test_different_granularity: an hours unit of measure
    // with a day request unit still allocates in hours.
    expect(getRequestUnit({ workEntryTypeUnitOfMeasure: 'hour' })).toBe('hour');
  });

  test('the default is a day', () => {
    expect(getRequestUnit({})).toBe('day');
  });
});

// Odoo 20 source: hr_leave_allocation.py:200-214 (_get_title), :224-226
// (_compute_description), :230-254 (_compute_description_validity).
describe('allocation description', () => {
  test('the title is the time type name and the duration in days', () => {
    // test_allocations.py:test_allocation_request_day:
    // "Custom Time Off Test (10.0 day(s))".
    expect(
      getTitle({
        workEntryTypeName: 'Custom Time Off Test',
        typeRequestUnit: 'day',
        numberOfDays: 10,
      }),
    ).toBe('Custom Time Off Test (10.0 day(s))');
  });

  test('the title is rounded to two digits', () => {
    expect(
      getTitle({ workEntryTypeName: 'Time Off', typeRequestUnit: 'day', numberOfDays: 1.234 }),
    ).toBe('Time Off (1.23 day(s))');
  });

  test('an hour allocation shows the hours', () => {
    // test_allocations.py:test_allocation_hours_with_resource_calendar: 10
    // allocated hours on a 7 hours/day schedule.
    expect(
      getTitle({
        workEntryTypeName: 'Hours Allocation',
        typeRequestUnit: 'hour',
        numberOfDays: 10 / 7,
        hoursPerDay: 7,
      }),
    ).toBe('Hours Allocation (10.0 hour(s))');
  });

  test('without a time type the title is the generic request', () => {
    expect(getTitle({ typeRequestUnit: 'day', numberOfDays: 1 })).toBe('Allocation Request');
  });

  test('a custom name is kept, the computed title is assigned otherwise', () => {
    expect(
      computeDescription({ isNameCustom: true, name: 'My name', title: 'Time Off (1.0 day(s))' }),
    ).toBe('My name');
    expect(
      computeDescription({ isNameCustom: false, name: 'My name', title: 'Time Off (1.0 day(s))' }),
    ).toBe('Time Off (1.0 day(s))');
  });

  test('the validity name says No Limit without an end date', () => {
    // test_allocations.py:test_allocation_request_with_date_from asserts the
    // same structure with the locale date format.
    expect(
      computeDescriptionValidity({ name: 'Alloc', dateFrom: '2025-10-01', dateTo: null }),
    ).toBe('Alloc (from 2025-10-01 to No Limit)');
  });

  test('the validity name includes both bounds and a custom formatter', () => {
    expect(
      computeDescriptionValidity(
        { name: 'Alloc', dateFrom: '2025-10-01', dateTo: '2025-10-31' },
        { formatDate: (value) => value.split('-').reverse().join('/') },
      ),
    ).toBe('Alloc (from 01/10/2025 to 31/10/2025)');
  });
});

// Odoo 20 source: hr_leave_allocation.py:291-297 (_compute_duration_display).
describe('computeDurationDisplay', () => {
  test('hours are rounded and printed with %g', () => {
    expect(
      computeDurationDisplay({
        numberOfHours: 10,
        numberOfDaysDisplay: 1.25,
        typeRequestUnit: 'hour',
      }),
    ).toBe('10 hours');
    expect(
      computeDurationDisplay({
        numberOfHours: 10.005,
        numberOfDaysDisplay: 1.25,
        typeRequestUnit: 'hour',
      }),
    ).toBe('10.01 hours');
  });

  test('days use the days display', () => {
    expect(
      computeDurationDisplay({
        numberOfHours: 20,
        numberOfDaysDisplay: 2.5,
        typeRequestUnit: 'day',
      }),
    ).toBe('2.5 days');
  });

  test('%g keeps six significant digits and rounds small values first', () => {
    expect(
      computeDurationDisplay({
        numberOfHours: 0,
        numberOfDaysDisplay: 1.5,
        typeRequestUnit: 'day',
      }),
    ).toBe('1.5 days');
    // float_round to 2 digits happens before %g.
    expect(
      computeDurationDisplay({
        numberOfHours: 0,
        numberOfDaysDisplay: 12345.678,
        typeRequestUnit: 'day',
      }),
    ).toBe('12345.7 days');
    expect(
      computeDurationDisplay({
        numberOfHours: 0,
        numberOfDaysDisplay: 0.004,
        typeRequestUnit: 'day',
      }),
    ).toBe('0 days');
  });
});
