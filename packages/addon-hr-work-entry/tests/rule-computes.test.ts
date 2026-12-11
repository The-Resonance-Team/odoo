import { describe, expect, test } from 'bun:test';
import {
  checkEmployeeDomain,
  computeAmountRate,
  computeCalendarSource,
  computeConditionLabel,
  computeCountryId,
  computeCountryWorkEntryTypeIds,
  computeExpectedHours,
  computeQuantityPeriod,
  getScheduleCalendar,
  pythonG,
  weekdayFlags,
} from '../index';

import { makeRule, makeWorkEntryType } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py
// (pinned 67611077d3ee). Cases cite the Odoo test when one exists.

describe('condition label', () => {
  // _compute_condition_label (:294-311). No Odoo test covers the label.
  test('schedule modes name the period', () => {
    expect(
      computeConditionLabel({
        thresholdOperator: 'exceed',
        workingHoursMode: 'schedule_day',
        expectedHours: 0,
        timingStart: 0,
        timingStop: 24,
      }),
    ).toBe('> schedule/day');
    expect(
      computeConditionLabel({
        thresholdOperator: 'less_than',
        workingHoursMode: 'schedule_week',
        expectedHours: 0,
        timingStart: 0,
        timingStop: 24,
      }),
    ).toBe('< schedule/week');
  });

  test('fixed modes show the %g hours', () => {
    expect(
      computeConditionLabel({
        thresholdOperator: 'exceed',
        workingHoursMode: 'day',
        expectedHours: 8,
        timingStart: 0,
        timingStop: 24,
      }),
    ).toBe('> 8h/day');
    expect(
      computeConditionLabel({
        thresholdOperator: 'less_than',
        workingHoursMode: 'week',
        expectedHours: 7.5,
        timingStart: 0,
        timingStop: 24,
      }),
    ).toBe('< 7.5h/week');
  });

  test('a timing window is appended as HH:MM-HH:MM', () => {
    expect(
      computeConditionLabel({
        thresholdOperator: 'exceed',
        workingHoursMode: 'schedule_day',
        expectedHours: 0,
        timingStart: 8.5,
        timingStop: 17.25,
      }),
    ).toBe('> schedule/day 08:30-17:15');
    expect(
      computeConditionLabel({
        thresholdOperator: 'exceed',
        workingHoursMode: 'schedule_day',
        expectedHours: 0,
        timingStart: 22,
        timingStop: 6,
      }),
    ).toBe('> schedule/day 22:00-06:00');
  });

  test('minutes round half to even like Python round', () => {
    // round(2.5) is 2 and round(3.5) is 4 in Python; Math.round gives 3.
    expect(
      computeConditionLabel({
        thresholdOperator: 'exceed',
        workingHoursMode: 'schedule_day',
        expectedHours: 0,
        timingStart: 2.5 / 60,
        timingStop: 3.5 / 60,
      }),
    ).toBe('> schedule/day 00:02-00:04');
  });
});

describe('python %g', () => {
  // The formatting of :307. No Odoo test; values checked against Python.
  test('typical values drop trailing zeros', () => {
    expect(pythonG(8)).toBe('8');
    expect(pythonG(7.5)).toBe('7.5');
    expect(pythonG(0)).toBe('0');
    expect(pythonG(0.5)).toBe('0.5');
  });

  test('large and small magnitudes use the exponent form', () => {
    expect(pythonG(1234567)).toBe('1.23457e+06');
    expect(pythonG(0.0001234)).toBe('0.0001234');
    expect(pythonG(0.00001234)).toBe('1.234e-05');
  });

  test('trailing zeros are only stripped after a decimal point', () => {
    expect(pythonG(100000)).toBe('100000');
  });

  test('rounding to the precision bumps the exponent', () => {
    expect(pythonG(999999.5)).toBe('1e+06');
  });
});

