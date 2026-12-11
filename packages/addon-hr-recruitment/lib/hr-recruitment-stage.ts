// Pure port of Odoo 20 hr.recruitment.stage behavior.
// Source: odoo-old/addons/hr_recruitment/models/hr_recruitment_stage.py
// (pinned 67611077d3ee). Recordsets, ORM context and mail stay in the
// caller: these functions only decide a value or an ordering.

/** `sequence` default (hr_recruitment_stage.py:13-14). */
export const STAGE_DEFAULT_SEQUENCE = 10;

/** `rotting_threshold_days` default (:27-28); 0 disables rotting. */
export const STAGE_DEFAULT_ROTTING_THRESHOLD_DAYS = 0;

export interface StageDefaultContext {
  /** Context key `default_job_id`. */
  readonly defaultJobId?: bigint | null;
  /** Context key `hr_recruitment_stage_mono`. */
  readonly stageMono?: boolean;
}

/**
 * `default_get` (:35-41): `default_job_id` is popped from the context unless
 * `hr_recruitment_stage_mono` is set, so the stage form is not filtered by
 * the job that opened it. Only those two context keys are modelled; the rest
 * of the context stays in the caller.
 */
export function getStageDefaultContext(context: StageDefaultContext): StageDefaultContext {
  if (context.defaultJobId && !context.stageMono) {
    const { defaultJobId: _defaultJobId, ...rest } = context;
    return rest;
  }
  return { ...context };
}

export interface StageWarningValues {
  /** `stage._origin.hired_stage`, the stored value. */
  readonly originHiredStage: boolean;
  /** The `hired_stage` value being written. */
  readonly hiredStage: boolean;
  /** `_read_group` applicant count for the origin stage id. */
  readonly applicantCount: number;
}

/**
 * `_compute_is_warning_visible` (:43-51): the warning shows when a stage that
 * was a hired stage stops being one while applicants remain on it. The
 * `_read_group` rows are an input.
 */
export function computeIsWarningVisible(values: StageWarningValues): boolean {
  return values.originHiredStage && !values.hiredStage && values.applicantCount > 0;
}

export interface StageSequence {
  /** `sequence`; the column is nullable in the rewrite. */
  readonly sequence: number | null;
}

/**
 * `_order = 'sequence'` (:10): stages are ordered by sequence ascending. The
 * caller sorts with this comparator; equal sequences keep the caller's order.
 * PostgreSQL ASC puts NULL last, so a stage without a sequence sorts after
 * every numbered one.
 */
export function compareStageSequence(a: StageSequence, b: StageSequence): number {
  if (a.sequence === b.sequence) {
    return 0;
  }
  if (a.sequence === null) {
    return 1;
  }
  if (b.sequence === null) {
    return -1;
  }
  return a.sequence - b.sequence;
}
