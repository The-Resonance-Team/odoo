// Pure port of the hr_timesheet project.task allocated-hours parsing.
// Source: odoo-old/addons/hr_timesheet/models/project_task.py
//   _get_group_pattern                :179-183
//   _prepare_pattern_groups           :185-186
//   _get_cannot_start_with_patterns   :188-189
//   _extract_allocated_hours          :191-195
//   _get_groups                      :197-198
// Source: odoo-old/addons/project/models/project_task.py
//   _inverse_display_name             :829-846 (the anchored gate)
//   _get_groups_patterns              :784-787
// The other display-name groups (tags, users, priority) and their field
// writes stay in the caller.

/** The `allocated_hours` group pattern (project_task.py:181). */
export const ALLOCATED_HOURS_PATTERN = '\\s(\\d+(?:\\.\\d+)?)[hH]';

/**
 * `_get_cannot_start_with_patterns` (project_task.py:188-189): the display
 * name may not start with a number followed by an hour unit, so `30h #tag`
 * is left untouched (project_task.py:829-846).
 */
const CANNOT_START_WITH_ALLOCATED_HOURS = /^\d+(?:\.\d+)?[hH]/;

export interface AllocatedHoursExtraction {
  readonly allocatedHours: number;
  readonly displayName: string;
}

/**
 * `_extract_allocated_hours` (project_task.py:191-195): only a task allowing
 * timesheets reads the hour groups of its display name (:193), sums every
 * match (:194) and removes them from the name (:195). The anchored
 * `_inverse_display_name` gate (project_task.py:829-846) skips a name that
 * starts with such a group, so nothing is extracted then.
 */
export function extractAllocatedHours(
  displayName: string,
  allowTimesheets: boolean,
): AllocatedHoursExtraction {
  if (!allowTimesheets || CANNOT_START_WITH_ALLOCATED_HOURS.test(displayName)) {
    return { allocatedHours: 0, displayName };
  }
  const pattern = new RegExp(ALLOCATED_HOURS_PATTERN, 'g');
  let allocatedHours = 0;
  for (const match of displayName.matchAll(pattern)) {
    allocatedHours += Number(match[1]);
  }
  return { allocatedHours, displayName: displayName.replace(pattern, '') };
}
