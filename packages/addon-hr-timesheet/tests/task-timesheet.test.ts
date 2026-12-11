import { describe, expect, test } from 'bun:test';

import {
  checkProjectRoot,
  computeTaskAllowTimesheets,
  computeEffectiveHours,
  computeProgressHours,
  computeTaskRemainingHours,
  computeRemainingHoursPercentage,
  computeSubtaskEffectiveHours,
  computeTaskTimesheetTotals,
  computeTotalHoursSpent,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_timesheet/models/project_task.py.
// Odoo test cases: odoo-old/addons/hr_timesheet/tests/.

describe('computeEffectiveHours', () => {
  // test_percentage_of_allocated_hours (test_timesheet.py:720-746).
  test('the unit amounts of a task timesheets are summed', () => {
    expect(computeEffectiveHours([3 / 60, 4 / 60, 4 / 60])).toBeCloseTo(11 / 60, 12);
  });

  // _compute_effective_hours :100-109, the dict default 0.0 (:108).
  test('a task with no timesheet has 0 effective hours', () => {
    expect(computeEffectiveHours([])).toBe(0);
  });
});

describe('computeTaskTimesheetTotals', () => {
  // test_transfert_project (test_timesheet.py:302-305): 3 timesheets on
  // project 1, none on project 2; the same grouping applies to task ids.
  test('every task gets a count and hours, defaulting to none and 0', () => {
    const totals = computeTaskTimesheetTotals(
      [1n, 2n],
      [
        { taskId: 1n, unitAmount: 2 },
        { taskId: 1n, unitAmount: 3 },
        { taskId: null, unitAmount: 4 },
        { taskId: 3n, unitAmount: 5 },
      ],
    );
    expect(totals.get(1n)).toEqual({ timesheetCount: 2, effectiveHours: 5 });
    expect(totals.get(2n)).toEqual({ timesheetCount: 0, effectiveHours: 0 });
    expect(totals.has(3n)).toBe(false);
  });
});

describe('computeProgressHours', () => {
  // test_percentage_of_allocated_hours (test_timesheet.py:720-746):
  // 11/60 allocated and 3/60 + 4/60 + 4/60 spent gives progress 1.
  test('progress is the spent hours over the allocation', () => {
    expect(computeProgressHours(11 / 60, 0, 11 / 60)).toEqual({ progress: 1, overtime: 0 });
  });

  // _compute_progress_hours :114-123, the no-timesheet case of the test.
  test('a task with no timesheet has 0 progress and 0 overtime', () => {
    expect(computeProgressHours(0, 0, 11 / 60)).toEqual({ progress: 0, overtime: 0 });
  });

  // :119-120: the total includes the sub-task hours.
  test('sub-task hours count in the progress', () => {
    expect(computeProgressHours(2, 3, 10)).toEqual({ progress: 0.5, overtime: 0 });
  });

  // :119: overtime is the positive excess only.
  test('overtime is the excess over the allocation', () => {
    expect(computeProgressHours(4, 3, 5)).toEqual({ progress: 1.4, overtime: 2 });
  });

  // :122-123: without a positive allocation both are 0.
  test('no allocation gives 0 progress and 0 overtime', () => {
    expect(computeProgressHours(7, 1, 0)).toEqual({ progress: 0, overtime: 0 });
  });

  // :120 calls Python round, which is half to even: 0.125 -> 0.12.
  test('progress rounds like Python, half to even', () => {
    expect(computeProgressHours(0.125, 0, 1).progress).toBe(0.12);
    expect(computeProgressHours(1, 0, 3).progress).toBe(0.33);
  });
});

describe('computeTaskRemainingHours', () => {
  const remaining = (
    allocatedHours: number,
    effectiveHours: number,
    subtaskEffectiveHours: number,
    parentAllocatedHours: number | null,
    projectAllocatedHours: number,
  ) =>
    computeTaskRemainingHours({
      allocatedHours,
      effectiveHours,
      subtaskEffectiveHours,
      parentAllocatedHours,
      projectAllocatedHours,
    });

  // test_sub_task_remaining_hours (test_timesheet.py:1069-1175), cases 1-6.

  // Case 1: project 50h, task 0h, 5h spent -> negative.
  test('the project allocation keeps a task without allocation negative', () => {
    expect(remaining(0, 5, 0, null, 50)).toBe(-5);
  });

  // Case 2: project 50h, task 20h, 5h spent.
  test('the task allocation wins over the project one', () => {
    expect(remaining(20, 5, 0, null, 50)).toBe(15);
  });

  // Case 3: parent 20h, sub-task 0h, 5h spent; parent has 10h total spent.
  test('a sub-task without allocation uses its parent allocation', () => {
    expect(remaining(0, 5, 0, 20, 50)).toBe(-5);
    expect(remaining(20, 5, 5, null, 50)).toBe(10);
  });

  // Case 4: project 50h, parent 0h, sub-task 0h; parent spent 10h.
  test('a parent with no allocation is negative, its sub-task is 0', () => {
    expect(remaining(0, 5, 5, null, 50)).toBe(-10);
    expect(remaining(0, 5, 0, 0, 50)).toBe(0);
  });

  // Case 5: project 0h, parent 0h, sub-task 0h.
  test('no allocation anywhere gives 0', () => {
    expect(remaining(0, 5, 5, null, 0)).toBe(0);
    expect(remaining(0, 5, 0, 0, 0)).toBe(0);
  });

  // Case 6: project 0h, parent 20h, sub-task 0h.
  test('a parent allocation is enough for the sub-task to go negative', () => {
    expect(remaining(20, 5, 5, null, 0)).toBe(10);
    expect(remaining(0, 5, 0, 20, 0)).toBe(-5);
  });

  // The employee calendar (:19, :931-945) changes the timesheet hours, not
  // this method: :161 depends on effective_hours, not on a calendar.
  test('remaining hours consume calendar-derived effective hours', () => {
    // One 8h day on an 8h/day employee calendar is 8 effective hours.
    const oneCalendarDay = 8;
    expect(remaining(12, oneCalendarDay, 0, null, 0)).toBe(4);
  });
});

describe('computeRemainingHoursPercentage', () => {
  // _compute_remaining_hours_percentage :139-145.
  test('the remaining share of the allocation', () => {
    expect(computeRemainingHoursPercentage(5, 10)).toBe(0.5);
    expect(computeRemainingHoursPercentage(-1, 4)).toBe(-0.25);
  });

  test('no positive allocation gives 0', () => {
    expect(computeRemainingHoursPercentage(5, 0)).toBe(0);
  });
});

describe('computeTotalHoursSpent', () => {
  // _compute_total_hours_spent :169-172.
  test('effective plus sub-task hours', () => {
    expect(computeTotalHoursSpent(2, 3)).toBe(5);
  });
});

describe('computeSubtaskEffectiveHours', () => {
  // test_subtask_log_timesheet (test_timesheet.py:525-573): the parent sums
  // 8h from one sub-task plus 1h + 1h from the nested one.
  test('direct children contribute their effective and sub-task hours', () => {
    expect(
      computeSubtaskEffectiveHours([
        { effectiveHours: 8, subtaskEffectiveHours: 0 },
        { effectiveHours: 1, subtaskEffectiveHours: 1 },
      ]),
    ).toBe(10);
  });

  test('a task without children has 0', () => {
    expect(computeSubtaskEffectiveHours([])).toBe(0);
  });
});

describe('computeTaskAllowTimesheets', () => {
  // _compute_allow_timesheets :81-84; test_timesheet.py:547-548.
  test('a task follows its project', () => {
    expect(computeTaskAllowTimesheets(true, false)).toBe(true);
    expect(computeTaskAllowTimesheets(false, true)).toBe(false);
  });

  // test_task_templates.py:22-32: a template without project keeps the feature.
  test('a task without project follows its template flag', () => {
    expect(computeTaskAllowTimesheets(null, true)).toBe(true);
    expect(computeTaskAllowTimesheets(null, false)).toBe(false);
  });
});

describe('checkProjectRoot', () => {
  // _check_project_root :69-73; test_timesheet.py:703-719 raises UserError.
  test('a private task with timesheets is reported', () => {
    expect(
      checkProjectRoot([
        { id: 1n, projectId: null, isTemplate: false, hasTimesheets: true },
        { id: 2n, projectId: null, isTemplate: false, hasTimesheets: false },
        { id: 3n, projectId: null, isTemplate: true, hasTimesheets: true },
        { id: 4n, projectId: 9n, isTemplate: false, hasTimesheets: true },
      ]),
    ).toEqual([1n]);
  });
});
