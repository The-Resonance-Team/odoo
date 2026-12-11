import { describe, expect, test } from 'bun:test';
import {
  computeCalendarDisplayName,
  computeDepartmentId,
  computeDisplayName,
  computeEncodingUomId,
  computeMessagePartnerIds,
  computePartnerId,
  computeProjectId,
  computeReadonlyTimesheet,
  computeTaskId,
  computeUserId,
} from '@odoo/addon-hr-timesheet';
import type { UnitOfMeasure } from '@odoo/addon-uom';

// Odoo 20 source: odoo-old/addons/hr_timesheet/models/account_analytic_line.py
// (pinned 67611077d3ee). Cases cite the Odoo test when one exists.

const hour: UnitOfMeasure = { id: 1n, factor: 1 };
const day: UnitOfMeasure = { id: 2n, factor: 8 };
const digits = 2;

describe('display name', () => {
  // _compute_display_name (:103-109). Odoo case: test_compute_display_name
  // (tests/test_timesheet.py:439-446) expects "Test Project - Test Task".
  test('a line with a project and a task shows both', () => {
    expect(
      computeDisplayName({
        name: 'Test Timesheet',
        projectDisplayName: 'Test Project',
        taskDisplayName: 'Test Task',
      }),
    ).toBe('Test Project - Test Task');
  });

  test('a line with only a project shows the project', () => {
    expect(
      computeDisplayName({
        name: 'Test Timesheet',
        projectDisplayName: 'Test Project',
        taskDisplayName: null,
      }),
    ).toBe('Test Project');
  });

  // Without a project the analytic base compute uses the record name
  // (odoo/orm/models.py:1504-1516).
  test('a line without a project keeps its name', () => {
    expect(
      computeDisplayName({
        name: 'Test Timesheet',
        projectDisplayName: null,
        taskDisplayName: null,
      }),
    ).toBe('Test Timesheet');
  });
});

describe('calendar display name', () => {
  // _compute_calendar_display_name (:172-206). Odoo case:
  // test_calendar_display_name (tests/test_timesheet.py:879-896) expects
  // "Project (1h)", "Project (1h30)", "Project (1d)" and "Project (1.5d)".
  test('hours and minutes in the hour encoding', () => {
    expect(
      computeCalendarDisplayName({
        projectDisplayName: 'Project',
        unitAmount: 1,
        encodeInDays: false,
      }),
    ).toBe('Project (1h)');
    expect(
      computeCalendarDisplayName({
        projectDisplayName: 'Project',
        unitAmount: 1.5,
        encodeInDays: false,
      }),
    ).toBe('Project (1h30)');
  });

  test('the day encoding converts the hours', () => {
    const dayConversion = { hourUnit: hour, dayUnit: day, digits };
    expect(
      computeCalendarDisplayName({
        projectDisplayName: 'Project',
        unitAmount: 8,
        encodeInDays: true,
        dayConversion,
      }),
    ).toBe('Project (1d)');
    expect(
      computeCalendarDisplayName({
        projectDisplayName: 'Project',
        unitAmount: 12,
        encodeInDays: true,
        dayConversion,
      }),
    ).toBe('Project (1.5d)');
  });

  // The sign comes from unit_amount and divmod runs on the absolute minutes
  // (:189-201). No Odoo test covers negative amounts.
  test('a negative amount is signed', () => {
    expect(
      computeCalendarDisplayName({
        projectDisplayName: 'Project',
        unitAmount: -1.5,
        encodeInDays: false,
      }),
    ).toBe('Project (-1h30)');
    expect(
      computeCalendarDisplayName({
        projectDisplayName: 'Project',
        unitAmount: -2,
        encodeInDays: false,
      }),
    ).toBe('Project (-2h)');
  });

  test('minutes below an hour and rounded minutes', () => {
    expect(
      computeCalendarDisplayName({
        projectDisplayName: 'Project',
        unitAmount: 0.5,
        encodeInDays: false,
      }),
    ).toBe('Project (0h30)');
    expect(
      computeCalendarDisplayName({
        projectDisplayName: 'Project',
        unitAmount: 1.25,
        encodeInDays: false,
      }),
    ).toBe('Project (1h15)');
  });

  // if not line.project_id: line.calendar_display_name = "" (:176-178).
  test('a line without a project is empty', () => {
    expect(
      computeCalendarDisplayName({ projectDisplayName: null, unitAmount: 2, encodeInDays: false }),
    ).toBe('');
  });
});

