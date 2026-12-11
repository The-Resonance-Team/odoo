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

type GroupTokenKind = 'hours' | 'tag' | 'priority';

interface TrailingGroups {
  readonly kinds: readonly GroupTokenKind[];
  /** Where the tokenized suffix starts; Odoo's `.+?` needs at least one char before it. */
  readonly start: number;
}

/**
 * The group tokens the `(?:groups)*$` part of the anchored pattern consumes at
 * the end of the name, scanned from the end like the backtracking engine's
 * first success. Odoo calls an extractor only when `match.group(n)` is
 * truthy (project_task.py:829-846); Python keeps the last capture of a
 * repeated group while JS resets it, so participation is decided here instead
 * of from a JS capture.
 */
function trailingGroupTokens(displayName: string): TrailingGroups {
  const token = /\s(\d+(?:\.\d+)?)[hH]$|\s([#@][^\s]+)$|(?:^|\s)(!{1,3})$/;
  const kinds: GroupTokenKind[] = [];
  let text = displayName;
  let start = displayName.length;
  for (;;) {
    const match = token.exec(text);
    if (!match) break;
    kinds.push(match[1] !== undefined ? 'hours' : match[2] !== undefined ? 'tag' : 'priority');
    start = match.index;
    text = text.slice(0, match.index);
  }
  return { kinds, start };
}

/** The base gate `(?![#!@\s])` (project_task.py:788). */
const CANNOT_START_WITH_GROUP = /^[#!@\s]/;

export interface AllocatedHoursExtraction {
  /** The summed hour groups, or null when Odoo leaves the field unchanged. */
  readonly allocatedHours: number | null;
  readonly displayName: string;
}

/**
 * `_extract_allocated_hours` (project_task.py:191-195): only a task allowing
 * timesheets (:193) extracts, and only when the anchored gate
 * `^gate.+?groups*$` matches (project_task.py:829-846): the name may not start
 * with #, !, @, whitespace or an hours group, and the allocated group must
 * participate in the trailing token run. It then sums every hour group
 * (:194) and removes them all (:195). When the gate blocks, Odoo assigns
 * nothing: `allocatedHours` is null (unchanged), not 0.
 */
export function extractAllocatedHours(
  displayName: string,
  allowTimesheets: boolean,
): AllocatedHoursExtraction {
  if (!allowTimesheets || CANNOT_START_WITH_GROUP.test(displayName)) {
    return { allocatedHours: null, displayName };
  }
  const groups = trailingGroupTokens(displayName);
  if (!groups.kinds.includes('hours') || groups.start < 1) {
    return { allocatedHours: null, displayName };
  }
  const pattern = new RegExp(ALLOCATED_HOURS_PATTERN, 'g');
  let allocatedHours = 0;
  for (const match of displayName.matchAll(pattern)) {
    allocatedHours += Number(match[1]);
  }
  return { allocatedHours, displayName: displayName.replace(pattern, '') };
}
