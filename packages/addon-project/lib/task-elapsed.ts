// Pure ports of the project.task time and allocation computes.
// Source: odoo-old/addons/project/models/project_task.py
//   _compute_elapsed                 :618-644
//   _compute_subtask_allocated_hours  :652-654
// The resource calendar is not ported: the caller supplies its working
// duration, exactly as resource_calendar.get_work_duration_data returns it.

export interface WorkDuration {
  readonly hours: number;
  readonly days: number;
}

export interface ElapsedInput {
  readonly createDate: Date | null;
  readonly dateAssign: Date | null;
  readonly dateEnd: Date | null;
  /** `project_id.resource_calendar_id` is set. */
  readonly hasResourceCalendar: boolean;
  /**
   * `resource_calendar_id.get_work_duration_data(start, stop,
   * compute_leaves=True, domain=[('company_id', 'in', company_ids),
   * ('count_as', '=', 'absence')])`.
   */
  readonly getWorkDuration?: (start: Date, stop: Date) => WorkDuration;
}

export interface ElapsedValues {
  readonly workingHoursOpen: number;
  readonly workingDaysOpen: number;
  readonly workingHoursClose: number;
  readonly workingDaysClose: number;
}

function zeroElapsed(): ElapsedValues {
  return {
    workingHoursOpen: 0,
    workingDaysOpen: 0,
    workingHoursClose: 0,
    workingDaysClose: 0,
  };
}

function requireWorkDuration(input: ElapsedInput, start: Date, stop: Date): WorkDuration {
  if (!input.getWorkDuration) {
    throw new Error('working duration is required for a task with a calendar');
  }
  return input.getWorkDuration(start, stop);
}

/**
 * `_compute_elapsed` (project_task.py:618-644): only a task with a project
 * calendar and a creation date measures working time; the assignment and end
 * dates each convert the span since creation, and a missing date gives 0.
 */
export function computeElapsed(input: ElapsedInput): ElapsedValues {
  if (!input.hasResourceCalendar || !input.createDate) return zeroElapsed();
  const createDate = input.createDate;
  const open = input.dateAssign
    ? requireWorkDuration(input, createDate, input.dateAssign)
    : { hours: 0, days: 0 };
  const close = input.dateEnd
    ? requireWorkDuration(input, createDate, input.dateEnd)
    : { hours: 0, days: 0 };
  return {
    workingHoursOpen: open.hours,
    workingDaysOpen: open.days,
    workingHoursClose: close.hours,
    workingDaysClose: close.days,
  };
}

/**
 * `_compute_subtask_allocated_hours` (project_task.py:652-654): the sum of the
 * direct sub-tasks' allocated hours (each child already includes its own
 * sub-tasks). An empty recordset sums to 0.
 */
export function computeSubtaskAllocatedHours(childAllocatedHours: readonly number[]): number {
  return childAllocatedHours.reduce((total, hours) => total + hours, 0);
}
