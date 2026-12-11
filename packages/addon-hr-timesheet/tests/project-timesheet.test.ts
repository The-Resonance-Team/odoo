import { describe, expect, test } from 'bun:test';

import {
  computeAllowTimesheets,
  computeEncodeUomInDays,
  computeIsInternalProject,
  computeProjectDisplayName,
  computeRemainingHours,
  computeTimesheetEncodeUomId,
  computeTimesheetStatValues,
  computeTotalTimesheetTime,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_timesheet/models/project_project.py
//   _compute_encode_uom_in_days :40-41, _compute_timesheet_encode_uom_id :43-47,
//   _compute_allow_timesheets :49-52, _compute_is_internal_project :54-57,
//   _compute_remaining_hours :71-82, _compute_timesheet_stat_values :84-120,
//   _compute_total_timesheet_time :149-170, _compute_display_name :204-213.
// Odoo cases: hr_timesheet/tests/test_project_project.py:66-90
// (test_compute_total_timesheet_time), hr_timesheet/tests/test_timesheet.py
// :660-690 (test_uom_change_timesheet), :879-896 (test_calendar_display_name)
// and :1177-1215 (test_is_project_overtime_filter).

describe('computeEncodeUomInDays (_compute_encode_uom_in_days, :40-41)', () => {
  test('true only when the company unit is the day unit', () => {
    expect(computeEncodeUomInDays(3n, 3n)).toBe(true);
    expect(computeEncodeUomInDays(1n, 3n)).toBe(false);
    expect(computeEncodeUomInDays(null, 3n)).toBe(false);
  });
});

describe('computeTimesheetEncodeUomId (_compute_timesheet_encode_uom_id, :43-47)', () => {
  test('the project company unit wins, else the environment company unit', () => {
    // test_uom_change_timesheet:680-683: the project has no company, so the
    // environment company unit is used.
    expect(computeTimesheetEncodeUomId(3n, 1n)).toBe(3n);
    expect(computeTimesheetEncodeUomId(null, 1n)).toBe(1n);
    expect(computeTimesheetEncodeUomId(null, null)).toBeNull();
  });
});

describe('computeAllowTimesheets (_compute_allow_timesheets, :49-52)', () => {
  test('a saved project without an analytic account disables timesheets', () => {
    // test_project_project.py: create a project with allow_timesheets and no
    // account: the compute forces the flag off.
    expect(
      computeAllowTimesheets({ hasOrigin: true, accountId: null, allowTimesheets: true }),
    ).toBe(false);
  });

  test('a new project keeps the true default', () => {
    expect(
      computeAllowTimesheets({ hasOrigin: false, accountId: null, allowTimesheets: true }),
    ).toBe(true);
  });

  test('a project with an account keeps its value', () => {
    expect(computeAllowTimesheets({ hasOrigin: true, accountId: 4n, allowTimesheets: true })).toBe(
      true,
    );
    expect(computeAllowTimesheets({ hasOrigin: true, accountId: 4n, allowTimesheets: false })).toBe(
      false,
    );
  });
});

describe('computeIsInternalProject (_compute_is_internal_project, :54-57)', () => {
  test('the project is the company internal project by id', () => {
    expect(computeIsInternalProject(1n, 1n)).toBe(true);
    expect(computeIsInternalProject(1n, 2n)).toBe(false);
    expect(computeIsInternalProject(null, 1n)).toBe(false);
    expect(computeIsInternalProject(null, null)).toBe(false);
  });

  test('an empty internal project id matches nothing', () => {
    expect(computeIsInternalProject(7n, null)).toBe(false);
  });
});

describe('computeRemainingHours (_compute_remaining_hours, :71-82)', () => {
  test('overtime when the timesheets exceed the allocated hours', () => {
    // test_is_project_overtime_filter: allocated 3, timesheets 2 + 2.
    expect(computeRemainingHours({ unitAmountSum: 4, allocatedHours: 3 })).toEqual({
      effectiveHours: 4,
      remainingHours: -1,
      isProjectOvertime: true,
    });
  });

  test('no timesheets leaves the allocated hours', () => {
    expect(computeRemainingHours({ unitAmountSum: 0, allocatedHours: 3 })).toEqual({
      effectiveHours: 0,
      remainingHours: 3,
      isProjectOvertime: false,
    });
  });

  test('effective hours use Python round at 2 digits', () => {
    // Python round(2.345, 2) is 2.35 and round(2.675, 2) is 2.67.
    expect(computeRemainingHours({ unitAmountSum: 2.345, allocatedHours: 10 }).effectiveHours).toBe(
      2.35,
    );
    expect(computeRemainingHours({ unitAmountSum: 2.675, allocatedHours: 10 }).effectiveHours).toBe(
      2.67,
    );
  });

  test('the effective hours round half to even', () => {
    // Python round(0.125, 2) is 0.12, not 0.13.
    expect(computeRemainingHours({ unitAmountSum: 0.125, allocatedHours: 1 }).effectiveHours).toBe(
      0.12,
    );
  });
});

describe('computeTimesheetStatValues (_compute_timesheet_stat_values, :84-120)', () => {
  const hours = {
    hourUomFactor: 1,
    encodeUomFactor: 1,
    encodeUomName: 'Hours',
    allocatedHours: 10,
    totalTimesheetTime: 5,
  };

  test('the effective/allocated label and success rate', () => {
    expect(computeTimesheetStatValues(hours)).toEqual({
      statTimesheetValue: '5 / 10 Hours',
      statExtraTimeValue: null,
      statSuccessRate: 50,
    });
  });

  test('above 100% the extra time and rate are added', () => {
    expect(computeTimesheetStatValues({ ...hours, totalTimesheetTime: 12 })).toEqual({
      statTimesheetValue: '12 / 10 Hours',
      statExtraTimeValue: '2 Hours (+20%)',
      statSuccessRate: 120,
    });
  });

  test('without allocated time only the effective time is shown', () => {
    expect(computeTimesheetStatValues({ ...hours, allocatedHours: 0 })).toEqual({
      statTimesheetValue: '5 Hours',
      statExtraTimeValue: null,
      statSuccessRate: null,
    });
    expect(
      computeTimesheetStatValues({ ...hours, allocatedHours: 0, totalTimesheetTime: 0 }),
    ).toEqual({ statTimesheetValue: '0 Hours', statExtraTimeValue: null, statSuccessRate: null });
  });

  test('allocated hours are converted to the encoding unit', () => {
    // A day unit has factor 8: 8 allocated hours are 1 day.
    expect(
      computeTimesheetStatValues({
        hourUomFactor: 1,
        encodeUomFactor: 8,
        encodeUomName: 'Days',
        allocatedHours: 8,
        totalTimesheetTime: 1,
      }),
    ).toEqual({
      statTimesheetValue: '1 / 1 Days',
      statExtraTimeValue: null,
      statSuccessRate: 100,
    });
  });

  test('the success rate rounds like Python', () => {
    // round(100 * 4 / 3) is 133 and round(100 * 1 / 3) is 33.
    expect(
      computeTimesheetStatValues({ ...hours, allocatedHours: 3, totalTimesheetTime: 4 }),
    ).toEqual({
      statTimesheetValue: '4 / 3 Hours',
      statExtraTimeValue: '1 Hours (+33%)',
      statSuccessRate: 133,
    });
  });

  test('125% reports the excess hours and rate', () => {
    // test_project_update_reflects_task_allocated_hours_and_timesheet
    // (test_timesheet.py:837-877): 12h allocated, 15h spent -> 125%.
    expect(
      computeTimesheetStatValues({ ...hours, allocatedHours: 12, totalTimesheetTime: 15 }),
    ).toEqual({
      statTimesheetValue: '15 / 12 Hours',
      statExtraTimeValue: '3 Hours (+25%)',
      statSuccessRate: 125,
    });
  });
});

describe('computeTotalTimesheetTime (_compute_total_timesheet_time, :149-170)', () => {
  test('sums the read group rows in hours', () => {
    // test_compute_total_timesheet_time: 0.5 + 0.25 hours.
    expect(
      computeTotalTimesheetTime({
        encodeUomInDays: false,
        encodeUomFactor: 1,
        rows: [
          { productUomFactor: 1, unitAmount: 0.5 },
          { productUomFactor: 1, unitAmount: 0.25 },
        ],
      }),
    ).toBe(0.75);
  });

  test('converts hours to days when the company encodes in days', () => {
    // test_uom_change_timesheet: 8 hours become 1 day.
    expect(
      computeTotalTimesheetTime({
        encodeUomInDays: false,
        encodeUomFactor: 8,
        rows: [{ productUomFactor: 1, unitAmount: 8 }],
      }),
    ).toBe(1);
  });

  test('a missing product UoM uses the project encoding unit', () => {
    expect(
      computeTotalTimesheetTime({
        encodeUomInDays: false,
        encodeUomFactor: 8,
        rows: [{ productUomFactor: null, unitAmount: 2 }],
      }),
    ).toBe(2);
  });

  test('encoding in days keeps the raw amount before the final division', () => {
    expect(
      computeTotalTimesheetTime({
        encodeUomInDays: true,
        encodeUomFactor: 8,
        rows: [{ productUomFactor: 0.5, unitAmount: 4 }],
      }),
    ).toBe(0.5);
  });

  test('rounds at 2 digits with float_round', () => {
    expect(
      computeTotalTimesheetTime({
        encodeUomInDays: false,
        encodeUomFactor: 1,
        rows: [{ productUomFactor: 1, unitAmount: 1 / 3 }],
      }),
    ).toBe(0.33);
  });

  test('no timesheet gives 0', () => {
    // test_ensure_product_uom_set_in_timesheet (test_timesheet.py:575-598).
    expect(
      computeTotalTimesheetTime({ encodeUomInDays: false, encodeUomFactor: 1, rows: [] }),
    ).toBe(0);
  });
});

describe('computeProjectDisplayName (_compute_display_name, :204-213)', () => {
  const values = {
    displayName: 'Internal',
    companyName: 'Company',
    isInternalProject: true,
    allowedCompanyCount: 2,
  };

  test('several companies append the company to an internal project', () => {
    expect(computeProjectDisplayName(values)).toBe('Internal - Company');
  });

  test('a single company or a regular project keeps the name', () => {
    expect(computeProjectDisplayName({ ...values, allowedCompanyCount: 1 })).toBe('Internal');
    expect(computeProjectDisplayName({ ...values, isInternalProject: false })).toBe('Internal');
  });
});
