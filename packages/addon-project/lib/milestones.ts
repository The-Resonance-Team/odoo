// Pure ports of Odoo 20 project.project and project.milestone computes.
// Sources: odoo-old/addons/project/models/project_project.py
//   _compute_next_milestone_info     :260-271
//   _compute_next_milestone_id       :288-323
//   _compute_milestone_count         :388-393
//   _compute_milestone_reached_count :395-405
//   _compute_is_milestone_exceeded   :407-417
// and odoo-old/addons/project/models/project_milestone.py
//   _compute_reached_date      :38-41
//   _compute_is_deadline_exceeded :43-46
//   _compute_is_deadline_future   :49-52
// `_read_group` and the ORM searches are the caller's job: these functions
// group already-read rows and decide the resulting values. Dates are ISO
// date strings, so lexical order is date order.

/** `project_milestone.py:38-41`: the reached date is today once reached. */
export function computeReachedDate(isReached: boolean, today: string): string | false {
  return isReached ? today : false;
}

/**
 * `project_milestone.py:43-46`: an unreached milestone with a deadline before
 * today is exceeded. Odoo returns the deadline date (a falsy or truthy value
 * assigned to a Boolean); the port returns the boolean.
 */
export function computeIsDeadlineExceeded(
  isReached: boolean,
  deadline: string | null,
  today: string,
): boolean {
  return !isReached && deadline !== null && deadline < today;
}

/** `project_milestone.py:49-52`: the deadline is in the future. */
export function computeIsDeadlineFuture(deadline: string | null, today: string): boolean {
  return deadline !== null && deadline > today;
}

export type NextMilestoneStatus = 'off_track' | 'next_track' | 'on_track' | false;

export interface NextMilestoneInfoInput {
  readonly nextMilestone: {
    readonly isDeadlineExceeded: boolean;
    readonly canBeMarkedAsDone: boolean;
  } | null;
}

/**
 * `_compute_next_milestone_info` (project_project.py:260-271): the next
 * milestone colors the project status: an exceeded deadline is off track, a
 * milestone whose tasks are all done is next track, otherwise on track; no
 * next milestone leaves the status unset (False).
 */
export function computeNextMilestoneInfo(input: NextMilestoneInfoInput): NextMilestoneStatus {
  const milestone = input.nextMilestone;
  if (!milestone) {
    return false;
  }
  if (milestone.isDeadlineExceeded) {
    return 'off_track';
  }
  if (milestone.canBeMarkedAsDone) {
    return 'next_track';
  }
  return 'on_track';
}

export interface MilestoneRecord {
  readonly id: bigint;
  readonly projectId: bigint;
  readonly isReached: boolean;
  readonly deadline: string | null;
}

export interface MilestoneTask {
  readonly milestoneId: bigint | null;
  readonly state: string;
  readonly active: boolean;
}

export interface NextMilestoneInput {
  readonly projectIds: readonly bigint[];
  /** `project.milestone.search(...)` in `_order = sequence, deadline, is_reached desc, name`. */
  readonly milestones: readonly MilestoneRecord[];
  readonly tasks: readonly MilestoneTask[];
  readonly closedStates: readonly string[];
  readonly today: string;
}

export interface NextMilestoneSelection {
  readonly nextMilestoneId: bigint | null;
  readonly isMilestoneDeadlineExceeded: boolean;
  readonly canMarkMilestoneAsDone: boolean;
}

/**
 * `_compute_next_milestone_id` (project_project.py:288-323): among a project's
 * unreached milestones, in `_order`, the first one is the next milestone. The
 * loop flags a deadline exceeded only for an exceeded milestone that still has
 * open tasks (or no closed task), and stops there (:311-313), so a later
 * milestone cannot mark the project done after that break. A milestone is
 * markable as done when all its tasks are closed and at least one exists
 * (:314-315). Task rows come from a `_read_group` over unreached milestones,
 * so archived tasks are excluded (default `active_test`).
 */
