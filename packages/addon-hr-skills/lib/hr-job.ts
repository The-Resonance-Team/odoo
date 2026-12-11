// Pure port of the hr.job skill extension.
// Source: odoo-old/addons/hr_skills/models/hr_job.py (pinned 67611077d3ee).
// Recordsets, the ORM and DML stay in the caller.

export type JobSkillDomainLeaf = readonly [field: string, operator: string, value: unknown];
export type JobSkillDomain = readonly (JobSkillDomainLeaf | '&' | '|')[];

/** `job_skill_ids` domain (:8-13): only skills of active skill types. */
export const JOB_SKILL_TYPE_DOMAIN: JobSkillDomain = [['skill_type_id.active', '=', true]];

export interface JobSkillValidity {
  readonly id: bigint;
  /** `valid_to`; null is Odoo's False (open-ended). */
  readonly validTo: string | null;
}

/**
 * `_compute_current_job_skill_ids` (:26-32): a job skill is current when it
 * has no validity stop or it stops today or later. `today` is the caller's
 * `fields.Date.context_today` (YYYY-MM-DD).
 */
export function computeCurrentJobSkillIds(
  jobSkills: readonly JobSkillValidity[],
  today: string,
): bigint[] {
  return jobSkills
    .filter((skill) => skill.validTo === null || skill.validTo >= today)
    .map((skill) => skill.id);
}

/** Odoo raises NotImplementedError for an unsupported search operator (:35-36). */
export class UnsupportedJobSkillSearchOperator extends Error {
  constructor(operator: string) {
    super(`hr.job.skill search does not support the ${operator} operator`);
    this.name = 'UnsupportedJobSkillSearchOperator';
  }
}

function isDomain(value: readonly bigint[] | JobSkillDomain): value is JobSkillDomain {
  if (value.length === 0) {
    return false;
  }
  const first = value[0];
  return typeof first === 'string' || Array.isArray(first);
}

function validTodayDomain(): JobSkillDomain {
  return ['|', ['valid_to', '=', false], ['valid_to', '>=', 'today']];
}

/**
 * `_search_current_job_skill_ids` (:34-49): the domain searched on
 * hr.job.skill. `in` and `not in` both constrain `id in value` (the source
 * uses `in` for both, :46); `any` with a Domain ANDs that domain, and `any`
 * with any other value only keeps the validity test. The `_search` and the
 * returned filter domain are currentJobSkillFilterDomain.
 */
export function searchCurrentJobSkillDomain(
  operator: 'in' | 'not in',
  value: readonly bigint[],
): JobSkillDomain;
export function searchCurrentJobSkillDomain(operator: 'any', value: JobSkillDomain): JobSkillDomain;
export function searchCurrentJobSkillDomain(
  operator: string,
  value: readonly bigint[] | JobSkillDomain,
): JobSkillDomain;
export function searchCurrentJobSkillDomain(
  operator: string,
  value: readonly bigint[] | JobSkillDomain,
): JobSkillDomain {
  if (operator !== 'in' && operator !== 'not in' && operator !== 'any') {
    throw new UnsupportedJobSkillSearchOperator(operator);
  }
  const today = validTodayDomain();
  if (operator === 'any') {
    return isDomain(value) && value.length > 0 ? ['&', ...today, ...value] : today;
  }
  return ['&', ...today, ['id', 'in', value]];
}

/**
 * The returned domain of `_search_current_job_skill_ids` (:48-49):
 * `job_skill_ids in <ids matched by the hr.job.skill search>`.
 */
export function currentJobSkillFilterDomain(jobSkillIds: readonly bigint[]): JobSkillDomain {
  return [['job_skill_ids', 'in', jobSkillIds]];
}

export interface JobSkillLink {
  readonly skillId: bigint;
}

/**
 * `_compute_skill_ids` (:51-54): `job_skill_ids.skill_id` as a recordset
 * union: unique skill ids in first-seen order.
 */
export function computeSkillIds(jobSkills: readonly JobSkillLink[]): bigint[] {
  const ids: bigint[] = [];
  for (const skill of jobSkills) {
    if (!ids.includes(skill.skillId)) {
      ids.push(skill.skillId);
    }
  }
  return ids;
}

/**
 * `create` (:56-61) and `write` (:63-67): `current_job_skill_ids` commands
 * are prepended to `job_skill_ids` before `_get_transformed_commands`. The
 * transformation is DML and stays in the caller.
 */
export function mergeJobSkillCommands<T>(
  currentCommands: readonly T[],
  jobSkillCommands: readonly T[],
): T[] {
  return [...currentCommands, ...jobSkillCommands];
}
