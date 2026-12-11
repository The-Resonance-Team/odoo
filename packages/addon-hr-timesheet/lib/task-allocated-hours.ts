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
// writes stay in the caller; they still participate in the anchored gate,
// because Odoo extracts a group only when the whole name matches it.

/** The `allocated_hours` group pattern (project_task.py:182). */
export const ALLOCATED_HOURS_PATTERN = '\\s(\\d+(?:\\.\\d+)?)[hH]';

/**
 * The full group alternation of `_prepare_pattern_groups` (project_task.py:
 * 185-186 over project_task.py:771-777): allocated hours, tags and users,
 * priority. Odoo wraps it as `(?:...)*` (project_task.py:784-787).
 */
const GROUPS_PATTERN = `(?:\\s(\\d+(?:\\.\\d+)?)[hH]|\\s([#@][^\\s]+)|(?:^|\\s)(!{1,3})(?=\\s|$))*`;

/**
 * `_inverse_display_name` (project_task.py:829-846): the anchored
 * `^gate.+?groups*$` match. Both gates are lookaheads
 * (project_task.py:788, hr_timesheet project_task.py:188-189): the name may
 * not start with #, !, @, whitespace or an hours group.
 */
const ANCHORED_GATE = new RegExp(`^(?![#!@\\s])(?!\\d+(?:\\.\\d+)?[hH]).+?${GROUPS_PATTERN}$`);

/**
 * The match of ANCHORED_GATE with the allocated-hours capture (group 1). The
 * group alternation may match zero times, so a name that matches only through
 * `.+?` has no capture: Odoo then extracts nothing (project_task.py:829-846
 * reads `match.group(n)` per extractor).
 */
function matchAllocatedGate(displayName: string): RegExpExecArray | null {
  const match = ANCHORED_GATE.exec(displayName);
  return match && match[1] !== undefined ? match : null;
}

export interface AllocatedHoursExtraction {
  /** The summed hour groups, or null when Odoo leaves the field unchanged. */
  readonly allocatedHours: number | null;
  readonly displayName: string;
}

/**
 * `_extract_allocated_hours` (project_task.py:191-195): only a task allowing
 * timesheets (:193) extracts, and only when the anchored gate matches the
 * whole name (:191-195 runs through `_get_groups`, project_task.py:197-198,
 * called from `_inverse_display_name`, project_task.py:829-846). It then sums
 * every hour group (:194) and removes them all (:195). When the gate blocks,
 * Odoo assigns nothing: `allocatedHours` is null (unchanged), not 0.
 */
export function extractAllocatedHours(
  displayName: string,
  allowTimesheets: boolean,
): AllocatedHoursExtraction {
  if (!allowTimesheets || !matchAllocatedGate(displayName)) {
    return { allocatedHours: null, displayName };
  }
  const pattern = new RegExp(ALLOCATED_HOURS_PATTERN, 'g');
  let allocatedHours = 0;
  for (const match of displayName.matchAll(pattern)) {
    allocatedHours += Number(match[1]);
  }
  return { allocatedHours, displayName: displayName.replace(pattern, '') };
}