export function computeNextMilestoneSelection(
  input: NextMilestoneInput,
): Map<bigint, NextMilestoneSelection> {
  const projectIds = new Set(input.projectIds);
  const unreachedByProject = new Map<bigint, MilestoneRecord[]>();
  const unreachedIds = new Set<bigint>();
  for (const milestone of input.milestones) {
    if (milestone.isReached || !projectIds.has(milestone.projectId)) {
      continue;
    }
    unreachedIds.add(milestone.id);
    const list = unreachedByProject.get(milestone.projectId) ?? [];
    list.push(milestone);
    unreachedByProject.set(milestone.projectId, list);
  }

  const countsByMilestone = new Map<bigint, { opened: number; closed: number }>();
  const closedStates = new Set(input.closedStates);
  for (const task of input.tasks) {
    if (!task.active || task.milestoneId === null || !unreachedIds.has(task.milestoneId)) {
      continue;
    }
    const counts = countsByMilestone.get(task.milestoneId) ?? { opened: 0, closed: 0 };
    if (closedStates.has(task.state)) {
      counts.closed += 1;
    } else {
      counts.opened += 1;
    }
    countsByMilestone.set(task.milestoneId, counts);
  }

  const result = new Map<bigint, NextMilestoneSelection>();
  for (const projectId of input.projectIds) {
    const milestones = unreachedByProject.get(projectId) ?? [];
    let milestoneDeadlineExceeded = false;
    let milestoneMarkedAsDone = false;
    for (const milestone of milestones) {
      const counts = countsByMilestone.get(milestone.id) ?? { opened: 0, closed: 0 };
      if (
        !milestoneDeadlineExceeded &&
        computeIsDeadlineExceeded(milestone.isReached, milestone.deadline, input.today) &&
        (counts.opened > 0 || counts.closed === 0)
      ) {
        milestoneDeadlineExceeded = true;
        break;
      }
      if (!milestoneMarkedAsDone && counts.opened === 0 && counts.closed > 0) {
        milestoneMarkedAsDone = true;
      }
    }
    result.set(projectId, {
      nextMilestoneId: milestones[0]?.id ?? null,
      isMilestoneDeadlineExceeded: milestoneDeadlineExceeded,
      canMarkMilestoneAsDone: milestoneMarkedAsDone,
    });
  }
  return result;
}

export interface MilestoneCounts {
  readonly count: number;
  readonly reached: number;
  /** `milestone_count_reached * 100 // milestone_count`, 0 without milestones. */
  readonly progress: number;
}

/**
 * `_compute_milestone_count` (project_project.py:388-393) and
 * `_compute_milestone_reached_count` (:395-405): total and reached milestones
 * per project, and the integer percentage progress.
 */
export function computeMilestoneCounts(
  projectIds: readonly bigint[],
  milestones: readonly { readonly projectId: bigint; readonly isReached: boolean }[],
): Map<bigint, MilestoneCounts> {
  const result = new Map<bigint, MilestoneCounts>(
    projectIds.map((id) => [id, { count: 0, reached: 0, progress: 0 }]),
  );
  for (const milestone of milestones) {
    const counts = result.get(milestone.projectId);
    if (!counts) {
      continue;
    }
    result.set(milestone.projectId, {
      count: counts.count + 1,
      reached: counts.reached + (milestone.isReached ? 1 : 0),
      progress: 0,
    });
  }
  for (const [projectId, counts] of result) {
    result.set(projectId, {
      ...counts,
      progress: counts.count === 0 ? 0 : Math.floor((counts.reached * 100) / counts.count),
    });
  }
  return result;
}

export interface MilestoneExceededInput {
  readonly projects: readonly { readonly id: bigint; readonly allowMilestones: boolean }[];
  readonly milestones: readonly MilestoneRecord[];
  readonly today: string;
}

/**
 * `_compute_is_milestone_exceeded` (project_project.py:407-417): true when an
 * unreached milestone is due today or earlier, only for projects that allow
 * milestones. A NULL deadline never matches `deadline <= today` in SQL.
 */
export function computeIsMilestoneExceeded(input: MilestoneExceededInput): Map<bigint, boolean> {
  const allowed = new Set(
    input.projects.filter((project) => project.allowMilestones).map((project) => project.id),
  );
  const exceeded = new Map<bigint, boolean>(input.projects.map((project) => [project.id, false]));
  for (const milestone of input.milestones) {
    if (
      allowed.has(milestone.projectId) &&
      !milestone.isReached &&
      milestone.deadline !== null &&
      milestone.deadline <= input.today
    ) {
      exceeded.set(milestone.projectId, true);
    }
  }
  return exceeded;
}
