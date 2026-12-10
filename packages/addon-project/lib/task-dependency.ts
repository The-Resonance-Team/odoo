// Pure ports of the project.task dependency computes.
// Source: odoo-old/addons/project/models/project_task.py
//   _compute_allow_task_dependencies :535-537
//   _compute_depend_on_count         :563-584
//   _compute_dependent_tasks_count   :587-600
// `_read_group` results are inputs; searches, grouping and field assignment
// stay in the caller.

import { isClosedTaskState } from './task-states';

export interface AllowTaskDependenciesInput {
  readonly projectId: number | null;
  /** `project_id.allow_task_dependencies`. */
  readonly projectAllowTaskDependencies: boolean;
  readonly isTemplate: boolean;
}

/**
 * `_compute_allow_task_dependencies` (project_task.py:535-537): a task in a
 * project follows the project setting; a private task is allowed only when it
 * is a template.
 */
export function computeAllowTaskDependencies(input: AllowTaskDependenciesInput): boolean {
  return input.projectId !== null ? input.projectAllowTaskDependencies : input.isTemplate;
}

export interface DependOnCounts {
  readonly dependOnCount: number;
  readonly closedDependOnCount: number;
}

export interface DependOnCountsInput {
  readonly allowTaskDependencies: boolean;
  /** `bool(self._ids)`: true when any record of the batch exists in the database. */
  readonly anyPersisted: boolean;
  readonly id: number;
  /** `task._origin.id`; null for a new record. */
  readonly originId: number | null;
  /** `depend_on_ids.state`, in record order; used on unsaved records. */
  readonly dependOnStates: readonly string[];
  /**
   * `_read_group([('dependent_ids', 'in', ids)], ['dependent_ids'],
   * ['state:array_agg', '__count'])`, keyed by dependent_on id.
   */
  readonly groupedByTaskId: ReadonlyMap<number, DependOnCounts>;
}

function zeroCounts(): DependOnCounts {
  return { dependOnCount: 0, closedDependOnCount: 0 };
}

/**
 * `_compute_depend_on_count` (project_task.py:563-584): a task that does not
 * allow dependencies counts none. Unsaved records are counted from their
 * in-memory dependencies, even when they do not allow them (`:568-572`);
 * saved records take the grouped counts keyed by origin or id.
 */
export function computeDependOnCounts(input: DependOnCountsInput): DependOnCounts {
  if (!input.anyPersisted) {
    return {
      dependOnCount: input.dependOnStates.length,
      closedDependOnCount: input.dependOnStates.filter(isClosedTaskState).length,
    };
  }
  if (!input.allowTaskDependencies) return zeroCounts();
  return input.groupedByTaskId.get(input.originId ?? input.id) ?? zeroCounts();
}

export interface DependentTasksCountInput {
  readonly allowTaskDependencies: boolean;
  readonly id: number;
  /**
   * `_read_group([('depend_on_ids', 'in', ids), ('is_closed', '=', False)],
   * ['depend_on_ids'], ['__count'])`, keyed by depend_on id.
   */
  readonly groupedByTaskId: ReadonlyMap<number, number>;
}

/**
 * `_compute_dependent_tasks_count` (project_task.py:587-600): only a task
 * that allows dependencies gets the number of open tasks depending on it;
 * every other task is 0.
 */
export function computeDependentTasksCount(input: DependentTasksCountInput): number {
  if (!input.allowTaskDependencies) return 0;
  return input.groupedByTaskId.get(input.id) ?? 0;
}
