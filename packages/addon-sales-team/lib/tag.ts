// Pure port of Odoo 20 sales_team crm.tag master data.
// Source: odoo-old/addons/sales_team/models/crm_tag.py (pinned 67611077d3ee).
// Recordsets, the ORM, translations and DML stay in the caller; these
// functions only decide a value.

/** randint(1, 11) bounds (:12), both included. */
export const CRM_TAG_COLOR_MIN = 1;
export const CRM_TAG_COLOR_MAX = 11;

/**
 * _get_default_color (:12): draws randint(1, 11), with the random source
 * as an input.
 */
export function computeTagDefaultColor(random: number): number {
  const span = CRM_TAG_COLOR_MAX - CRM_TAG_COLOR_MIN + 1;
  return CRM_TAG_COLOR_MIN + Math.floor(random * span);
}
