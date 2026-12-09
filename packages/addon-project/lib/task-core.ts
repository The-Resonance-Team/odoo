// Pure ports of the project.task core computes.
// Source: odoo-old/addons/project/models/project_task.py
//   _compute_project_id         :365-372
//   _compute_display_in_project :375-379
//   _compute_display_name       :389-395
//   _compute_state              :398-411
//   _compute_is_closed          :414-416
//   _compute_personal_stage_id  :462-467
// Recordsets, the `remove_to_compute` cache invalidation, searches and field
// assignment stay in the caller; these functions only decide the values.

import { isClosedTaskState } from './task-states';

export interface TaskProjectIdInput {
  /** Current `project_id`. */
  readonly projectId: number | null;
  readonly parentId: number | null;
  /** `parent_id.project_id`. */
  readonly parentProjectId: number | null;
  readonly displayInProject: boolean;
  readonly isTemplate: boolean;
}

/**
 * `_compute_project_id` (project_task.py:365-372): a sub-task hidden from its
 * project follows its parent's project, unless the parent is private and the
 * task is not a template. The `remove_to_compute` cache invalidation (`:366`)
 * is the caller's.
 */
export function computeTaskProjectId(input: TaskProjectIdInput): number | null {
  if (
    !input.displayInProject &&
    input.parentId !== null &&
    input.parentProjectId !== input.projectId
  ) {
    if (input.parentProjectId === null && !input.isTemplate) {
      return input.projectId;
    }
    return input.parentProjectId;
  }
  return input.projectId;
}

export interface TaskDisplayInProjectInput {
  readonly projectId: number | null;
  readonly parentId: number | null;
  /** `parent_id.project_id`. */
  readonly parentProjectId: number | null;
}

/**
 * `_compute_display_in_project` (project_task.py:375-379): a task with no
 * project, no parent, or a different project than its parent is displayed.
 */
export function computeTaskDisplayInProject(input: TaskDisplayInProjectInput): boolean {
  return (
    input.projectId === null || input.parentId === null || input.projectId !== input.parentProjectId
  );
}

export interface TaskDisplayNameInput {
  /** The base `_compute_display_name` result (usually `name`). */
  readonly baseDisplayName: string;
  readonly name: string;
  readonly projectId: number | null;
  /** `project_id.sudo().name`. */
  readonly projectName: string;
  /** `env.context['formatted_display_name']`. */
  readonly formattedDisplayName: boolean;
  /** `env.context['show_muted_project']`. */
  readonly showMutedProject: boolean;
}

/**
 * `_compute_display_name` (project_task.py:389-395): only when both context
 * flags are set does a task with a project show `name \t --project--`; the
 * base display name is kept otherwise.
 */
export function computeTaskDisplayName(input: TaskDisplayNameInput): string {
  if (!input.formattedDisplayName || !input.showMutedProject) return input.baseDisplayName;
  if (input.projectId === null) return input.baseDisplayName;
  return `${input.name} \t --${input.projectName}--`;
}

export interface TaskStateInput {
  readonly state: string;
  readonly allowTaskDependencies: boolean;
  /** `depend_on_ids.state`, in record order. */
  readonly dependOnStates: readonly string[];
}

/**
 * `_compute_state` (project_task.py:398-411): an open task blocked by an open
 * dependency waits; a waiting task without blocking dependencies goes back to
 * in progress. A closed task is never moved to waiting. The stage-driven
 * state machine is out of scope.
 */
export function computeTaskState(input: TaskStateInput): string {
  const hasOpenDependency =
    input.allowTaskDependencies && input.dependOnStates.some((state) => !isClosedTaskState(state));
  if (hasOpenDependency) {
    return isClosedTaskState(input.state) ? input.state : '04_waiting_normal';
  }
  if (input.state === '04_waiting_normal') return '01_in_progress';
  return input.state;
}

/**
 * `_compute_is_closed` (project_task.py:414-416): the closed states are the
 * `CLOSED_STATES` keys, `1_done` and `1_canceled`.
 */
export function computeTaskIsClosed(state: string): boolean {
  return isClosedTaskState(state);
}

export interface PersonalStageCandidate {
  readonly taskId: number;
  readonly personalStageId: number;
}

/**
 * `_compute_personal_stage_id` (project_task.py:462-467): every task starts
 * with no personal stage; each personal-stage record found for the user is
 * assigned to its task (the last one wins). The `project.task.stage.personal`
 * search (`user_id = uid`, `task_id in ids`) is the caller's.
 */
export function computeTaskPersonalStageId(
  taskId: number,
  personalStages: readonly PersonalStageCandidate[],
): number | null {
  let personalStageId: number | null = null;
  for (const personalStage of personalStages) {
    if (personalStage.taskId === taskId) personalStageId = personalStage.personalStageId;
  }
  return personalStageId;
}
