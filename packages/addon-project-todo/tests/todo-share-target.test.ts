import { describe, expect, test } from 'bun:test';

import {
  computeTodoShareTargetContext,
  computeTodoShareTargetState,
  TODO_SHARE_TARGET,
  TODO_SHARE_TARGET_FORM_VIEW_REF,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_todo/static/src/webclient/
// share_target/todo_share_target_item.js (:6-26).

describe('share target metadata (:7-9, :26)', () => {
  test('registers the To-Do item with sequence 6', () => {
    expect(TODO_SHARE_TARGET).toEqual({
      name: 'To-Do',
      sequence: 6,
      registryCategory: 'share_target_items',
      registryKey: 'todo_project',
    });
  });
});

describe('defaultState (:11-16)', () => {
  test('inherits the project state and forces default_project_id false', () => {
    const parent = { default_project_id: 4n, other: 'x' };
    expect(computeTodoShareTargetState(parent)).toEqual({
      default_project_id: false,
      other: 'x',
    });
  });

  test('the parent state is not mutated', () => {
    const parent = { default_project_id: 4n };
    computeTodoShareTargetState(parent);
    expect(parent.default_project_id).toBe(4n);
  });
});

describe('context (:20-25)', () => {
  test('inherits the project context and points at the To-Do form view', () => {
    expect(computeTodoShareTargetContext({ active_id: 7n })).toEqual({
      active_id: 7n,
      form_view_ref: 'project_todo.project_task_view_todo_form',
    });
    expect(TODO_SHARE_TARGET_FORM_VIEW_REF).toBe('project_todo.project_task_view_todo_form');
  });

  test('the parent context is not mutated', () => {
    const parent = { active_id: 7n };
    computeTodoShareTargetContext(parent);
    expect(parent).toEqual({ active_id: 7n });
  });
});
