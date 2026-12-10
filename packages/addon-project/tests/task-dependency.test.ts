import { describe, expect, test } from 'bun:test';

import {
  computeAllowTaskDependencies,
  computeDependOnCounts,
  computeDependentTasksCount,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_task.py.
//   _compute_allow_task_dependencies :535-537
//   _compute_depend_on_count         :563-584
//   _compute_dependent_tasks_count   :587-600

describe('computeAllowTaskDependencies', () => {
  test('a task in a project follows the project setting', () => {
    expect(
      computeAllowTaskDependencies({
        projectId: 1,
        projectAllowTaskDependencies: false,
        isTemplate: true,
      }),
    ).toBe(false);
    expect(
      computeAllowTaskDependencies({
        projectId: 1,
        projectAllowTaskDependencies: true,
        isTemplate: false,
      }),
    ).toBe(true);
  });

  test('a private task allows dependencies only when it is a template', () => {
    expect(
      computeAllowTaskDependencies({
        projectId: null,
        projectAllowTaskDependencies: true,
        isTemplate: true,
      }),
    ).toBe(true);
    expect(
      computeAllowTaskDependencies({
        projectId: null,
        projectAllowTaskDependencies: true,
        isTemplate: false,
      }),
    ).toBe(false);
  });
});

describe('computeDependOnCounts', () => {
  const grouped = new Map([
    [7, { dependOnCount: 3, closedDependOnCount: 1 }],
    [8, { dependOnCount: 1, closedDependOnCount: 1 }],
  ]);
  const base = {
    allowTaskDependencies: true,
    anyPersisted: true,
    id: 7,
    originId: null as number | null,
    dependOnStates: [] as string[],
    groupedByTaskId: grouped,
  };

  test('a saved task takes its grouped counts', () => {
    expect(computeDependOnCounts(base)).toEqual({ dependOnCount: 3, closedDependOnCount: 1 });
  });

  test('a saved task takes the counts keyed by origin id', () => {
    expect(computeDependOnCounts({ ...base, id: 99, originId: 7 })).toEqual({
      dependOnCount: 3,
      closedDependOnCount: 1,
    });
  });

  test('a saved task without grouped counts has none', () => {
    expect(computeDependOnCounts({ ...base, id: 42 })).toEqual({
      dependOnCount: 0,
      closedDependOnCount: 0,
    });
  });

  test('a saved task that does not allow dependencies has none', () => {
    expect(computeDependOnCounts({ ...base, allowTaskDependencies: false })).toEqual({
      dependOnCount: 0,
      closedDependOnCount: 0,
    });
  });

  test('an unsaved task counts its in-memory dependencies', () => {
    expect(
      computeDependOnCounts({
        ...base,
        anyPersisted: false,
        dependOnStates: ['01_in_progress', '1_done', '1_canceled'],
      }),
    ).toEqual({ dependOnCount: 3, closedDependOnCount: 2 });
  });

  test('an unsaved task counts them even when it does not allow dependencies', () => {
    expect(
      computeDependOnCounts({
        ...base,
        anyPersisted: false,
        allowTaskDependencies: false,
        dependOnStates: ['01_in_progress', '1_done'],
      }),
    ).toEqual({ dependOnCount: 2, closedDependOnCount: 1 });
  });
});

describe('computeDependentTasksCount', () => {
  const grouped = new Map([
    [7, 4],
    [8, 2],
  ]);

  test('a task that allows dependencies takes its grouped count', () => {
    expect(
      computeDependentTasksCount({ allowTaskDependencies: true, id: 7, groupedByTaskId: grouped }),
    ).toBe(4);
  });

  test('a task without grouped dependents counts 0', () => {
    expect(
      computeDependentTasksCount({ allowTaskDependencies: true, id: 9, groupedByTaskId: grouped }),
    ).toBe(0);
  });

  test('a task that does not allow dependencies counts 0', () => {
    expect(
      computeDependentTasksCount({
        allowTaskDependencies: false,
        id: 7,
        groupedByTaskId: grouped,
      }),
    ).toBe(0);
  });
});
