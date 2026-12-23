import { describe, expect, test } from 'bun:test';

import {
  planTimesheetSaleLineAssignments,
  selectProjectSaleLineId,
  selectTimesheetsForSaleLineUpdate,
  shouldClearTaskTimesheetSoLine,
  shouldComputeProjectSaleLineId,
} from '../index';
import type { TimesheetSaleLineRef } from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/project_project.py
// _compute_sale_line_id :176-182, write :204-209,
// _update_timesheets_sale_line_id :211-234.

const timesheet = (values: Partial<TimesheetSaleLineRef>): TimesheetSaleLineRef => ({
  id: 1n,
  projectId: 1n,
  taskId: null,
  taskSaleLineId: null,
  employeeId: 10n,
  isSoLineEdited: false,
  isUpdatable: true,
  soLineId: null,
  ...values,
});

describe('project sale line compute (:176-182)', () => {
  test('only a partner employee-rate project without sale line is computed', () => {
    expect(
      shouldComputeProjectSaleLineId({
        saleLineId: null,
        partnerId: 1n,
        pricingType: 'employee_rate',
      }),
    ).toBe(true);
    expect(
      shouldComputeProjectSaleLineId({
        saleLineId: 2n,
        partnerId: 1n,
        pricingType: 'employee_rate',
      }),
    ).toBe(false);
    expect(
      shouldComputeProjectSaleLineId({
        saleLineId: null,
        partnerId: null,
        pricingType: 'employee_rate',
      }),
    ).toBe(false);
    expect(
      shouldComputeProjectSaleLineId({ saleLineId: null, partnerId: 1n, pricingType: 'task_rate' }),
    ).toBe(false);
  });

  test('the searched line wins over the first mapping', () => {
    expect(selectProjectSaleLineId({ searchedSaleLineId: 5n, mappingSaleLineIds: [6n] })).toBe(5n);
    expect(
      selectProjectSaleLineId({ searchedSaleLineId: null, mappingSaleLineIds: [6n, 7n] }),
    ).toBe(6n);
    expect(
      selectProjectSaleLineId({ searchedSaleLineId: null, mappingSaleLineIds: [] }),
    ).toBeNull();
  });
});

describe('shouldClearTaskTimesheetSoLine (write, :204-209)', () => {
  // Odoo case: test_remove_so_line_upon_change_project
  // (test_sale_timesheet.py:...): a non-billable project clears the sale line.
  test('clearing allow_billable clears the task timesheets', () => {
    expect(
      shouldClearTaskTimesheetSoLine({ allowBillableInValues: true, allowBillableValue: false }),
    ).toBe(true);
    expect(
      shouldClearTaskTimesheetSoLine({ allowBillableInValues: true, allowBillableValue: true }),
    ).toBe(false);
    expect(
      shouldClearTaskTimesheetSoLine({ allowBillableInValues: false, allowBillableValue: false }),
    ).toBe(false);
  });
});

describe('selectTimesheetsForSaleLineUpdate (:216-225)', () => {
  test('keeps project timesheets with a sale-lined task and no manual edition', () => {
    const lines = [
      timesheet({ id: 1n, taskId: null }),
      timesheet({ id: 2n, taskId: 3n, taskSaleLineId: 4n }),
      timesheet({ id: 3n, taskId: 3n, taskSaleLineId: null }),
      timesheet({ id: 4n, isSoLineEdited: true }),
      timesheet({ id: 5n, projectId: 2n }),
    ];
    expect(selectTimesheetsForSaleLineUpdate(lines, [1n]).map((line) => line.id)).toEqual([1n, 2n]);
  });
});

describe('planTimesheetSaleLineAssignments (:226-234)', () => {
  // Odoo case: test_update_sol_when_modifying_employee_mapping
  // (test_so_line_determined_in_timesheet.py:...): mapping creation reassigns
  // the timesheets of the mapped employee.
  test('each mapping reassigns the updatable timesheets of its employee', () => {
    const assignments = planTimesheetSaleLineAssignments({
      projectIds: [1n],
      mappings: [
        { projectId: 1n, employeeId: 10n, saleLineId: 100n },
        { projectId: 1n, employeeId: 20n, saleLineId: 200n },
      ],
      timesheets: [
        timesheet({ id: 1n, employeeId: 10n, soLineId: null }),
        timesheet({ id: 2n, employeeId: 10n, soLineId: 100n }),
        timesheet({ id: 3n, employeeId: 20n, soLineId: 50n }),
        timesheet({ id: 4n, employeeId: 30n }),
      ],
    });
    expect(assignments).toEqual([
      { timesheetId: 1n, saleLineId: 100n },
      { timesheetId: 3n, saleLineId: 200n },
    ]);
  });

  test('not updatable timesheets are skipped', () => {
    expect(
      planTimesheetSaleLineAssignments({
        projectIds: [1n],
        mappings: [{ projectId: 1n, employeeId: 10n, saleLineId: 100n }],
        timesheets: [timesheet({ id: 1n, isUpdatable: false })],
      }),
    ).toEqual([]);
  });

  test('a project outside the billable list is skipped', () => {
    expect(
      planTimesheetSaleLineAssignments({
        projectIds: [2n],
        mappings: [{ projectId: 1n, employeeId: 10n, saleLineId: 100n }],
        timesheets: [timesheet({ id: 1n })],
      }),
    ).toEqual([]);
  });
});
