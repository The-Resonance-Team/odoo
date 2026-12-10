// Pure ports of Odoo 20 project.milestone computes and checks.
// Source: odoo-old/addons/project/models/project_milestone.py (141 lines) and
// the CLOSED_STATES set in project_task.py:83-86.
// Recordsets, ORM context, searches and writes stay in the caller: these
// functions only decide a value, compare rows or describe a domain.

import { type CalendarDate, compareCalendarDates } from './calendar-date';

/** `CLOSED_STATES` (project_task.py:83-86): done and cancelled tasks. */
const CLOSED_TASK_STATES: ReadonlySet<string> = new Set(['1_done', '1_canceled']);

function isClosedTaskState(state: string): boolean {
  return CLOSED_TASK_STATES.has(state);
}

// _get_default_project_id (project_milestone.py:18-19)
export interface MilestoneContext {
  readonly defaultProjectId?: bigint | null;
  readonly activeId?: bigint | null;
}

/**
 * _get_default_project_id: the context project, else the context active
 * record. Python `or` treats 0 as empty; bigint ids keep that.
 */
export function getDefaultMilestoneProjectId(context: MilestoneContext): bigint | null {
  return context.defaultProjectId || context.activeId || null;
}

// _order (project_milestone.py:16)
export interface MilestoneOrderValues {
  readonly sequence: number | null;
  readonly deadline: CalendarDate | null;
  /** `is_reached`; the order is descending, where PostgreSQL puts NULL first. */
  readonly isReached: boolean | null;
  readonly name: string;
}

function compareNullableAscending<T>(
  left: T | null,
  right: T | null,
  compare: (a: T, b: T) => number,
): number {
  if (left === null || right === null) {
    return left === right ? 0 : left === null ? 1 : -1;
  }
  return compare(left, right);
}

function compareNullableDescending<T>(
  left: T | null,
  right: T | null,
  compare: (a: T, b: T) => number,
): number {
  if (left === null || right === null) {
    return left === right ? 0 : left === null ? -1 : 1;
  }
  return compare(right, left);
}

/**
 * `_order = 'sequence, deadline, is_reached desc, name'` (:16): ascending
 * sequence and deadline with NULL last, reached milestones first, then name.
 * Name comparison is code-unit order on the resolved name; the database
 * jsonb/collation order of the translated column is not reproduced
 * (docs/diff/project-misc.md).
 */
export function compareMilestones(left: MilestoneOrderValues, right: MilestoneOrderValues): number {
  const bySequence = compareNullableAscending(left.sequence, right.sequence, (a, b) => a - b);
  if (bySequence !== 0) {
    return bySequence;
  }
  const byDeadline = compareNullableAscending(left.deadline, right.deadline, compareCalendarDates);
  if (byDeadline !== 0) {
    return byDeadline;
  }
  const byReached = compareNullableDescending(left.isReached, right.isReached, (a, b) =>
    a === b ? 0 : a ? 1 : -1,
  );
  if (byReached !== 0) {
    return byReached;
  }
  return left.name < right.name ? -1 : left.name > right.name ? 1 : 0;
}

// _compute_reached_date (project_milestone.py:37-40) is ported in
// lib/milestones.ts and not repeated here.

// ---------------------------------------------------------------------------
// _compute_is_deadline_exceeded / _compute_is_deadline_future
// (project_milestone.py:42-51)
// ---------------------------------------------------------------------------

// _compute_task_count (project_milestone.py:53-63)
export interface MilestoneTaskCountRow {
  readonly milestoneId: bigint;
  /** `__count` of the read group. */
  readonly count: number;
  /** `state:array_agg`: the state of every task in the group. */
  readonly states: readonly string[];
}

export interface MilestoneTaskCount {
  readonly taskCount: number;
  readonly doneTaskCount: number;
}

/**
 * The read group groups tasks by milestone, so each row is one milestone:
 * `task_count` is the group count and `done_task_count` the number of states
 * in CLOSED_STATES. Milestones without a row default to (0, 0), as the
 * `get(milestone.id, (0, 0))` loop does. The domain (`allow_milestones = True`)
 * is the caller's query.
 */
export function computeMilestoneTaskCounts(
  milestoneIds: readonly bigint[],
  rows: readonly MilestoneTaskCountRow[],
): ReadonlyMap<bigint, MilestoneTaskCount> {
  const byMilestone = new Map<bigint, MilestoneTaskCount>();
  for (const row of rows) {
    byMilestone.set(row.milestoneId, {
      taskCount: row.count,
      doneTaskCount: row.states.filter(isClosedTaskState).length,
    });
  }
  const counts = new Map<bigint, MilestoneTaskCount>();
  for (const milestoneId of milestoneIds) {
    counts.set(milestoneId, byMilestone.get(milestoneId) ?? { taskCount: 0, doneTaskCount: 0 });
  }
  return counts;
}

