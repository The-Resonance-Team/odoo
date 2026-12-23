import { describe, expect, test } from 'bun:test';

import { describeTodoActivityGroup, splitTodoActivities } from '../index';
import type { TodoActivity, TodoActivityGroup, TodoActivityState } from '../index';

// Odoo 20 source: odoo-old/addons/project_todo/models/res_users.py
// (_get_activity_groups :10-54) and its test
// tests/test_mail_activity_systray_counter.py.

const groups: readonly TodoActivityGroup[] = [
  { model: 'mail.activity', activityIds: [90n], id: 1n },
  { model: 'project.task', activityIds: [1n, 2n, 3n, 4n], id: 2n },
  { model: 'res.partner', activityIds: [91n], id: 3n },
];

const activities: readonly TodoActivity[] = [
  { id: 1n, resId: 11n, state: 'overdue' },
  { id: 2n, resId: 12n, state: 'today' },
  { id: 3n, resId: 13n, state: 'planned' },
  { id: 4n, resId: 21n, state: 'overdue' },
];

describe('splitTodoActivities (_get_activity_groups, res_users.py:19-34)', () => {
  test('no project.task group leaves the groups unchanged', () => {
    // :21-23 next(...) is None and groups is returned.
    const input = [groups[0]];
    const result = splitTodoActivities({
      groups: input,
      activities,
      taskHasProject: () => false,
    });
    expect(result.groups).toBe(input);
    expect(result.todoActivityIds).toEqual([]);
    expect(result.taskActivityIds).toEqual([]);
  });

  test('splits the task activities by whether the task has a project', () => {
    // :29-34 grouped by bool(task.project_id), keeping activity order.
    const result = splitTodoActivities({
      groups,
      activities,
      taskHasProject: (taskId) => taskId === 21n,
    });
    expect(result.todoActivityIds).toEqual([1n, 2n, 3n]);
    expect(result.taskActivityIds).toEqual([4n]);
  });

  test('removes only the one project.task group and keeps the others in order', () => {
    // :24 groups.remove(task_group).
    const result = splitTodoActivities({
      groups,
      activities,
      taskHasProject: () => false,
    });
    expect(result.groups.map((group) => group.model)).toEqual(['mail.activity', 'res.partner']);
  });

  test('an empty bucket is an empty list, so no group is appended', () => {
    // :36 and :46 guard on a non-empty recordset.
    const result = splitTodoActivities({
      groups,
      activities: activities.filter((activity) => activity.id !== 4n),
      taskHasProject: () => true,
    });
    expect(result.todoActivityIds).toEqual([]);
    expect(result.taskActivityIds).toEqual([1n, 2n, 3n]);
  });

  test('an activity id missing from the input is skipped', () => {
    // The caller supplies the browsed activities; a missing one has no task.
    const result = splitTodoActivities({
      groups,
      activities: activities.slice(0, 1),
      taskHasProject: () => true,
    });
    expect(result.todoActivityIds).toEqual([]);
    expect(result.taskActivityIds).toEqual([1n]);
  });
});

describe('describeTodoActivityGroup (_get_activity_groups, res_users.py:36-52)', () => {
  test('the To-Do group is renamed, flagged and restricted to no project', () => {
    // :38-43.
    const descriptor = describeTodoActivityGroup(true, 'To-Do');
    expect(descriptor).toEqual({
      isTodo: true,
      name: 'To-Do',
      iconModule: 'project_todo',
      domain: [
        ['active', 'in', [true, false]],
        ['project_id', '=', false],
      ],
    });
  });

  test('the Task group keeps its base name and icon and requires a project', () => {
    // :48-51.
    const descriptor = describeTodoActivityGroup(false, 'To-Do');
    expect(descriptor).toEqual({
      isTodo: false,
      name: null,
      iconModule: null,
      domain: [
        ['active', 'in', [true, false]],
        ['project_id', '!=', false],
      ],
    });
  });
});

// The count lines of the base mail _format_activity_group
// (odoo-old/addons/mail/models/res_users.py:583-586), as a test fixture: they
// are mail base behavior, not project_todo behavior, but project_todo's own
// systray test asserts them on the split groups.
function countActivityStates(states: readonly (TodoActivityState | null | undefined)[]) {
  const counts = { overdueCount: 0, todayCount: 0, plannedCount: 0, totalCount: 0 };
  for (const state of states) {
    if (state === 'overdue') {
      counts.overdueCount += 1;
    } else if (state === 'today') {
      counts.todayCount += 1;
    } else if (state === 'planned') {
      counts.plannedCount += 1;
    }
  }
  counts.totalCount = counts.overdueCount + counts.todayCount;
  return counts;
}

describe('base activity counts used by the Odoo systray test', () => {
  test('counts overdue, today and planned; total is overdue plus today', () => {
    expect(countActivityStates(['overdue', 'overdue', 'today', 'planned', 'done', null])).toEqual({
      overdueCount: 2,
      todayCount: 1,
      plannedCount: 1,
      totalCount: 3,
    });
  });

  test('an empty list counts nothing', () => {
    expect(countActivityStates([])).toEqual({
      overdueCount: 0,
      todayCount: 0,
      plannedCount: 0,
      totalCount: 0,
    });
  });
});

describe('test_mail_activity_systray_counter port', () => {
  // Three records per side. The base _divide_activities_in_groups keeps only the
  // most urgent activity per record, so a record with two overdue activities and
  // a record with today plus planned arrive as one activity each: one overdue,
  // one today, one planned per group.
  const projectTaskIds = [11n, 12n, 13n];
  const todoTaskIds = [21n, 22n, 23n];
  const allActivities: TodoActivity[] = [
    { id: 1n, resId: 11n, state: 'overdue' },
    { id: 2n, resId: 12n, state: 'today' },
    { id: 4n, resId: 13n, state: 'planned' },
    { id: 5n, resId: 21n, state: 'overdue' },
    { id: 6n, resId: 22n, state: 'today' },
    { id: 8n, resId: 23n, state: 'planned' },
  ];
  const taskGroup: TodoActivityGroup = {
    model: 'project.task',
    activityIds: allActivities.map((activity) => activity.id),
  };
  const result = splitTodoActivities({
    groups: [taskGroup],
    activities: allActivities,
    taskHasProject: (taskId) => projectTaskIds.includes(taskId),
  });
  const statesFor = (ids: readonly bigint[]) =>
    ids.map((id) => allActivities.find((activity) => activity.id === id)?.state);

  test('both groups are created with the test counts', () => {
    // The Odoo test asserts overdue 1, today 1, planned 1, total 2 per group.
    const todoCounts = countActivityStates(statesFor(result.todoActivityIds));
    const taskCounts = countActivityStates(statesFor(result.taskActivityIds));
    expect(todoCounts).toEqual({
      overdueCount: 1,
      todayCount: 1,
      plannedCount: 1,
      totalCount: 2,
    });
    expect(taskCounts).toEqual({
      overdueCount: 1,
      todayCount: 1,
      plannedCount: 1,
      totalCount: 2,
    });
  });

  test('the To-Do bucket holds the todo task ids and the Task bucket the project ones', () => {
    expect(
      result.todoActivityIds.map(
        (id) => allActivities.find((activity) => activity.id === id)?.resId,
      ),
    ).toEqual(todoTaskIds);
    expect(
      result.taskActivityIds.map(
        (id) => allActivities.find((activity) => activity.id === id)?.resId,
      ),
    ).toEqual(projectTaskIds);
  });
});
