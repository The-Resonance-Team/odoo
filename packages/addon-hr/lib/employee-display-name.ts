// Pure port of the hr.employee display-name compute.
// Source: odoo-old/addons/hr/models/hr_employee.py:1535-1541 and the base
// implementation it falls back to, odoo-old/odoo/orm/models.py:1503-1519,
// with Char.convert_to_display_name (odoo/orm/fields.py:1220-1222).

export interface EmployeeDisplayNameValues {
  /** Whether the current user can read hr.employee (self.browse().has_access('read')). */
  readonly hasReadAccess: boolean;
  /** hr.employee.name, related to resource_id.name. */
  readonly name?: string | null;
  /** display_name of the hr.employee.public record sharing the employee id. */
  readonly publicDisplayName?: string | null;
}

/**
 * _compute_display_name (hr_employee.py:1535-1541).
 *
 * With read access Odoo delegates to the base compute: _rec_name is 'name' on
 * hr.employee, and Char.convert_to_display_name returns the value as a string,
 * or False when it is empty. Without read access the employee copies the
 * public employee's display name. Access checks, the public model and the
 * per-record zip are the caller's; this function decides one record.
 */
export function computeEmployeeDisplayName(values: EmployeeDisplayNameValues): string | false {
  if (values.hasReadAccess) {
    return values.name ? String(values.name) : false;
  }
  return values.publicDisplayName ?? false;
}
