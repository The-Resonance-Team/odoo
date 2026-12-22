// Pure port of the domains l10n_in_boe declares.
// Sources: odoo-old/addons/l10n_in_boe/wizard/l10n_in_boe_wizard.py:37,296
// (Odoo 20 @ 67611077d3ee).

/** An Odoo domain as data. Odoo `False` is the boolean false. */
export type BoeDomain = readonly (readonly [string, string, string | number | false])[];

/**
 * The `picking_ids` domain (l10n_in_boe_wizard.py:37):
 * `[('state', '=', 'done'), ('picking_type_id.code', '=', 'incoming'),
 * ('partner_id.commercial_partner_id', '=', source_partner_id)]`.
 * `source_partner_id` is a Many2one id, or False when it is empty.
 */
export function pickingDomain(commercialPartnerId: number | null): BoeDomain {
  return [
    ['state', '=', 'done'],
    ['picking_type_id.code', '=', 'incoming'],
    ['partner_id.commercial_partner_id', '=', commercialPartnerId ?? false],
  ];
}

/**
 * The `tax_ids` domain of a wizard line (l10n_in_boe_wizard.py:296):
 * `[('type_tax_use', '=', 'purchase')]`.
 */
export const PURCHASE_TAX_DOMAIN: BoeDomain = [['type_tax_use', '=', 'purchase']];