describe('country computes', () => {
  // _compute_country_id (:313-318).
  test('a company sets its country, otherwise the current value stays', () => {
    expect(computeCountryId({ companyId: 3, companyCountryId: 10, currentCountryId: 20 })).toBe(10);
    expect(computeCountryId({ companyId: null, companyCountryId: 10, currentCountryId: 20 })).toBe(
      20,
    );
  });

  // _compute_country_work_entry_type_ids (:320-343). Odoo case:
  // test_time_rule_without_country_offers_active_company_types
  // (hr_work_entry/tests/test_work_entry_type.py:215-229).
  test('a rule without country offers the active company country types', () => {
    const ids = computeCountryWorkEntryTypeIds({
      ruleCountryId: null,
      companyCountryId: null,
      currentCompanyCountryId: 21, // base.be
      workEntryTypes: [
        makeWorkEntryType({ id: 1, countryId: null }),
        makeWorkEntryType({ id: 2, countryId: 21 }),
      ],
    });
    expect(ids).toContain(2);
    expect(ids).not.toContain(1);
  });

  test('a country without localized types falls back to the generic ones', () => {
    const ids = computeCountryWorkEntryTypeIds({
      ruleCountryId: 99,
      companyCountryId: null,
      currentCompanyCountryId: 21,
      workEntryTypes: [
        makeWorkEntryType({ id: 1, countryId: null }),
        makeWorkEntryType({ id: 2, countryId: 21 }),
      ],
    });
    expect(ids).toEqual([1]);
  });

  test('the rule country wins over the company country', () => {
    const ids = computeCountryWorkEntryTypeIds({
      ruleCountryId: 22,
      companyCountryId: 21,
      currentCompanyCountryId: null,
      workEntryTypes: [
        makeWorkEntryType({ id: 1, countryId: null }),
        makeWorkEntryType({ id: 2, countryId: 21 }),
        makeWorkEntryType({ id: 3, countryId: 22 }),
      ],
    });
    expect(ids).toEqual([3]);
  });

  // _compute_amount_rate (:345-348).
  test('amount rate is the output type rate, else 1', () => {
    expect(computeAmountRate(null)).toBe(1);
    expect(computeAmountRate(makeWorkEntryType())).toBe(1);
    expect(computeAmountRate(makeWorkEntryType({ amountRate: 1.5 }))).toBe(1.5);
    expect(computeAmountRate(makeWorkEntryType({ amountRate: 0 }))).toBe(0);
  });
});

describe('mode computes', () => {
  // _compute_calendar_source (:350-357).
  test('schedule modes default the calendar source to the employee', () => {
    expect(computeCalendarSource({ workingHoursMode: 'schedule_day', calendarSource: null })).toBe(
      'employee',
    );
    expect(
      computeCalendarSource({
        workingHoursMode: 'schedule_week',
        calendarSource: 'reference',
      }),
    ).toBe('reference');
    expect(
      computeCalendarSource({ workingHoursMode: 'day', calendarSource: 'employee' }),
    ).toBeNull();
  });

  // _compute_quantity_period (:359-368).
  test('the quantity period follows the working hours mode', () => {
    expect(computeQuantityPeriod('schedule_day')).toBe('day');
    expect(computeQuantityPeriod('day')).toBe('day');
    expect(computeQuantityPeriod('schedule_week')).toBe('week');
    expect(computeQuantityPeriod('week')).toBe('week');
  });

  // _compute_expected_hours (:370-373).
  test('schedule modes reset the manual expected hours', () => {
    expect(computeExpectedHours('schedule_day', 8)).toBe(0);
    expect(computeExpectedHours('schedule_week', 8)).toBe(0);
    expect(computeExpectedHours('day', 8)).toBe(8);
    expect(computeExpectedHours('week', 40)).toBe(40);
  });
});

describe('employee domain', () => {
  // _check_employee_domain (:279-292). Odoo accepts an empty domain and any
  // literal; it raises on a malformed one.
  test('empty and literal domains pass', () => {
    expect(checkEmployeeDomain({ name: 'r', employeeDomain: '[]' })).toBeNull();
    expect(checkEmployeeDomain({ name: 'r', employeeDomain: '' })).toBeNull();
    expect(
      checkEmployeeDomain({
        name: 'r',
        employeeDomain: "[('country_id', '=', 1), ('id', 'in', [2, 3])]",
      }),
    ).toBeNull();
  });

  test('a malformed domain reports the Odoo message shape', () => {
    const message = checkEmployeeDomain({ name: 'My rule', employeeDomain: '[(' }) ?? '';
    expect(message.startsWith("Rule 'My rule': invalid employee domain [(")).toBe(true);
    expect(message).toContain(' — ');
  });
});

describe('weekday flags', () => {
  // _weekday_flags (:406-411): Monday first.
  test('flags are returned Monday first', () => {
    const rule = makeRule({ applySaturday: false, applyMonday: false });
    expect(weekdayFlags(rule)).toEqual([false, true, true, true, true, false, true]);
  });
});

describe('schedule calendar', () => {
  // _get_schedule_calendar (:413-427).
  test('only a reference source has a calendar, rule then company then current', () => {
    expect(
      getScheduleCalendar({
        calendarSource: 'employee',
        resourceCalendarId: 1,
        companyCalendarId: 2,
        currentCompanyCalendarId: 3,
      }),
    ).toBeNull();
    expect(
      getScheduleCalendar({
        calendarSource: 'reference',
        resourceCalendarId: 1,
        companyCalendarId: 2,
        currentCompanyCalendarId: 3,
      }),
    ).toBe(1);
    expect(
      getScheduleCalendar({
        calendarSource: 'reference',
        resourceCalendarId: null,
        companyCalendarId: 2,
        currentCompanyCalendarId: 3,
      }),
    ).toBe(2);
    expect(
      getScheduleCalendar({
        calendarSource: 'reference',
        resourceCalendarId: null,
        companyCalendarId: null,
        currentCompanyCalendarId: 3,
      }),
    ).toBe(3);
  });
});
