import { describe, expect, test } from 'bun:test';

import { extractAllocatedHours } from '../index';

// Odoo 20 source: odoo-old/addons/hr_timesheet/models/project_task.py
//   _extract_allocated_hours :191-195, patterns :179-198.
// Odoo test cases: tests/test_project_task_quick_create.py:18-32.

describe('extractAllocatedHours', () => {
  test('every hour group is summed and removed', () => {
    expect(
      extractAllocatedHours(
        'task A 30H 2.5h #tag1 @user_employee2 2H #tag2 @user_employee 5h !',
        true,
      ),
    ).toEqual({
      allocatedHours: 39.5,
      displayName: 'task A #tag1 @user_employee2 #tag2 @user_employee !',
    });
  });

  test('a group needs digits after the optional decimal point', () => {
    expect(
      extractAllocatedHours(
        'task A 30.H 2.h 1H #tag2 ! @user_employee ! @user_employee2 2.13h !',
        true,
      ),
    ).toEqual({
      allocatedHours: 3.13,
      displayName: 'task A 30.H 2.h #tag2 ! @user_employee ! @user_employee2 !',
    });
  });

  // _inverse_display_name gate (project_task.py:829-846) with
  // _get_cannot_start_with_patterns (:188-189): the invalid expressions of
  // the Odoo test keep their name and get no allocation.
  test('a name starting with an hour group is left untouched', () => {
    for (const expression of ['30H #tag1 @raouf1 @raouf2 !', '30h #tag1 @raouf1 @raouf2 !']) {
      expect(extractAllocatedHours(expression, true)).toEqual({
        allocatedHours: null,
        displayName: expression,
      });
    }
  });

  // The gate is `^gate.+?groups*$` (:829-846): the other group alternatives
  // (tags, users, priority) must be able to consume the rest of the name.
  test('the whole name must match the anchored gate', () => {
    for (const expression of ['#tag 5h', '! 5h', ' 5h task', 'task A 5h foo']) {
      expect(extractAllocatedHours(expression, true)).toEqual({
        allocatedHours: null,
        displayName: expression,
      });
    }
    expect(extractAllocatedHours('task A foo 5h', true)).toEqual({
      allocatedHours: 5,
      displayName: 'task A foo',
    });
  });

  // :193: only a task allowing timesheets extracts.
  test('a task not allowing timesheets extracts nothing', () => {
    expect(extractAllocatedHours('task A 5h', false)).toEqual({
      allocatedHours: null,
      displayName: 'task A 5h',
    });
  });

  test('a name without an hour group is unchanged', () => {
    expect(extractAllocatedHours('task A #tag1', true)).toEqual({
      allocatedHours: null,
      displayName: 'task A #tag1',
    });
  });
});
