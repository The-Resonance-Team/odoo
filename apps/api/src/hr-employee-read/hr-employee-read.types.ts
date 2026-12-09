import type { CalendarDate } from '@odoo/addon-hr';

/** Read one HR employee aggregate by id. */
export interface HrEmployeeReadInput {
  readonly id: bigint;
  /** Language for translated department and job names, default en_US. */
  readonly language?: string;
  /**
   * Today for the version period state, an ISO calendar date. Defaults to the
   * UTC date; Odoo uses context_today in the user's timezone, which is not
   * modelled here.
   */
  readonly today?: CalendarDate;
}

/** The employee's res.company. */
export interface HrCompanyRead {
  readonly id: bigint;
  readonly name: string;
}

/** The latest version's hr.department, normalized with addon-hr. */
export interface HrDepartmentRead {
  readonly id: bigint;
  readonly parentId: bigint | null;
  /** hr.department.name translated for the requested language. */
  readonly name: string | null;
  /** hr.department._compute_complete_name (addon-hr). */
  readonly completeName: string;
  /** hr.department._compute_display_name (addon-hr), hierarchical naming on. */
  readonly displayName: string;
}

/** The latest version's hr.job. */
export interface HrJobRead {
  readonly id: bigint;
  readonly name: string | null;
}

/**
 * The employee's latest active hr.version, normalized with addon-hr.
 * "Latest" is the active version with the greatest date_version (id
 * descending on a tie). Odoo's current_version_id also filters
 * date_version <= today and falls back to the earliest version when every
 * version is in the future; that selection is not modelled, but the period
 * state below lets a caller tell a current version from a future or past one.
 */
export interface HrEmployeeVersionRead {
  readonly id: bigint;
  readonly dateVersion: CalendarDate;
  readonly contractDateStart: CalendarDate | null;
  readonly contractDateEnd: CalendarDate | null;
  readonly departmentId: bigint | null;
  readonly jobId: bigint | null;
  /** job_id.name translated, the input of _compute_job_title. */
  readonly jobName: string | null;
  /** Stored job_title before the compute. */
  readonly storedJobTitle: string | null;
  /** hr.version._compute_job_title (addon-hr). */
  readonly jobTitle: string | null;
  /** Stored is_custom_job_title; the compute assigns nothing when the job did not change. */
  readonly isCustomJobTitle: boolean;
  /** hr.version._compute_company_id (addon-hr): the employee's company. */
  readonly companyId: bigint | null;
  /** Stored company_id, kept for comparison with the computed one. */
  readonly storedCompanyId: bigint | null;
  /** Stored wage as exact DECIMAL text; null is Odoo's unset Monetary. */
  readonly storedWage: string | null;
  /** hr.version._get_contract_wage (addon-hr); false is Odoo's unset Monetary. */
  readonly contractWage: number | false;
  /** hr.version._compute_dates (addon-hr), inclusive. */
  readonly dateStart: CalendarDate;
  readonly dateEnd: CalendarDate | null;
  /** _compute_is_current (addon-hr). */
  readonly isCurrent: boolean;
  /** _compute_is_past (addon-hr). */
  readonly isPast: boolean;
  /** _compute_is_future (addon-hr). */
  readonly isFuture: boolean;
}

/** One HR employee aggregate: employee, company, department, job and latest version. */
export interface HrEmployeeReadResult {
  readonly id: bigint;
  readonly name: string | null;
  readonly active: boolean;
  /**
   * hr.employee._compute_display_name (addon-hr) with read access, as the
   * service is trusted internal code. The public-employee fallback is not
   * read; false is Odoo's empty name.
   */
  readonly displayName: string | false;
  readonly workEmail: string | null;
  readonly workPhone: string | null;
  readonly company: HrCompanyRead;
  /** From the latest version, like Odoo's inherited department_id. */
  readonly department: HrDepartmentRead | null;
  /** From the latest version, like Odoo's inherited job_id. */
  readonly job: HrJobRead | null;
  readonly latestVersion: HrEmployeeVersionRead | null;
}
