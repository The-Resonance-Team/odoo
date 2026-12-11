// Pure ports of the hr_timesheet project.task computes.
// Source: odoo-old/addons/hr_timesheet/models/project_task.py (pinned 20.0).
//   _check_project_root            :69-73
//   _compute_allow_timesheets      :81-84
//   _compute_effective_hours       :100-109
//   _compute_progress_hours        :114-123
//   _compute_remaining_hours_percentage :139-145
//   _compute_remaining_hours       :161-167
//   _compute_total_hours_spent     :169-172
//   _compute_subtask_effective_hours :174-177
// The `_read_group` calls, searches and field writes stay in the caller:
// these functions take the already-read values and decide one task's value.

import { pythonRound2 } from './timesheet-round';

/** A timesheet row already read from `account.analytic.line`. */
export interface TaskTimesheetLine {
  /** `task_id`; null when the line is not linked to a task. */
  readonly taskId: bigint | null;
  readonly unitAmount: number;
}

export interface TaskTimesheetTotals {
  readonly timesheetCount: number;
  readonly effectiveHours: number;
}

/**
 * `_compute_effective_hours` (project_task.py:100-109): a task's effective
 * hours are the sum of its timesheets' `unit_amount`. For saved records Odoo
 * replaces the sum with a `_read_group` sum; a task with no timesheet gets
 * 0.0 (:108).
 */
export function computeEffectiveHours(unitAmounts: readonly number[]): number {
  return unitAmounts.reduce((total, amount) => total + amount, 0);
}

/**
 * The grouped form of `_compute_effective_hours` (:102-108) plus the
 * `timesheet_ids` count: every requested task gets a value, defaulting to no
 * timesheet and 0 hours. Lines of tasks outside `taskIds` are ignored, as
 * the `task_id in self.ids` domain does (:111-112).
 */
export function computeTaskTimesheetTotals(
  taskIds: readonly bigint[],
  lines: readonly TaskTimesheetLine[],
): Map<bigint, TaskTimesheetTotals> {
  const totals = new Map<bigint, TaskTimesheetTotals>(
    taskIds.map((id) => [id, { timesheetCount: 0, effectiveHours: 0 }]),
  );
  for (const line of lines) {
    if (line.taskId === null) {
      continue;
    }
    const current = totals.get(line.taskId);
    if (!current) {
      continue;
    }
    totals.set(line.taskId, {
      timesheetCount: current.timesheetCount + 1,
      effectiveHours: current.effectiveHours + line.unitAmount,
    });
  }
  return totals;
}

export interface ProgressHours {
  readonly progress: number;
  readonly overtime: number;
}

/**
 * `_compute_progress_hours` (project_task.py:114-123): with positive
 * allocated hours, overtime is the positive excess of effective plus
 * sub-task hours over the allocation (:120) and progress is that total over
 * the allocation at 2 decimals (:121); without an allocation both are 0
 * (:122-123).
 */
export function computeProgressHours(
  effectiveHours: number,
  subtaskEffectiveHours: number,
  allocatedHours: number,
): ProgressHours {
  if (allocatedHours > 0) {
    const totalHours = effectiveHours + subtaskEffectiveHours;
    return {
      progress: pythonRound2(totalHours / allocatedHours),
      overtime: Math.max(totalHours - allocatedHours, 0),
    };
  }
  return { progress: 0, overtime: 0 };
}

export interface RemainingHoursInput {
  readonly allocatedHours: number;
  readonly effectiveHours: number;
  readonly subtaskEffectiveHours: number;
  /** `parent_id.allocated_hours`, or null when the task has no parent. */
  readonly parentAllocatedHours: number | null;
  readonly projectAllocatedHours: number;
}

/**
 * `_compute_remaining_hours` (project_task.py:161-167): without its own
 * allocation and without an allocation on the parent, or on the project when
 * there is no parent (:164), remaining is 0; otherwise it is the allocation
 * minus effective and sub-task hours (:167), which can be negative.
 *
 * The employee calendar is not part of this method: `effective_hours` is an
 * input, however the timesheet slice derived it.
 */
export function computeRemainingHours(input: RemainingHoursInput): number {
  const referenceAllocatedHours = input.parentAllocatedHours ?? input.projectAllocatedHours;
  if (!input.allocatedHours && referenceAllocatedHours <= 0) {
    return 0;
  }
  return input.allocatedHours - input.effectiveHours - input.subtaskEffectiveHours;
}

/**
 * `_compute_remaining_hours_percentage` (project_task.py:139-145): the
 * remaining share of the allocation, or 0 without a positive allocation.
 */
export function computeRemainingHoursPercentage(
  remainingHours: number,
  allocatedHours: number,
): number {
  return allocatedHours > 0 ? remainingHours / allocatedHours : 0;
}

/**
 * `_compute_total_hours_spent` (project_task.py:169-172): effective hours
 * plus the hours spent on sub-tasks.
 */
export function computeTotalHoursSpent(
  effectiveHours: number,
  subtaskEffectiveHours: number,
): number {
  return effectiveHours + subtaskEffectiveHours;
}

export interface ChildTaskHours {
  readonly effectiveHours: number;
  readonly subtaskEffectiveHours: number;
}

/**
 * `_compute_subtask_effective_hours` (project_task.py:174-177): the sum over
 * the direct children of their effective plus sub-task hours (each child
 * already includes its own descendants). Odoo reads the children with
 * `active_test=False` (:176), so the caller supplies archived children too.
 */
export function computeSubtaskEffectiveHours(children: readonly ChildTaskHours[]): number {
  return children.reduce(
    (total, child) => total + child.effectiveHours + child.subtaskEffectiveHours,
    0,
  );
}

/**
 * `_compute_allow_timesheets` (project_task.py:81-84): a task follows its
 * project's setting, and a task without a project follows its template flag.
 * `projectAllowTimesheets` is null when the task has no project.
 */
export function computeAllowTimesheets(
  projectAllowTimesheets: boolean | null,
  isTemplate: boolean,
): boolean {
  return projectAllowTimesheets ?? isTemplate;
}

export interface TaskRootCandidate {
  readonly id: bigint;
  readonly projectId: bigint | null;
  readonly isTemplate: boolean;
  /** The task has at least one linked timesheet (the caller's search). */
  readonly hasTimesheets: boolean;
}

/**
 * `_check_project_root` (project_task.py:69-73): a task without a project
 * and not a template is private and cannot keep timesheets; Odoo raises a
 * `UserError`. The port returns the offending task ids; the translated
 * message and the sudo search (:72) are the caller's.
 */
export function checkProjectRoot(tasks: readonly TaskRootCandidate[]): bigint[] {
  return tasks
    .filter((task) => task.projectId === null && !task.isTemplate && task.hasTimesheets)
    .map((task) => task.id);
}
