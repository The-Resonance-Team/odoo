// Pure ports of the website_hr_recruitment applicant form values.
// Source: odoo-old/addons/website_hr_recruitment/models/hr_applicant.py:16-30
// (pinned Odoo 20 checkout). The env search, the sudo() and the ORM create stay
// in the caller.

export interface RecruitmentStage {
  readonly id: bigint;
  readonly fold: boolean;
  /** `job_ids`; an empty list means the stage applies to every job. */
  readonly jobIds: readonly bigint[];
  readonly sequence: number;
}

/** Normalize a form id value the way Odoo's integer field would hold it. */
function toId(value: unknown): bigint {
  if (typeof value === 'bigint') {
    return value;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return BigInt(Math.trunc(value));
  }
  throw new TypeError(`expected a record id, got ${String(value)}`);
}

/**
 * The stage search of `website_form_input_filter`
 * (models/hr_applicant.py:24-27): not folded, and either generic (no job) or
 * linked to the job, ordered by sequence ascending, limit 1. A sequence tie
 * keeps the caller's order because the SQL order does not define one.
 */
export function selectRecruitmentStage(
  stages: readonly RecruitmentStage[],
  jobId: bigint,
): RecruitmentStage | null {
  let first: RecruitmentStage | null = null;
  for (const stage of stages) {
    if (stage.fold) {
      continue;
    }
    if (stage.jobIds.length > 0 && !stage.jobIds.includes(jobId)) {
      continue;
    }
    if (first === null || stage.sequence < first.sequence) {
      first = stage;
    }
  }
  return first;
}

export type WebsiteFormFilterResult =
  | { readonly ok: true; readonly values: Record<string, unknown> }
  | { readonly ok: false; readonly error: 'The job opportunity has been closed.' };

/**
 * `website_form_input_filter` (models/hr_applicant.py:16-30): a partner id
 * drops the posted email and phone (the partner owns them), a closed job is
 * refused, and an open job gets the first applicable stage. Odoo mutates the
 * values and raises UserError; the port returns a copy or the error.
 */
export function filterWebsiteFormInput(
  values: Readonly<Record<string, unknown>>,
  context: { readonly jobActive: boolean; readonly stages: readonly RecruitmentStage[] },
): WebsiteFormFilterResult {
  const filtered: Record<string, unknown> = { ...values };
  if (Object.hasOwn(filtered, 'partner_id')) {
    delete filtered.email_from;
    delete filtered.partner_phone;
  }
  const jobId = filtered.job_id;
  if (jobId) {
    if (!context.jobActive) {
      return { ok: false, error: 'The job opportunity has been closed.' };
    }
    const stage = selectRecruitmentStage(context.stages, toId(jobId));
    if (stage) {
      filtered.stage_id = stage.id;
    }
  }
  return { ok: true, values: filtered };
}
