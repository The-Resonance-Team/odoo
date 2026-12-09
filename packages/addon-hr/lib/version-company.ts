// Pure port of Odoo 20 hr.version company behavior.
// Source: odoo-old/addons/hr/models/hr_version.py
//   _compute_company_id :202-205

export interface VersionCompanyValues {
  /** `version.employee_id.company_id`; null without an employee (or no company). */
  readonly employeeCompanyId: bigint | null;
  /** `version.company_id` before the compute. */
  readonly currentCompanyId: bigint | null;
}

/**
 * _compute_company_id: a version of an employee takes the employee's company;
 * a contract template (no employee) keeps its company.
 */
export function computeVersionCompanyId(values: VersionCompanyValues): bigint | null {
  if (values.employeeCompanyId !== null) {
    return values.employeeCompanyId;
  }
  return values.currentCompanyId;
}
