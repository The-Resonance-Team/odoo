import { describe, expect, test } from 'bun:test';

import {
  computeHistoryRestoreValues,
  getTodoHistoryMetadata,
  hasTodoHistory,
  planTodoHistoryDialog,
  TODO_HISTORY_ACTION,
  TODO_HISTORY_FIELD,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_todo/static/src/views/todo_form/
// todo_form_controller.js (openHistoryDialog :71-111).

const planInput = {
  historyMetadataByField: { description: { versions: 2 } },
  recordId: 12n,
  recordModel: 'project.task',
  title: 'To-do History',
  noContentHelper: '<span>The To-do description was empty at the time.</span>',
  missingMessage: 'The To-do description lacks any past content.',
};

describe('history metadata (todo_form_controller.js:73-75)', () => {
  test('reads the description metadata', () => {
    expect(TODO_HISTORY_FIELD).toBe('description');
    expect(getTodoHistoryMetadata({ description: { versions: 2 } })).toEqual({ versions: 2 });
    expect(getTodoHistoryMetadata({ name: { versions: 1 } })).toBeUndefined();
    expect(getTodoHistoryMetadata(null)).toBeUndefined();
  });

  test('the added menu action keeps its sequence and icon', () => {
    // getStaticActionMenuItems (:36-41).
    expect(TODO_HISTORY_ACTION).toEqual({
      key: 'openHistoryDialog',
      sequence: 50,
      icon: 'history',
    });
  });

  test('history exists only when the metadata is truthy', () => {
    expect(hasTodoHistory({ description: { versions: 2 } })).toBe(true);
    expect(hasTodoHistory({ description: null })).toBe(false);
    expect(hasTodoHistory({})).toBe(false);
    expect(hasTodoHistory(undefined)).toBe(false);
  });
});

describe('planTodoHistoryDialog (todo_form_controller.js:71-111)', () => {
  test('without metadata it notifies and stops', () => {
    // :75-82.
    expect(planTodoHistoryDialog({ ...planInput, historyMetadataByField: {} })).toEqual({
      kind: 'notification',
      message: planInput.missingMessage,
    });
  });

  test('with metadata it describes the history dialog', () => {
    // :84-95.
    expect(planTodoHistoryDialog(planInput)).toEqual({
      kind: 'dialog',
      dialog: {
        title: 'To-do History',
        noContentHelper: planInput.noContentHelper,
        recordId: 12n,
        recordModel: 'project.task',
        versionedFieldName: 'description',
        historyMetadata: { versions: 2 },
      },
    });
  });

  test('a custom versioned field is respected', () => {
    const plan = planTodoHistoryDialog({
      ...planInput,
      fieldName: 'name',
      historyMetadataByField: { name: { versions: 1 } },
    });
    expect(plan.kind).toBe('dialog');
    if (plan.kind === 'dialog') {
      expect(plan.dialog.versionedFieldName).toBe('name');
    }
  });

  test('the restore values update the versioned field', () => {
    // :101-104 restoredData[versionedFieldName] = html.
    expect(computeHistoryRestoreValues('<p>old</p>')).toEqual({
      description: '<p>old</p>',
    });
    expect(computeHistoryRestoreValues('<p>x</p>', 'name')).toEqual({ name: '<p>x</p>' });
  });
});
