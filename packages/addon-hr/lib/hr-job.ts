// Pure port of Odoo 20 hr.job master-data behavior.
// Source: odoo-old/addons/hr/models/hr_job.py (pinned 67611077d3ee).
// Recordsets, ORM context, mail and SQL stay in the caller: these functions
// only decide a value or return the message Odoo would raise.

import { isCompanyConsistent } from './company-check';

export interface JobEmployeeValues {
  /** `_read_group([('job_id', 'in', ids)], ['job_id'], ['__count'])` for this job. */
  readonly employeeCount: number;
  readonly noOfRecruitment: number;
}

export interface JobEmployees {
  readonly noOfEmployee: number;
  readonly expectedEmployees: number;
}

/**
 * `_compute_employees` (hr_job.py:56-62): current employees plus the
 * recruitment target. The `_read_group` count is an input and already applies
 * the active test to archived employees.
 */
export function computeJobEmployees(values: JobEmployeeValues): JobEmployees {
  return {
    noOfEmployee: values.employeeCount,
    expectedEmployees: values.employeeCount + values.noOfRecruitment,
  };
}

export interface RecruiterCandidate {
  readonly userId: bigint | null;
  /** `user_id.share`. */
  readonly userShare: boolean;
}

/**
 * `_recruiter_domain` (hr_job.py:13-17): a recruiter is a set, non-share
 * user. An unset user does not match `user_id.share = False` (SQL NULL).
 */
export function isRecruiterEligible(candidate: RecruiterCandidate): boolean {
  return candidate.userId != null && !candidate.userShare;
}

/**
 * `_no_of_recruitment_positive` (hr_job.py:51-54):
 * `CHECK(no_of_recruitment >= 0)`; a NULL passes the SQL check.
 */
export function checkJobRecruitmentCount(noOfRecruitment: number | null): string | null {
  if (noOfRecruitment != null && noOfRecruitment < 0) {
    return 'The expected number of new employees must be positive.';
  }
  return null;
}

export interface JobNameValues {
  readonly name: string;
  readonly companyId: bigint;
  readonly departmentId: bigint | null;
}

/**
 * `_name_company_uniq` (hr_job.py:47-50): unique(name, company_id,
 * department_id). `existingJobs` are the other rows; the caller excludes the
 * record itself. PostgreSQL treats NULLs as distinct, so two jobs with no
 * department never conflict even with the same name and company.
 */
export function checkJobNameUnique(
  job: JobNameValues,
  existingJobs: Iterable<JobNameValues>,
): string | null {
  for (const other of existingJobs) {
    if (other.name !== job.name || other.companyId !== job.companyId) {
      continue;
    }
    if (job.departmentId == null || other.departmentId == null) {
      continue;
    }
    if (other.departmentId === job.departmentId) {
      return 'The name of the job position must be unique per department in company!';
    }
  }
  return null;
}

export interface JobCompanyValues {
  readonly companyId: bigint | null;
  /** `department_id.company_id`; omit when there is no department. */
  readonly departmentCompanyId?: bigint | null;
  /** `recruiter_id.company_id`; omit when there is no recruiter. */
  readonly recruiterCompanyId?: bigint | null;
}

/**
 * `company_id` is required (hr_job.py:43) and `department_id`/`recruiter_id`
 * carry `check_company=True` (:42, :31-41), through `_check_company`
 * (odoo/orm/models.py:3351-3441). The port returns a short descriptor instead
 * of Odoo's full UserError report; the caller raises.
 */
export function checkJobCompany(values: JobCompanyValues): string | null {
  if (values.companyId == null) {
    return 'The job position must belong to a company.';
  }
  if (
    values.departmentCompanyId !== undefined &&
    !isCompanyConsistent(values.companyId, values.departmentCompanyId)
  ) {
    return 'The department of the job position belongs to another company.';
  }
  if (
    values.recruiterCompanyId !== undefined &&
    !isCompanyConsistent(values.companyId, values.recruiterCompanyId)
  ) {
    return 'The recruiter of the job position belongs to another company.';
  }
  return null;
}
