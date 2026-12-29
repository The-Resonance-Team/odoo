import { describe, expect, test } from 'bun:test';

import {
  buildTodoActivityNotification,
  computeActivityCreateValues,
  computeTodoActivityDefaults,
  computeTodoCreateValues,
  MAIL_ACTIVITY_TODO_CREATE_FIELDS,
} from '../index';
import type { TodoActivityCreateInput } from '../index';

// Odoo 20 source: odoo-old/addons/project_todo/wizard/
// mail_activity_todo_create.py and tests/test_mail_activity_todo_create.py.

describe('mail.activity.todo.create fields (wizard :10-13)', () => {
  test('declares the four fields and the dynamic defaults', () => {
    expect(MAIL_ACTIVITY_TODO_CREATE_FIELDS).toEqual({
      summary: { type: 'char' },
      dateDeadline: {
        type: 'date',
        string: 'Due Date',
        index: true,
        required: true,
        default: 'contextToday',
      },
      userId: {
        type: 'many2one',
        string: 'Assigned to',
        relation: 'res.users',
        required: true,
        readOnly: true,
        default: 'currentUser',
      },
      note: { type: 'html', sanitizeStyle: true },
    });
  });

  test('the defaults are context today and the current user', () => {
    // :11-12 fields.Date.context_today and lambda self: self.env.user.
    expect(computeTodoActivityDefaults('2026-12-23', 3n)).toEqual({
      dateDeadline: '2026-12-23',
      userId: 3n,
    });
  });
});

describe('create_todo_activity values (wizard :15-29)', () => {
  const input: TodoActivityCreateInput = {
    summary: 'test_summary',
    note: '<p>details</p>',
    dateDeadline: '2026-12-23',
    userId: 3n,
  };

  test('the to-do takes the summary, note, deadline and assignee', () => {
    // :16-21.
    expect(computeTodoCreateValues(input)).toEqual({
      name: 'test_summary',
      description: '<p>details</p>',
      dateDeadline: '2026-12-23',
      userIds: [3n],
    });
  });

  test('the activity mirrors the to-do and links it', () => {
    // :22-29 res_id todo.id, same summary, user and deadline.
    expect(computeActivityCreateValues({ ...input, todoId: 55n, activityTypeId: 9n })).toEqual({
      resModel: 'project.task',
      resId: 55n,
      summary: 'test_summary',
      userId: 3n,
      dateDeadline: '2026-12-23',
      activityTypeId: 9n,
    });
  });

  test('the Odoo test relations hold: same name, user and deadline date', () => {
    // test_mail_activity_todo_create.py asserts activity.summary == todo.name,
    // activity.user_id == todo.user_ids and activity.date_deadline ==
    // todo.date_deadline.date(). The Date-to-Datetime storage is the caller's.
    const todo = computeTodoCreateValues(input);
    const activity = computeActivityCreateValues({ ...input, todoId: 55n, activityTypeId: 9n });
    expect(activity.summary).toBe(todo.name);
    expect([activity.userId]).toEqual([...todo.userIds]);
    expect(activity.dateDeadline).toBe(todo.dateDeadline);
    expect(todo.description).toBe(input.note);
  });
});

describe('create_todo_activity notification (wizard :31-38)', () => {
  test('returns the success client action', () => {
    expect(buildTodoActivityNotification('Your to-do has been added.')).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: { type: 'success', message: 'Your to-do has been added.' },
    });
  });
});
