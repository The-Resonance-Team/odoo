// Pure ports of the hr.job recruitment relations and defaults.
// Source: odoo-old/addons/hr_recruitment/models/hr_job.py (pinned 67611077d3ee).
// The ORM searches, the alias machinery and the record writes stay in the
// caller: these functions only decide the value Odoo would assign.

/**
 * `_compute_company_partner_id` (:329-332):
 * `company_id.partner_id or env.company.partner_id`. An empty company partner
 * falls back to the current company partner.
 */
export function computeCompanyPartnerId(values: {
  readonly companyPartnerId: bigint | null;
  readonly currentCompanyPartnerId: bigint | null;
}): bigint | null {
  return values.companyPartnerId ?? values.currentCompanyPartnerId;
}

export interface AliasDefaultsValues {
  /** `ast.literal_eval(alias_defaults or "{}")`. */
  readonly existingDefaults: Readonly<Record<string, unknown>>;
  readonly jobId: bigint;
  /** `department_id.id`. */
  readonly departmentId: bigint | null;
  /** `department_id.company_id.id`. */
  readonly departmentCompanyId: bigint | null;
  /** `company_id.id`. */
  readonly companyId: bigint | null;
  /** `recruiter_id.id`. */
  readonly recruiterId: bigint | null;
}

/**
 * `_alias_get_creation_values` (:311-322): the alias defaults updated with
 * the job, department, company and recruiter. The company is the department
 * company when set, else the job company (`or`; ids are positive).
 */
export function computeAliasDefaults(
  values: AliasDefaultsValues,
): Readonly<Record<string, unknown>> {
  return {
    ...values.existingDefaults,
    job_id: values.jobId,
    department_id: values.departmentId,
    company_id: values.departmentCompanyId ?? values.companyId,
    recruiter_id: values.recruiterId,
  };
}

export interface RecruitmentStageRef {
  readonly id: bigint;
  readonly sequence: number;
  /** `job_ids`; empty means the stage applies to every job. */
  readonly jobIds: readonly bigint[];
}

/**
 * `_get_first_stage` (:254-259): the stage of `job_ids = job` or of no job,
 * ordered by `sequence asc`, limit 1. The port keeps the input order on a
 * sequence tie; the SQL order does not define a tie-break.
 */
export function getFirstStage(
  stages: readonly RecruitmentStageRef[],
  jobId: bigint,
): RecruitmentStageRef | null {
  let first: RecruitmentStageRef | null = null;
  for (const stage of stages) {
    if (stage.jobIds.length > 0 && !stage.jobIds.includes(jobId)) {
      continue;
    }
    if (first === null || stage.sequence < first.sequence) {
      first = stage;
    }
  }
  return first;
}

export interface DefaultAddressValues {
  /** The last job used in the current companies, null when there is none. */
  readonly lastUsedJob: { readonly addressId: bigint | null } | null;
  /** `env.company.partner_id`. */
  readonly companyPartnerId: bigint | null;
}

/**
 * `_default_address_id` (:16-22): the last used job address, else the
 * current company partner. A last used job without an address returns null;
 * Odoo does not fall back in that branch.
 */
export function computeDefaultAddressId(values: DefaultAddressValues): bigint | null {
  return values.lastUsedJob !== null ? values.lastUsedJob.addressId : values.companyPartnerId;
}

export interface SalaryRange {
  readonly salaryMin: number;
  readonly salaryMax: number;
}

/**
 * `_onchange_salary` (:324-327): swap the bounds when the minimum exceeds
 * the maximum.
 */
export function computeSalaryRange(range: SalaryRange): SalaryRange {
  if (range.salaryMin > range.salaryMax) {
    return { salaryMin: range.salaryMax, salaryMax: range.salaryMin };
  }
  return { salaryMin: range.salaryMin, salaryMax: range.salaryMax };
}
