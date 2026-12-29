import { describe, expect, test } from 'bun:test';

import {
  buildTodoWizardCreateValues,
  buildTodoWizardDialog,
  isTodoActivityGroup,
  selectAvailableViews,
  shouldLoadTodoViews,
  TODO_ACTIVITY_COMMAND,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_todo/static/src/core/web/
// activity_menu_patch.js (:13-67) and static/tests/
// todo_activity_wizard_view.test.js.

describe('command palette entry (:13-24)', () => {
  test('registers Add a To-Do with its hotkey', () => {
    expect(TODO_ACTIVITY_COMMAND).toEqual({
      name: 'Add a To-Do',
      category: 'activity',
      hotkey: 'alt+shift+t',
      global: true,
    });
  });
});

describe('createActivityTodo (:27-38)', () => {
  test('creates the wizard for the current user', () => {
    expect(buildTodoWizardCreateValues(3n)).toEqual({ user_id: 3n });
  });

  test('opens the wizard in a medium form dialog', () => {
    expect(buildTodoWizardDialog(9n, 'Add a To-Do')).toEqual({
      title: 'Add a To-Do',
      resModel: 'mail.activity.todo.create',
      resId: 9n,
      preventCreate: true,
      size: 'md',
    });
  });
});

describe('availableViews and view loading (:40-67)', () => {
  test('a To-Do group is the one flagged is_todo', () => {
    expect(isTodoActivityGroup({ is_todo: true })).toBe(true);
    expect(isTodoActivityGroup({ is_todo: false })).toBe(false);
    expect(isTodoActivityGroup({})).toBe(false);
  });

  test('To-Do groups load their views before acting', () => {
    expect(shouldLoadTodoViews({ is_todo: true })).toBe(true);
    expect(shouldLoadTodoViews({ is_todo: false })).toBe(false);
  });

  test('To-Do groups use the loaded views, others the base views', () => {
    const todoViews = [[1n, 'kanban']];
    const baseViews = [[2n, 'list']];
    expect(selectAvailableViews({ is_todo: true }, todoViews, baseViews)).toBe(todoViews);
    expect(selectAvailableViews({ is_todo: false }, todoViews, baseViews)).toBe(baseViews);
  });
});
