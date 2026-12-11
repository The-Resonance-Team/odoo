// Pure port of the hr.applicant display-name compute.
// Source: odoo-old/addons/hr_recruitment/models/hr_applicant.py (pinned
// 67611077d3ee), _compute_display_name :948-956, and the base compute in
// odoo-old/odoo/orm/models.py:1504-1516.

export interface DisplayNameValues {
  /** `env.context['show_partner_name']`. */
  readonly showPartnerName: boolean;
  readonly partnerName: string | null;
}

/**
 * `_compute_display_name` (:948-956): with the context flag the name is
 * partner_name, without it the base compute reads `_rec_name` (also
 * partner_name) through `Char.convert_to_display_name` (`str(value) if value
 * else False`). Both branches therefore agree for hr.applicant, and null
 * models Odoo's False.
 */
export function computeDisplayName(values: DisplayNameValues): string | null {
  return values.partnerName || null;
}