// _compute_can_be_marked_as_done (project_milestone.py:65-88)
export interface NewMilestoneCanBeDoneInput {
  readonly isReached: boolean | null;
  /** `task_ids.is_closed`, in recordset order. */
  readonly taskClosedStates: readonly boolean[];
}

/**
 * The new-record branch (:65-69): `not is_reached and all(task.is_closed)`.
 * Python's `all([])` is true, so a new unreached milestone without tasks can
 * be marked done.
 */
export function computeNewMilestoneCanBeDone(input: NewMilestoneCanBeDoneInput): boolean {
  return !input.isReached && input.taskClosedStates.every((closed) => closed);
}

export interface MilestoneReachState {
  readonly id: bigint;
  readonly isReached: boolean | null;
}

export interface MilestoneTaskStateCount {
  readonly milestoneId: bigint;
  readonly state: string;
  readonly count: number;
}

/**
 * The stored-record branch (:71-88): a reached milestone is false; an
 * unreached one can be marked done when it has at least one closed task and
 * no opened task. Task rows are the `milestone_id, state` read group; a
 * milestone without rows counts as (0, 0) and is false.
 */
export function computeCanBeMarkedAsDone(
  milestones: readonly MilestoneReachState[],
  taskStateCounts: readonly MilestoneTaskStateCount[],
): ReadonlyMap<bigint, boolean> {
  const counts = new Map<bigint, { opened: number; closed: number }>();
  for (const row of taskStateCounts) {
    const current = counts.get(row.milestoneId) ?? { opened: 0, closed: 0 };
    if (isClosedTaskState(row.state)) {
      current.closed += row.count;
    } else {
      current.opened += row.count;
    }
    counts.set(row.milestoneId, current);
  }
  const canBeDone = new Map<bigint, boolean>();
  for (const milestone of milestones) {
    if (milestone.isReached) {
      canBeDone.set(milestone.id, false);
      continue;
    }
    const { opened, closed } = counts.get(milestone.id) ?? { opened: 0, closed: 0 };
    canBeDone.set(milestone.id, closed > 0 && opened === 0);
  }
  return canBeDone;
}

// ---------------------------------------------------------------------------
// _compute_project_allow_milestones / _search_project_allow_milestones
// (project_milestone.py:90-99)
// ---------------------------------------------------------------------------

/**
 * `_compute_project_allow_milestones` (:90-93): the milestone shows its
 * project's flag. `project_id` is required, so a missing project is null.
 */
export function computeProjectAllowMilestones(
  projectAllowMilestones: boolean | null,
): boolean | null {
  return projectAllowMilestones;
}

export interface MilestoneProjectDomain {
  readonly field: 'project_id';
  readonly operator: 'in';
  readonly value: readonly bigint[];
}

/**
 * `_search_project_allow_milestones` (:95-99): `[('project_id', 'in', query)]`
 * where `query` is the project search on `allow_milestones`. The search is the
 * caller's; the matching project ids are the input.
 */
export function searchProjectAllowMilestones(
  projectIds: readonly bigint[],
): MilestoneProjectDomain {
  return { field: 'project_id', operator: 'in', value: [...projectIds] };
}

// _compute_display_name (project_milestone.py:132-141)
export interface MilestoneDisplayNameInput {
  /** The ORM default display name before the deadline suffix. */
  readonly displayName: string;
  readonly deadline: CalendarDate | null;
  /** `format_date(self.env, deadline)`; only read when the deadline is set. */
  readonly formattedDeadline: string;
  /** `context.get('display_milestone_deadline')`. */
  readonly displayMilestoneDeadline: boolean;
  /** `context.get('formatted_display_name')`. */
  readonly formattedDisplayName: boolean;
}

/**
 * The deadline suffix appended to the display name: with the formatted-name
 * context it is `\t --date--`, otherwise `- date`. Without the display
 * context or a deadline the name is unchanged.
 */
export function computeMilestoneDisplayName(input: MilestoneDisplayNameInput): string {
  if (!input.displayMilestoneDeadline || input.deadline === null) {
    return input.displayName;
  }
  if (input.formattedDisplayName) {
    return `${input.displayName} \t --${input.formattedDeadline}--`;
  }
  return `${input.displayName} - ${input.formattedDeadline}`;
}
