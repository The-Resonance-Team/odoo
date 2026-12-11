// Pure ports of the project.task time off fields of project_timesheet_holidays.
// Source: odoo-old/addons/project_timesheet_holidays/models/project_task.py:13-32
// The read groups and the actual search stay in the caller.

import type { DomainLeaf } from './leave-timesheets';

/**
 * `_compute_leave_types_count` (:13-21): the number of time off and public
 * holiday lines per task, 0 for a task without any.
 */
export function computeLeaveTypesCount(input: {
  readonly taskIds: readonly bigint[];
  readonly counts: ReadonlyMap<bigint, number>;
}): ReadonlyMap<bigint, number> {
  const result = new Map<bigint, number>();
  for (const taskId of input.taskIds) {
    result.set(taskId, input.counts.get(taskId) ?? 0);
  }
  return result;
}

/**
 * `_compute_is_timeoff_task` (:23-27): a task is a time off task when it is
 * one of the companies' time off tasks.
 */
export function computeIsTimeoffTask(input: {
  readonly taskIds: readonly bigint[];
  readonly timeoffTaskIds: readonly bigint[];
}): ReadonlyMap<bigint, boolean> {
  const timeoff = new Set(input.timeoffTaskIds);
  const result = new Map<bigint, boolean>();
  for (const taskId of input.taskIds) {
    result.set(taskId, timeoff.has(taskId));
  }
  return result;
}

export type IsTimeoffTaskSearch =
  | { readonly supported: false }
  | { readonly supported: true; readonly domain: readonly DomainLeaf[] };

/**
 * `_search_is_timeoff_task` (:29-32): only the `in` operator is implemented;
 * it searches the companies' time off task ids.
 */
export function searchIsTimeoffTask(input: {
  readonly operator: string;
  readonly timeoffTaskIds: readonly bigint[];
}): IsTimeoffTaskSearch {
  if (input.operator !== 'in') return { supported: false };
  return { supported: true, domain: [['id', 'in', input.timeoffTaskIds]] };
}
