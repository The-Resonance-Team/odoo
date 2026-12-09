// Pure ports of the hr.version job and department computes that hr.employee
// inherits through _inherits. Source: odoo-old/addons/hr/models/hr_version.py:
// 230-244 (job title) and :705-729 (member of department).
// Odoo cases: odoo-old/addons/hr/tests/test_hr_employee.py (test_job_title,
// test_employee_member_of_department).

export interface JobTitleValues {
  readonly jobId: bigint | null;
  /** _origin.job_id, the stored job before the current value. */
  readonly originJobId: bigint | null;
  /** job_id.name, already translated by the caller. */
  readonly jobName: string | null;
  readonly isCustomJobTitle: boolean;
  readonly jobTitle: string | null;
}

/**
 * _compute_job_title (hr_version.py:230-234): only versions with a job are
 * computed; the title becomes the job name when the job changed or the title
 * is not custom, and stays otherwise.
 */
export function computeJobTitle(values: JobTitleValues): string | null {
  if (values.jobId === null) return values.jobTitle;
  if (values.originJobId !== values.jobId || !values.isCustomJobTitle) {
    return values.jobName;
  }
  return values.jobTitle;
}

export interface InverseJobTitleValues {
  readonly jobId: bigint | null;
  readonly jobName: string | null;
  readonly jobTitle: string | null;
}

/**
 * _inverse_job_title (hr_version.py:235-238): a title that differs from the
 * job name is custom. Without a job Odoo compares with False, so null values
 * compare equal.
 */
export function inverseJobTitle(values: InverseJobTitleValues): boolean {
  return (values.jobTitle ?? null) !== (values.jobName ?? null);
}

export interface CustomJobTitleValues {
  readonly jobId: bigint | null;
  readonly originJobId: bigint | null;
}

/**
 * _compute_is_custom_job_title (hr_version.py:240-244): only versions with a
 * job are computed, and a changed job resets the flag to false. Returns null
 * when there is nothing to assign.
 */
export function computeIsCustomJobTitle(values: CustomJobTitleValues): boolean | null {
  if (values.jobId === null) return null;
  if (values.originJobId !== values.jobId) return false;
  return null;
}

export interface MemberOfDepartmentValues {
  readonly departmentId: bigint | null;
  /** The current user employee's department, supplied by _get_valid_employee_for_user. */
  readonly activeDepartmentId: bigint | null;
  /** hr.department.child_ids per department. */
  readonly childIdsByDepartmentId: ReadonlyMap<bigint, readonly bigint[]>;
}

/**
 * _compute_part_of_department (hr_version.py:705-729): whether the version's
 * department is the current user employee's department or one of its
 * descendants. Without an active department every version is false. The
 * department hierarchy is walked with a visited set, so a cycle terminates
 * instead of recursing forever like Odoo's get_all_children would.
 */
export function computeMemberOfDepartment(values: MemberOfDepartmentValues): boolean {
  if (values.activeDepartmentId === null) return false;
  const departments = new Set<bigint>();
  const pending: bigint[] = [values.activeDepartmentId];
  while (pending.length > 0) {
    const departmentId = pending.pop() as bigint;
    if (departments.has(departmentId)) continue;
    departments.add(departmentId);
    for (const childId of values.childIdsByDepartmentId.get(departmentId) ?? []) {
      pending.push(childId);
    }
  }
  return values.departmentId !== null && departments.has(values.departmentId);
}
