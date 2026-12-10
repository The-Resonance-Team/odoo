// Pure ports of the hr.leave company and department computes.
// Source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   _compute_department_id :853-856
//   _compute_company_id    :1144-1147

export interface CompanyIdInput {
  /** `employee_company_id` (related to `employee_id.company_id`). */
  readonly employeeCompanyId: bigint | null;
  /** `department_id.company_id`. */
  readonly departmentCompanyId: bigint | null;
  /** `env.company`. */
  readonly environmentCompanyId: bigint;
}

/**
 * `_compute_company_id` (hr_leave.py:1144-1147): the employee company, else
 * the department company, else the environment company.
 */
export function computeCompanyId(input: CompanyIdInput): bigint {
  return input.employeeCompanyId ?? input.departmentCompanyId ?? input.environmentCompanyId;
}

/**
 * `_compute_department_id` (hr_leave.py:853-856): the department of the
 * employee. The field is readonly=False, so a caller may override it; the
 * port returns the computed value.
 */
export function computeDepartmentId(employeeDepartmentId: bigint | null): bigint | null {
  return employeeDepartmentId;
}
