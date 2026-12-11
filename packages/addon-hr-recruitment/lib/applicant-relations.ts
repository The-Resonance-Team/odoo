// Pure ports of the hr.applicant company, department, stage and recruiter
// computes.
// Source: odoo-old/addons/hr_recruitment/models/hr_applicant.py (pinned
// 67611077d3ee)
//   _compute_company    :580-588
//   _compute_department :590-593
//   _compute_stage      :595-608
//   _compute_recruiter  :610-613
// Reads of hr.job, hr.department and hr.recruitment.stage stay in the caller:
// their values and rows are inputs. Ids are bigint; Odoo's empty many2one is
// null.

export interface CompanyValues {
  readonly jobId: bigint | null;
  readonly jobCompanyId: bigint | null;
  readonly departmentCompanyId: bigint | null;
  /** `self.env.company.id`, the final fallback. */
  readonly environmentCompanyId: bigint;
}

/**
 * `_compute_company` (:580-588): the department's company when it equals the
 * job's, else the job's, else the current company. Faithful quirk: a
 * department company without a job is discarded (the comparison against the
 * empty job company fails, and the job fallback needs a job).
 */
export function computeCompany(values: CompanyValues): bigint {
  let companyId: bigint | null = null;
  if (values.departmentCompanyId === values.jobCompanyId) {
    companyId = values.departmentCompanyId;
  }
  if (companyId == null && values.jobId != null) {
    companyId = values.jobCompanyId;
  }
  return companyId ?? values.environmentCompanyId;
}

/**
 * `_compute_department` (:590-593): the job's department (`.id` of an empty
 * recordset is False).
 */
export function computeDepartment(jobDepartmentId: bigint | null): bigint | null {
  return jobDepartmentId;
}

export interface StageRow {
  readonly id: bigint;
  readonly jobIds: readonly bigint[];
  readonly fold: boolean;
  readonly sequence: number;
}

export interface StageValues {
  readonly jobId: bigint | null;
  readonly stageId: bigint | null;
  /** The `hr.recruitment.stage` rows; the search is replayed here. */
  readonly stages: readonly StageRow[];
}

/**
 * `_compute_stage` (:595-608): a job without a stage gets its first open
 * stage, and no job clears the stage. The search domain
 * `['|', ('job_ids', '=', False), ('job_ids', '=', job), ('fold', '=', False)]`
 * uses the first stage of its sequence; a tie keeps the input order (SQL order
 * is unspecified).
 */
export function computeStage(values: StageValues): bigint | null {
  const jobId = values.jobId;
  if (jobId == null) return null;
  if (values.stageId != null) return values.stageId;

  let firstStage: StageRow | null = null;
  for (const stage of values.stages) {
    if (stage.fold) continue;
    if (stage.jobIds.length > 0 && !stage.jobIds.includes(jobId)) continue;
    if (firstStage == null || stage.sequence < firstStage.sequence) firstStage = stage;
  }
  return firstStage?.id ?? null;
}

/**
 * `_compute_recruiter` (:610-613): the job's recruiter. The job's own write
 * only reassigns ongoing applications (hr_job.py:348-378), which is outside
 * this compute.
 */
export function computeRecruiter(jobRecruiterId: bigint | null): bigint | null {
  return jobRecruiterId;
}
