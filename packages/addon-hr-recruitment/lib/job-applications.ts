// Pure ports of the hr.job recruitment application counts.
// Source: odoo-old/addons/hr_recruitment/models/hr_job.py (pinned 67611077d3ee).
// The ORM searches and _read_group calls stay in the caller: applicant and
// employee rows are inputs and these functions apply the Odoo domain and
// aggregate per job, seeding every job at 0 like `result.get(job.id, 0)`.

/** The hr.applicant fields the count computes read. */
export interface ApplicantRow {
  /** `job_id`; null rows never match `job_id in ids`. */
  readonly jobId: bigint | null;
  readonly active: boolean;
  /** `refuse_reason_id`. */
  readonly refuseReasonId?: bigint | null;
  /** `stage_id`. */
  readonly stageId?: bigint | null;
  /** `date_closed`. */
  readonly dateClosed?: Date | string | null;
  /** `interviewer_ids`. */
  readonly interviewerIds?: readonly bigint[];
}

/** The hr.employee fields `_compute_employee_count` reads. */
export interface JobEmployeeRow {
  readonly jobId: bigint | null;
  readonly companyId: bigint | null;
  readonly active: boolean;
}

function countByJob<T extends { readonly jobId: bigint | null }>(
  jobIds: readonly bigint[],
  rows: readonly T[],
  matches: (row: T) => boolean,
): ReadonlyMap<bigint, number> {
  const counts = new Map<bigint, number>(jobIds.map((jobId) => [jobId, 0]));
  for (const row of rows) {
    if (row.jobId === null || !counts.has(row.jobId) || !matches(row)) {
      continue;
    }
    counts.set(row.jobId, (counts.get(row.jobId) ?? 0) + 1);
  }
  return counts;
}

/**
 * `_compute_application_count` (:224-228): applications per job. The
 * `_read_group` keeps the default active test, so archived applicants are
 * excluded; `applicants` is the searched row set and this function applies
 * that test.
 */
export function computeJobApplicationCount(
  jobIds: readonly bigint[],
  applicants: readonly ApplicantRow[],
): ReadonlyMap<bigint, number> {
  return countByJob(jobIds, applicants, (applicant) => applicant.active);
}

/**
 * `_compute_all_application_count` (:212-222): active applications plus
 * archived ones that carry a refuse reason. The call disables the active test
 * and spells the domain out (`| active=True, & active=False refuse_reason_id
 * != False`), which is `active or refuse_reason_id`.
 */
export function computeAllApplicationCount(
  jobIds: readonly bigint[],
  applicants: readonly ApplicantRow[],
): ReadonlyMap<bigint, number> {
  return countByJob(
    jobIds,
    applicants,
    (applicant) => applicant.active || applicant.refuseReasonId != null,
  );
}

/**
 * `_compute_open_application_count` (:230-237): active applications whose
 * stage is not a hired stage. The SQL `NOT IN` excludes a NULL stage, so an
 * applicant without a stage is not open.
 */
export function computeOpenApplicationCount(
  jobIds: readonly bigint[],
  applicants: readonly ApplicantRow[],
  hiredStageIds: ReadonlySet<bigint> | readonly bigint[],
): ReadonlyMap<bigint, number> {
  const hiredStages = new Set(hiredStageIds);
  return countByJob(
    jobIds,
    applicants,
    (applicant) =>
      applicant.active && applicant.stageId != null && !hiredStages.has(applicant.stageId),
  );
}

/**
 * `_compute_applicant_hired` (:296-304): active applications sitting in a
 * hired stage. The SQL `IN` excludes a NULL stage.
 */
export function computeApplicantHired(
  jobIds: readonly bigint[],
  applicants: readonly ApplicantRow[],
  hiredStageIds: ReadonlySet<bigint> | readonly bigint[],
): ReadonlyMap<bigint, number> {
  const hiredStages = new Set(hiredStageIds);
  return countByJob(
    jobIds,
    applicants,
    (applicant) =>
      applicant.active && applicant.stageId != null && hiredStages.has(applicant.stageId),
  );
}

/**
 * `_compute_no_of_hired_employee` (:111-124): applicants with a
 * `date_closed`, archived or not. The domain spells out both active values,
 * so the active test never applies: `| active=False, active=True`.
 */
export function computeNoOfHiredEmployee(
  jobIds: readonly bigint[],
  applicants: readonly ApplicantRow[],
): ReadonlyMap<bigint, number> {
  return countByJob(jobIds, applicants, (applicant) => applicant.dateClosed != null);
}

/**
 * `_compute_employee_count` (:239-252): active employees per job restricted
 * to the allowed companies. `company_id in ids` excludes a NULL company.
 */
export function computeEmployeeCount(
  jobIds: readonly bigint[],
  employees: readonly JobEmployeeRow[],
  allowedCompanyIds: readonly bigint[],
): ReadonlyMap<bigint, number> {
  const companies = new Set(allowedCompanyIds);
  return countByJob(
    jobIds,
    employees,
    (employee) =>
      employee.active && employee.companyId != null && companies.has(employee.companyId),
  );
}

/**
 * `_compute_old_application_count` (:306-309): applications that are not new.
 * `new_application_count` comes from the SQL compute (:261-294), which is out
 * of scope; it is an input here.
 */
export function computeOldApplicationCount(values: {
  readonly applicationCount: number;
  readonly newApplicationCount: number;
}): number {
  return values.applicationCount - values.newApplicationCount;
}

/**
 * `_compute_extended_interviewer_ids` (:153-164): union of the interviewers
 * of each job's active applicants. Odoo assigns `[(6, 0, list(set))]`; the
 * port returns the id set sorted ascending because a Python set has no order.
 */
export function computeExtendedInterviewerIds(
  jobIds: readonly bigint[],
  applicants: readonly ApplicantRow[],
): ReadonlyMap<bigint, readonly bigint[]> {
  const interviewersByJob = new Map<bigint, Set<bigint>>(
    jobIds.map((jobId) => [jobId, new Set<bigint>()]),
  );
  for (const applicant of applicants) {
    if (!applicant.active || applicant.jobId === null) {
      continue;
    }
    const interviewers = interviewersByJob.get(applicant.jobId);
    if (interviewers === undefined) {
      continue;
    }
    for (const interviewerId of applicant.interviewerIds ?? []) {
      interviewers.add(interviewerId);
    }
  }
  const result = new Map<bigint, readonly bigint[]>();
  for (const [jobId, interviewers] of interviewersByJob) {
    result.set(
      jobId,
      [...interviewers].sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
    );
  }
  return result;
}
