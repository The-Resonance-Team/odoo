// Pure ports of the project_todo res.users activity-group split.
// Source: odoo-old/addons/project_todo/models/res_users.py
// (pinned 67611077d3ee): _get_activity_groups :10-54.

export type TodoActivityState = 'overdue' | 'today' | 'planned' | 'done';

export interface TodoActivity {
  readonly id: bigint;
  /** mail.activity.res_id: the project.task id. */
  readonly resId: bigint;
  /** mail.activity.state, when the caller has computed it. */
  readonly state?: TodoActivityState | null;
}

/** One systray group as produced by the base mail formatter. */
export interface TodoActivityGroup {
  readonly model: string;
  readonly activityIds: readonly bigint[];
  readonly [key: string]: unknown;
}

export interface TodoActivitySplitInput {
  readonly groups: readonly TodoActivityGroup[];
  readonly activities: readonly TodoActivity[];
  /** Odoo bool(task.project_id) for the activity's task. */
  readonly taskHasProject: (taskId: bigint) => boolean;
}

export interface TodoActivitySplit {
  /** The input groups with the single project.task group removed, if any. */
  readonly groups: readonly TodoActivityGroup[];
  /** Activity ids whose task has no project, in input order. */
  readonly todoActivityIds: readonly bigint[];
  /** Activity ids whose task has a project, in input order. */
  readonly taskActivityIds: readonly bigint[];
}

/**
 * _get_activity_groups (:19-34): find the one project.task group, remove it,
 * and divide its activities by whether the task has a project. Odoo's
 * grouped() keeps each bucket in activity order; an empty bucket yields no
 * group. The per-record most-urgent selection and the base formatter are the
 * caller's.
 */
export function splitTodoActivities(input: TodoActivitySplitInput): TodoActivitySplit {
  const taskGroup = input.groups.find((group) => group.model === 'project.task');
  if (!taskGroup) {
    return { groups: input.groups, todoActivityIds: [], taskActivityIds: [] };
  }
  const taskIndex = input.groups.indexOf(taskGroup);
  const groups = [...input.groups.slice(0, taskIndex), ...input.groups.slice(taskIndex + 1)];
  const activityById = new Map(input.activities.map((activity) => [activity.id, activity]));
  const todoActivityIds: bigint[] = [];
  const taskActivityIds: bigint[] = [];
  for (const activityId of taskGroup.activityIds) {
    const activity = activityById.get(activityId);
    if (!activity) {
      continue;
    }
    if (input.taskHasProject(activity.resId)) {
      taskActivityIds.push(activityId);
    } else {
      todoActivityIds.push(activityId);
    }
  }
  return { groups, todoActivityIds, taskActivityIds };
}

export interface TodoActivityGroupDescriptor {
  readonly isTodo: boolean;
  /** Name override; null keeps the base formatter's name ("Task"). */
  readonly name: string | null;
  /** Module whose icon replaces the base icon; null keeps it. */
  readonly iconModule: string | null;
  readonly domain: readonly (readonly [string, string, unknown])[];
}

/**
 * _get_activity_groups (:36-52): the To-Do group is renamed and gets the
 * project_todo icon; both groups restrict the domain to active records split
 * on project_id. The domain is a descriptor: the ORM evaluation is the
 * caller's.
 */
export function describeTodoActivityGroup(
  isTodo: boolean,
  todoLabel: string,
): TodoActivityGroupDescriptor {
  const domain: (readonly [string, string, unknown])[] = [
    ['active', 'in', [true, false]],
    ['project_id', isTodo ? '=' : '!=', false],
  ];
  return {
    isTodo,
    name: isTodo ? todoLabel : null,
    iconModule: isTodo ? 'project_todo' : null,
    domain,
  };
}
