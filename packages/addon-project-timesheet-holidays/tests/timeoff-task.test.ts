import { describe, expect, test } from 'bun:test';

import { computeIsTimeoffTask, computeLeaveTypesCount, searchIsTimeoffTask } from '../index';

// Odoo 20 source: odoo-old/addons/project_timesheet_holidays/models/project_task.py:13-32.
// Odoo cases: tests/test_timesheet_holidays.py
// test_timeoff_task_creation_with_holiday_leave and
// tests/test_timesheet_global_time_off.py test_timeoff_task_creation_with_global_leave
// (the time off task count does not change when timesheets or global leaves are created).

describe('computeLeaveTypesCount (_compute_leave_types_count, :13-21)', () => {
  test('the grouped count is kept and a task without lines counts 0', () => {
    expect(
      computeLeaveTypesCount({
        taskIds: [1n, 2n, 3n],
        counts: new Map([
          [1n, 4],
          [3n, 2],
        ]),
      }),
    ).toEqual(
      new Map([
        [1n, 4],
        [2n, 0],
        [3n, 2],
      ]),
    );
  });
});

describe('computeIsTimeoffTask (_compute_is_timeoff_task, :23-27)', () => {
  test('a task is a time off task when it is one of the companies time off tasks', () => {
    expect(computeIsTimeoffTask({ taskIds: [1n, 2n, 3n], timeoffTaskIds: [2n] })).toEqual(
      new Map([
        [1n, false],
        [2n, true],
        [3n, false],
      ]),
    );
  });
});

describe('searchIsTimeoffTask (_search_is_timeoff_task, :29-32)', () => {
  test('the in operator searches the time off task ids', () => {
    expect(searchIsTimeoffTask({ operator: 'in', timeoffTaskIds: [2n, 3n] })).toEqual({
      supported: true,
      domain: [['id', 'in', [2n, 3n]]],
    });
  });

  test('any other operator is not implemented', () => {
    expect(searchIsTimeoffTask({ operator: '=', timeoffTaskIds: [2n] })).toEqual({
      supported: false,
    });
    expect(searchIsTimeoffTask({ operator: 'not in', timeoffTaskIds: [2n] })).toEqual({
      supported: false,
    });
  });
});
