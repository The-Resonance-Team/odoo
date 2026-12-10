// Pure ports of Odoo 20 project.project task-count computes.
// Source: odoo-old/addons/project/models/project_project.py
//   __compute_task_count    :38-49
//   _compute_task_count     :50-51
//   _compute_open_task_count :53-57
//   _compute_closed_task_count :59-62
// Task state constants: odoo-old/addons/project/models/project_task.py
//   CLOSED_STATES :83-86, OPEN_STATES :434-436.
// `_read_group` and the ORM context are the caller's job: these functions
// group already-read task rows and only decide the per-project counts.

/** Keys of `CLOSED_STATES` (project_task.py:83-86). Labels are not ported. */
export const CLOSED_TASK_STATES = ['1_done', '1_canceled'] as const;

/**
 * `OPEN_STATES` (project_task.py:434-436): every task state not in
 * `CLOSED_STATES`. Python returns a set difference, so its order is not
 * meaningful; the port keeps the input order of `allStates`.
 */
export function getOpenTaskStates(
  allStates: readonly string[],
  closedStates: readonly string[] = CLOSED_TASK_STATES,
): string[] {
  const closed = new Set(closedStates);
  return allStates.filter((state) => !closed.has(state));
}

export interface CountableProject {
  readonly id: bigint;
  readonly active: boolean;
}

export interface CountableTask {
  readonly projectId: bigint;
  /** The task is linked to a template ancestor and is not counted. */
  readonly hasTemplateAncestor: boolean;
  readonly state: string;
  readonly active: boolean;
}

export interface TaskCountInput {
  readonly projects: readonly CountableProject[];
  readonly tasks: readonly CountableTask[];
}

export interface TaskCountOptions {
  /** `additional_domain`, e.g. `[('state', 'in', OPEN_STATES)]`. */
  readonly states?: readonly string[];
}

/**
 * `__compute_task_count` (project_project.py:38-49): count tasks per project,
 * excluding tasks with a template ancestor and applying the optional state
 * domain. `ProjectTask.with_context(active_test=any(project.active ...))`
 * (:44) means archived tasks are excluded only when at least one project is
 * active; an all-archived batch counts them. Every project gets a value,
 * defaulting to 0 (:47-48).
 */
export function computeTaskCount(
  input: TaskCountInput,
  options: TaskCountOptions = {},
): Map<bigint, number> {
  const projectIds = new Set(input.projects.map((project) => project.id));
  const activeTest = input.projects.some((project) => project.active);
  const states = options.states ? new Set(options.states) : null;
  const counts = new Map<bigint, number>(input.projects.map((project) => [project.id, 0]));
  for (const task of input.tasks) {
    if (!projectIds.has(task.projectId) || task.hasTemplateAncestor) {
      continue;
    }
    if (activeTest && !task.active) {
      continue;
    }
    if (states && !states.has(task.state)) {
      continue;
    }
    counts.set(task.projectId, (counts.get(task.projectId) ?? 0) + 1);
  }
  return counts;
}

/**
 * `_compute_open_task_count` (project_project.py:53-57): `task_count` with
 * `state in OPEN_STATES`.
 */
export function computeOpenTaskCount(
  input: TaskCountInput,
  openStates: readonly string[],
): Map<bigint, number> {
  return computeTaskCount(input, { states: openStates });
}

/**
 * `_compute_closed_task_count` (project_project.py:59-62): `task_count` with
 * `state in CLOSED_STATES`.
 */
export function computeClosedTaskCount(
  input: TaskCountInput,
  closedStates: readonly string[] = CLOSED_TASK_STATES,
): Map<bigint, number> {
  return computeTaskCount(input, { states: closedStates });
}
