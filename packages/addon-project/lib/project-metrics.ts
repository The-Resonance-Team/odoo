// Pure ports of Odoo 20 project.project small computes.
// Source: odoo-old/addons/project/models/project_project.py
//   _compute_last_update_status      :378-381
//   _compute_last_update_color       :383-386
//   _compute_collaborator_count      :443-453
//   _compute_access_instruction_message :455-465
//   _compute_total_update_ids        :467-477
//   _compute_show_ratings            :479-488
//   _compute_task_completion_percentage :1272-1274
// and odoo-old/addons/project/models/project_update.py STATUS_COLOR :9-18.
// `_read_group` and searches stay in the caller: these functions only decide
// the resulting values from already-read rows.

/** `STATUS_COLOR` (project_update.py:9-18); the False key is the grey default. */
export const STATUS_COLOR = {
  on_track: 20,
  at_risk: 22,
  off_track: 23,
  on_hold: 21,
  done: 24,
  to_define: 0,
} as const;

/**
 * `_compute_last_update_status` (project_project.py:378-381): the last update
 * status, or `to_define` when there is no update.
 */
export function computeLastUpdateStatus(status: string | null): string {
  return status ?? 'to_define';
}

/**
 * `_compute_last_update_color` (project_project.py:383-386): the status color
 * index; an unknown status gets the grey 0 of the `False` key.
 */
export function computeLastUpdateColor(status: string | null): number {
  if (status !== null && status in STATUS_COLOR) {
    return STATUS_COLOR[status as keyof typeof STATUS_COLOR];
  }
  return STATUS_COLOR.to_define;
}

/**
 * `_compute_task_completion_percentage` (project_project.py:1272-1274):
 * `task_count and closed / task_count`; Python returns the integer 0 (not
 * 0/0) when there is no task.
 */
export function computeTaskCompletionPercentage(
  taskCount: number,
  closedTaskCount: number,
): number {
  return taskCount === 0 ? 0 : closedTaskCount / taskCount;
}

export interface UpdateCountInput {
  readonly projectIds: readonly bigint[];
  readonly updates: readonly { readonly projectId: bigint }[];
}

/**
 * `_compute_total_update_ids` (project_project.py:467-477): updates per
 * project, 0 for a project without updates.
 */
export function computeUpdateCounts(input: UpdateCountInput): Map<bigint, number> {
  const counts = new Map<bigint, number>(input.projectIds.map((id) => [id, 0]));
  for (const update of input.updates) {
    const current = counts.get(update.projectId);
    if (current !== undefined) {
      counts.set(update.projectId, current + 1);
    }
  }
  return counts;
}

export interface RatingTaskType {
  readonly projectIds: readonly bigint[];
  readonly ratingActive: boolean;
}

/**
 * `_compute_show_ratings` (project_project.py:479-488): a project shows
 * ratings when one of its task types has `rating_active`. Odoo searches the
 * active types linked to the projects and collects their projects; the port
 * returns the set of projects that have at least one such type.
 */
export function computeShowRatings(
  projectIds: readonly bigint[],
  taskTypes: readonly RatingTaskType[],
): Set<bigint> {
  const known = new Set(projectIds);
  const shown = new Set<bigint>();
  for (const taskType of taskTypes) {
    if (!taskType.ratingActive) {
      continue;
    }
    for (const projectId of taskType.projectIds) {
      if (known.has(projectId)) {
        shown.add(projectId);
      }
    }
  }
  return shown;
}

export interface CollaboratorCountInput {
  readonly projects: readonly { readonly id: bigint; readonly privacyVisibility: string }[];
  readonly collaborators: readonly { readonly projectId: bigint }[];
}

/**
 * `_compute_collaborator_count` (project_project.py:443-453): only projects
 * shared with invited or portal users count their collaborators.
 */
export function computeCollaboratorCount(input: CollaboratorCountInput): Map<bigint, number> {
  const shared = new Set(
    input.projects
      .filter(
        (project) =>
          project.privacyVisibility === 'invited_users' || project.privacyVisibility === 'portal',
      )
      .map((project) => project.id),
  );
  const counts = new Map<bigint, number>(input.projects.map((project) => [project.id, 0]));
  for (const collaborator of input.collaborators) {
    const current = counts.get(collaborator.projectId);
    if (current !== undefined && shared.has(collaborator.projectId)) {
      counts.set(collaborator.projectId, current + 1);
    }
  }
  return counts;
}

/**
 * `_compute_access_instruction_message` (project_project.py:455-465): the
 * English message per visibility; other visibilities get the empty string.
 * Odoo translates them; translations are not ported.
 */
export function computeAccessInstructionMessage(privacyVisibility: string): string {
  switch (privacyVisibility) {
    case 'portal':
      return 'All internal users have access to the project. Invite portal users as collaborators to give them access. They can also access tasks they follow.';
    case 'followers':
      return 'Add internal users as team members to give them access to the project. They can also access tasks they follow.';
    case 'invited_users':
      return 'Add internal users as team members and invite portal users as collaborators to give them access to the project. They can also access tasks they follow.';
    default:
      return '';
  }
}
