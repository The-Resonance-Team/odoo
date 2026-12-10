// Pure ports of Odoo 20 project.task.type fields and checks.
// Source: odoo-old/addons/project/models/project_task_type.py (239 lines).
// Recordsets, searches, writes, unlink and the rating cron stay in the
// caller; these functions only decide a value, compare rows or return the
// message Odoo would raise.

const MILLISECONDS_PER_DAY = 86_400_000;

// _get_default_project_ids / _default_user_id (project_task_type.py:16-21)
/**
 * `_get_default_project_ids` (:16-18): the context project as a one-element
 * list, or null. `default_project_id` is a single id, never a list.
 */
export function getDefaultTaskTypeProjectIds(
  defaultProjectId: bigint | null | undefined,
): bigint[] | null {
  return defaultProjectId ? [defaultProjectId] : null;
}

export interface TaskTypeContext {
  readonly defaultProjectId?: bigint | null;
  /** `self.env.uid`. */
  readonly userId?: bigint | null;
}

/**
 * `_default_user_id` (:20-21): the current user unless a project is proposed
 * in context, in which case the stage gets no personal owner.
 */
export function getDefaultTaskTypeUserId(context: TaskTypeContext): bigint | null {
  return !context.defaultProjectId && context.userId ? context.userId : null;
}

// _order (project_task_type.py:14)
export interface TaskTypeOrderValues {
  readonly sequence: number | null;
  readonly id: bigint;
}

/**
 * `_order = 'sequence, id'` (:14): ascending sequence with NULL last
 * (PostgreSQL ASC default), then id.
 */
export function compareTaskTypes(left: TaskTypeOrderValues, right: TaskTypeOrderValues): number {
  if (left.sequence !== right.sequence) {
    if (left.sequence === null) {
      return 1;
    }
    if (right.sequence === null) {
      return -1;
    }
    return left.sequence - right.sequence;
  }
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
}

// _compute_rating_request_deadline (project_task_type.py:78-82)
const RATING_STATUS_PERIOD_DAYS: Readonly<Record<string, number>> = {
  daily: 1,
  weekly: 7,
  bimonthly: 15,
  monthly: 30,
  quarterly: 90,
  yearly: 365,
};

export interface RatingRequestDeadlineInput {
  readonly ratingStatusPeriod: string | null;
  /** `fields.Datetime.now()`. */
  readonly now: Date;
}

/**
 * `now + timedelta(days=periods.get(period, 0))`: an unknown or unset period
 * adds zero days, so the deadline is now. Datetimes are instants in UTC, so a
 * day is exactly 86 400 000 ms.
 */
export function computeRatingRequestDeadline(input: RatingRequestDeadlineInput): Date {
  const days =
    input.ratingStatusPeriod === null
      ? 0
      : (RATING_STATUS_PERIOD_DAYS[input.ratingStatusPeriod] ?? 0);
  return new Date(input.now.getTime() + days * MILLISECONDS_PER_DAY);
}

// _compute_user_id (project_task_type.py:211-217)
export interface TaskTypeUserInput {
  readonly userId: bigint | null;
  readonly projectIds: readonly bigint[];
}

/**
 * A stage linked to projects cannot keep a personal owner: the compute only
 * clears `user_id`, it never assigns one. Stages without projects keep the
 * value they had.
 */
export function computeTaskTypeUserId(input: TaskTypeUserInput): bigint | null {
  return input.projectIds.length > 0 ? null : input.userId;
}

// _check_personal_stage_not_linked_to_projects (project_task_type.py:219-222)
export interface PersonalStageCheckValues {
  readonly userId: bigint | null;
  readonly projectIds: readonly bigint[];
}

/**
 * `user_id and project_ids` is rejected: a personal stage is only visible to
 * its user. Returns the Odoo message or null.
 */
export function checkPersonalStageNotLinkedToProjects(
  values: PersonalStageCheckValues,
): string | null {
  if (values.userId && values.projectIds.length > 0) {
    return 'A personal stage cannot be linked to a project because it is only visible to its corresponding user.';
  }
  return null;
}
