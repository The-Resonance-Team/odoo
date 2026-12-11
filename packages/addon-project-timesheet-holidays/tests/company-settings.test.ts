import { describe, expect, test } from 'bun:test';

import { onchangeInternalProject, onchangeTimesheetTask, planTimeoffTaskCreation } from '../index';

// Odoo 20 source: odoo-old/addons/project_timesheet_holidays/models/
// res_company.py:14-28 and res_config_settings.py:21-29.
// Odoo case: tests/test_timesheet_holidays.py test_company_create (a new company
// gets an internal project and a time off task).

describe('planTimeoffTaskCreation (_create_internal_project_task, :14-28)', () => {
  test('a company without a time off task gets one on its internal project', () => {
    expect(
      planTimeoffTaskCreation({
        companyId: 1n,
        internalProjectId: 3n,
        hasLeaveTimesheetTask: false,
      }),
    ).toEqual({ name: 'Time Off', projectId: 3n, active: true, companyId: 1n });
  });

  test('an existing time off task is kept', () => {
    expect(
      planTimeoffTaskCreation({
        companyId: 1n,
        internalProjectId: 3n,
        hasLeaveTimesheetTask: true,
      }),
    ).toBeNull();
  });
});

describe('onchangeInternalProject (_onchange_timesheet_project_id, :21-24)', () => {
  test('the time off task is cleared when it belongs to another project', () => {
    expect(
      onchangeInternalProject({ internalProjectId: 3n, leaveTimesheetTaskProjectId: 4n }),
    ).toBeNull();
  });

  test('a matching project changes nothing', () => {
    expect(
      onchangeInternalProject({ internalProjectId: 3n, leaveTimesheetTaskProjectId: 3n }),
    ).toBeUndefined();
  });
});

describe('onchangeTimesheetTask (_onchange_timesheet_task_id, :26-29)', () => {
  test('the internal project follows the time off task project', () => {
    expect(onchangeTimesheetTask({ leaveTimesheetTaskProjectId: 3n })).toBe(3n);
  });

  test('no time off task changes nothing', () => {
    expect(onchangeTimesheetTask({ leaveTimesheetTaskProjectId: null })).toBeUndefined();
  });
});