describe('readonly timesheet', () => {
  // _compute_readonly_timesheet (:117-125): a non-internal user is always
  // read-only; an internal user follows each line's _is_readonly(). No Odoo
  // test covers it; cases derive from the source.
  test('an internal user follows the line state', () => {
    expect(
      computeReadonlyTimesheet({ isInternalUser: true, lineIsReadonly: [false, true] }),
    ).toEqual([false, true]);
  });

  test('a non-internal user never gets a writable line', () => {
    expect(computeReadonlyTimesheet({ isInternalUser: false, lineIsReadonly: [false] })).toEqual([
      true,
    ]);
  });
});

describe('encoding unit', () => {
  // _compute_encoding_uom_id (:132-134): company.timesheet_encode_uom_id.
  test('the company unit is assigned', () => {
    expect(computeEncodingUomId(4n)).toBe(4n);
    expect(computeEncodingUomId(null)).toBeNull();
  });
});

describe('partner', () => {
  // _compute_partner_id (:137-141). Odoo cases: test_log_timesheet
  // (tests/test_timesheet.py:142-185) takes the task partner, then the
  // project partner when there is no task; test_recompute_partner_from_task_
  // customer_change (:375-394) follows a changed task partner.
  test('a task partner wins over the project partner', () => {
    expect(
      computePartnerId({
        basePartnerId: null,
        projectId: 10n,
        taskPartnerId: 20n,
        projectPartnerId: 30n,
      }),
    ).toBe(20n);
  });

  test('without a task partner the project partner is used', () => {
    expect(
      computePartnerId({
        basePartnerId: null,
        projectId: 10n,
        taskPartnerId: null,
        projectPartnerId: 30n,
      }),
    ).toBe(30n);
  });

  test('without a project the base partner is kept', () => {
    expect(
      computePartnerId({
        basePartnerId: 40n,
        projectId: null,
        taskPartnerId: 20n,
        projectPartnerId: 30n,
      }),
    ).toBe(40n);
  });
});

describe('project', () => {
  // _compute_project_id (:144-148). Odoo case: test_task_with_timesheet_
  // project_change (tests/test_timesheet.py:396-437) follows the task project.
  test('the line follows the task project', () => {
    expect(computeProjectId({ projectId: 10n, taskProjectId: 20n })).toBe(20n);
  });

  test('a matching or missing task project keeps the line project', () => {
    expect(computeProjectId({ projectId: 10n, taskProjectId: 10n })).toBe(10n);
    expect(computeProjectId({ projectId: 10n, taskProjectId: null })).toBe(10n);
    expect(computeProjectId({ projectId: null, taskProjectId: null })).toBeNull();
  });
});

describe('task', () => {
  // _compute_task_id (:151-152): lines without a project lose the task.
  test('a line without a project has no task', () => {
    expect(computeTaskId({ projectId: null, taskId: 5n })).toBeNull();
  });

  test('a line with a project keeps its task', () => {
    expect(computeTaskId({ projectId: 10n, taskId: 5n })).toBe(5n);
  });
});

describe('user', () => {
  // _compute_user_id (:163-165). Odoo case: test_timesheet_update_user_on_
  // employee (tests/test_timesheet.py:748-761) follows the employee user.
  test('the employee user is used when there is an employee', () => {
    expect(computeUserId({ hasEmployee: true, employeeUserId: 7n, defaultUserId: 3n })).toBe(7n);
  });

  // An employee without a user leaves the many2one empty.
  test('an employee without a user leaves it empty', () => {
    expect(
      computeUserId({ hasEmployee: true, employeeUserId: null, defaultUserId: 3n }),
    ).toBeNull();
  });

  test('without an employee the default user is used', () => {
    expect(computeUserId({ hasEmployee: false, employeeUserId: 7n, defaultUserId: 3n })).toBe(3n);
  });
});

describe('department', () => {
  // _compute_department_id (:168-169): the employee department; the
  // version-fields search test (tests/test_timesheet.py:210-212) reads it.
  test('the employee department is propagated', () => {
    expect(computeDepartmentId(9n)).toBe(9n);
    expect(computeDepartmentId(null)).toBeNull();
  });
});

describe('message partners', () => {
  // _compute_message_partner_ids (:98-100): the task message partners.
  test('the task partners are propagated', () => {
    expect(computeMessagePartnerIds([1n, 2n])).toEqual([1n, 2n]);
  });

  test('a line without a task has none', () => {
    expect(computeMessagePartnerIds(null)).toEqual([]);
  });
});
