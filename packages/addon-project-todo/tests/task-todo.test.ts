import { describe, expect, test } from 'bun:test';

import {
  applyTodoRecipientGroups,
  buildConvertToTaskAction,
  computeConvertedTaskCompanyId,
  computeTodoTaskName,
  resolveTodoViewIds,
  TODO_MAIN_VIEWS,
} from '../index';
import type { NotifyRecipientGroup } from '../index';

// Odoo 20 source: odoo-old/addons/project_todo/models/project_task.py.

describe('computeTodoTaskName (create, project_task.py:12-22)', () => {
  test('a value with a name, project or parent is left unchanged', () => {
    // :14 the three not vals.get(...) checks.
    expect(computeTodoTaskName({ name: 'Named' })).toBeNull();
    expect(computeTodoTaskName({ projectId: 5n })).toBeNull();
    expect(computeTodoTaskName({ parentId: 6n })).toBeNull();
    expect(computeTodoTaskName({ name: 'Named', projectId: 5n, parentId: 6n })).toBeNull();
  });

  test('no description gives the untitled label', () => {
    // :20-21.
    expect(computeTodoTaskName({})).toBe('Untitled to-do');
    expect(computeTodoTaskName({ untitledLabel: 'Tâche sans titre' })).toBe('Tâche sans titre');
  });

  test('the first plain-text line names the to-do', () => {
    // :17-18 trim, remove every '*', keep the text before the first newline.
    expect(computeTodoTaskName({ descriptionText: '  *Hello* world\nSecond line' })).toBe(
      'Hello world',
    );
    expect(computeTodoTaskName({ descriptionText: '**a**b**' })).toBe('ab');
  });

  test('a description that converts to no text keeps an empty name', () => {
    // Present-but-empty is not the same as absent: Odoo assigns ''.
    expect(computeTodoTaskName({ descriptionText: '' })).toBe('');
    expect(computeTodoTaskName({ descriptionText: '   ' })).toBe('');
  });

  test('a name of 100 code points is kept, 101 is cut to 97 plus dots', () => {
    // :19 (name[:97] + '...') if len(name) > 100 else name.
    expect(computeTodoTaskName({ descriptionText: 'a'.repeat(100) })).toBe('a'.repeat(100));
    expect(computeTodoTaskName({ descriptionText: 'a'.repeat(101) })).toBe(`${'a'.repeat(97)}...`);
  });

  test('the length counts code points, not UTF-16 units', () => {
    // Python len() on a str counts code points; JS length would count 2 per emoji.
    expect(computeTodoTaskName({ descriptionText: '😀'.repeat(100) })).toBe('😀'.repeat(100));
    expect(computeTodoTaskName({ descriptionText: '😀'.repeat(101) })).toBe(
      `${'😀'.repeat(97)}...`,
    );
  });
});

describe('action_convert_to_task (project_task.py:24-32)', () => {
  test('builds the task form window action', () => {
    expect(buildConvertToTaskAction(42n)).toEqual({
      view_mode: 'form',
      res_model: 'project.task',
      res_id: 42n,
      type: 'ir.actions.act_window',
    });
  });

  test('the converted to-do takes its project company, or none', () => {
    // :26 self.company_id = self.project_id.company_id.
    expect(computeConvertedTaskCompanyId(3n)).toBe(3n);
    expect(computeConvertedTaskCompanyId(null)).toBeNull();
  });
});

describe('get_todo_views_id (project_task.py:34-48)', () => {
  test('lists the five main views in source order', () => {
    // :42-48 kanban, list, form, calendar, activity.
    expect(TODO_MAIN_VIEWS.map((view) => view.viewType)).toEqual([
      'kanban',
      'list',
      'form',
      'calendar',
      'activity',
    ]);
    expect(TODO_MAIN_VIEWS[0].xmlid).toBe('project_todo.project_task_view_todo_kanban');
  });

  test('resolves each xmlid and keeps the (id, type) pair order', () => {
    const ids: Record<string, bigint> = {
      'project_todo.project_task_view_todo_kanban': 11n,
      'project_todo.project_task_view_todo_tree': 12n,
      'project_todo.project_task_view_todo_form': 13n,
      'project_todo.project_task_view_todo_calendar': 14n,
      'project_todo.project_task_view_todo_activity': 15n,
    };
    expect(resolveTodoViewIds((xmlid) => ids[xmlid])).toEqual([
      [11n, 'kanban'],
      [12n, 'list'],
      [13n, 'form'],
      [14n, 'calendar'],
      [15n, 'activity'],
    ]);
  });
});

describe('applyTodoRecipientGroups (_notify_get_recipients_groups, project_task.py:50-58)', () => {
  const groups: readonly NotifyRecipientGroup[] = [
    { name: 'customer', method: 'email', data: { has_button_access: true } },
    { name: 'portal', method: 'email', data: { has_button_access: true, extra: 1 } },
  ];

  test('a to-do without project hides the portal button', () => {
    // :53-56 the portal group_data has_button_access becomes false.
    const result = applyTodoRecipientGroups(groups, false);
    expect(result[1].data).toEqual({ has_button_access: false, extra: 1 });
    expect(result[0]).toBe(groups[0]);
  });

  test('a to-do with project keeps every group', () => {
    expect(applyTodoRecipientGroups(groups, true)).toBe(groups);
  });

  test('other groups and a missing portal group are untouched', () => {
    const withoutPortal: readonly NotifyRecipientGroup[] = [groups[0]];
    expect(applyTodoRecipientGroups(withoutPortal, false)).toEqual([groups[0]]);
    const customerOnly = applyTodoRecipientGroups(groups, false)[0];
    expect(customerOnly.data.has_button_access).toBe(true);
  });

  test('the input group data is not mutated', () => {
    applyTodoRecipientGroups(groups, false);
    expect(groups[1].data.has_button_access).toBe(true);
  });
});
