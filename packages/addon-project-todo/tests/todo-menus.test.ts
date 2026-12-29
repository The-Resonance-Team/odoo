import { describe, expect, test } from 'bun:test';

import {
  filterTodoFormActionMenu,
  filterTodoListActionMenu,
  TODO_FORM_ACTION_KEYS,
  TODO_FORM_COG_MENU_KEYS,
  TODO_LIST_ACTION_KEYS,
} from '../index';
import type { TodoActionMenuItems } from '../index';

// Odoo 20 source: odoo-old/addons/project_todo/static/src/views/
// todo_form/todo_form_controller.js (:45-69),
// todo_form/todo_form_cog_menu.js (:4-6),
// todo_list/todo_list_controller.js (:4-12) and their static tests.

const menu: TodoActionMenuItems = {
  action: [
    { key: 'archive' },
    { key: 'export' },
    { key: 'duplicate' },
    { key: 'delete' },
    { key: 'openHistoryDialog' },
    { key: 'unarchive' },
    { key: 'other' },
  ],
  print: [{ key: 'print' }],
  otherSection: true,
};

describe('filterTodoFormActionMenu (todo_form_controller.js:45-69)', () => {
  test('keeps only the form action keys and drops print', () => {
    const result = filterTodoFormActionMenu(menu, {
      projectAccess: false,
      projectId: 1n,
      convertLabel: 'Convert to Task',
    });
    expect(result.action.map((action) => action.key)).toEqual([
      'archive',
      'duplicate',
      'delete',
      'openHistoryDialog',
      'unarchive',
    ]);
    expect(result.print).toEqual([]);
    expect(result.otherSection).toBe(true);
  });

  test('a project user on a to-do without project gets Convert to Task', () => {
    // :51 if (this.projectAccess && !this.model.root.data.project_id).
    const result = filterTodoFormActionMenu(menu, {
      projectAccess: true,
      projectId: null,
      convertLabel: 'Convert to Task',
    });
    expect(result.action.at(-1)).toEqual({ description: 'Convert to Task' });
  });

  test('no access or a project keeps Convert to Task out', () => {
    expect(
      filterTodoFormActionMenu(menu, {
        projectAccess: false,
        projectId: null,
        convertLabel: 'Convert to Task',
      }).action,
    ).not.toContainEqual({ description: 'Convert to Task' });
    expect(
      filterTodoFormActionMenu(menu, {
        projectAccess: true,
        projectId: 2n,
        convertLabel: 'Convert to Task',
      }).action,
    ).not.toContainEqual({ description: 'Convert to Task' });
  });

  test('a menu without actions yields an empty action list', () => {
    expect(
      filterTodoFormActionMenu(
        {},
        {
          projectAccess: false,
          projectId: null,
          convertLabel: 'Convert to Task',
        },
      ),
    ).toEqual({ action: [], print: [] });
  });

  test('the input menu is not mutated', () => {
    // Odoo mutates menuItems; the port returns copies.
    filterTodoFormActionMenu(menu, {
      projectAccess: true,
      projectId: null,
      convertLabel: 'Convert to Task',
    });
    expect(menu.action).toHaveLength(7);
    expect(menu.action?.[0].key).toBe('archive');
    expect(menu.print).toEqual([{ key: 'print' }]);
  });
});

describe('filterTodoListActionMenu (todo_list_controller.js:4-12)', () => {
  test('keeps export, archive, unarchive, duplicate and delete and drops print', () => {
    const result = filterTodoListActionMenu(menu);
    expect(result.action.map((action) => action.key)).toEqual([
      'archive',
      'export',
      'duplicate',
      'delete',
      'unarchive',
    ]);
    expect(result.print).toEqual([]);
  });

  test('a menu without actions yields an empty action list', () => {
    expect(filterTodoListActionMenu({})).toEqual({ action: [], print: [] });
  });
});

describe('action key lists', () => {
  test('match the source lists', () => {
    expect(TODO_FORM_ACTION_KEYS).toEqual([
      'archive',
      'unarchive',
      'duplicate',
      'delete',
      'openHistoryDialog',
    ]);
    expect(TODO_LIST_ACTION_KEYS).toEqual([
      'export',
      'archive',
      'unarchive',
      'duplicate',
      'delete',
    ]);
  });

  test('the form cog menu exposes no registry items', () => {
    // todo_form_cog_menu.js:4-6 returns [].
    expect(TODO_FORM_COG_MENU_KEYS).toEqual([]);
  });
});
