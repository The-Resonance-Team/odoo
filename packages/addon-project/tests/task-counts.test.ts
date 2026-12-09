import { describe, expect, test } from 'bun:test';

import {
  CLOSED_TASK_STATES,
  computeClosedTaskCount,
  computeOpenTaskCount,
  computeTaskCount,
  getOpenTaskStates,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_project.py:38-62
// (__compute_task_count, _compute_task_count, _compute_open_task_count,
// _compute_closed_task_count) and project_task.py:83-86 (CLOSED_STATES),
// :434-436 (OPEN_STATES).

const ALL_STATES = [
  '01_in_progress',
  '02_changes_requested',
  '03_approved',
  '1_done',
  '1_canceled',
  '04_waiting_normal',
];

const pigs = { id: 1n, active: true };
const goats = { id: 2n, active: true };

const tasks = [
  { projectId: 1n, state: '01_in_progress', hasTemplateAncestor: false, active: true },
  { projectId: 1n, state: '1_done', hasTemplateAncestor: false, active: true },
  { projectId: 1n, state: '1_canceled', hasTemplateAncestor: false, active: true },
  { projectId: 1n, state: '01_in_progress', hasTemplateAncestor: false, active: false },
  { projectId: 1n, state: '01_in_progress', hasTemplateAncestor: true, active: true },
  { projectId: 2n, state: '02_changes_requested', hasTemplateAncestor: false, active: true },
  { projectId: 9n, state: '01_in_progress', hasTemplateAncestor: false, active: true },
];

describe('getOpenTaskStates (project_task.py:434-436)', () => {
  test('open states are every state outside CLOSED_STATES', () => {
    expect(getOpenTaskStates(ALL_STATES)).toEqual([
      '01_in_progress',
      '02_changes_requested',
      '03_approved',
      '04_waiting_normal',
    ]);
  });

  test('the closed states are the CLOSED_STATES keys', () => {
    expect([...CLOSED_TASK_STATES]).toEqual(['1_done', '1_canceled']);
  });
});

describe('computeTaskCount (project_project.py:38-51)', () => {
  test('counts active tasks per project, excluding template descendants', () => {
    // project_subtasks.py:224-252: an archived task is not counted for an
    // active project; task_templates.py:245-250: template children are skipped.
    const counts = computeTaskCount({ projects: [pigs, goats], tasks });
    expect(counts).toEqual(
      new Map([
        [1n, 3],
        [2n, 1],
      ]),
    );
  });

  test('a project without tasks counts zero', () => {
    expect(computeTaskCount({ projects: [{ id: 3n, active: true }], tasks })).toEqual(
      new Map([[3n, 0]]),
    );
  });

  test('archived tasks are counted when every project is archived', () => {
    // :44 active_test=any(project.active ...) is False for an all-archived batch.
    const archived = { id: 1n, active: false };
    const counts = computeTaskCount({
      projects: [archived],
      tasks: [
        { projectId: 1n, state: '01_in_progress', hasTemplateAncestor: false, active: false },
      ],
    });
    expect(counts.get(1n)).toBe(1);
  });

  test('tasks of other projects are ignored', () => {
    expect(computeTaskCount({ projects: [goats], tasks }).get(2n)).toBe(1);
  });
});

describe('computeOpenTaskCount (project_project.py:53-57)', () => {
  test('counts only tasks in OPEN_STATES', () => {
    const counts = computeOpenTaskCount(
      { projects: [pigs, goats], tasks },
      getOpenTaskStates(ALL_STATES),
    );
    expect(counts).toEqual(
      new Map([
        [1n, 1],
        [2n, 1],
      ]),
    );
  });
});

describe('computeClosedTaskCount (project_project.py:59-62)', () => {
  test('counts only tasks in CLOSED_STATES', () => {
    const counts = computeClosedTaskCount({ projects: [pigs, goats], tasks });
    expect(counts).toEqual(
      new Map([
        [1n, 2],
        [2n, 0],
      ]),
    );
  });
});
