// Public-administration partner flag behind the Italian e-invoicing sale
// fields.
//
// Source: odoo-old/addons/l10n_it_edi_sale/models/sale_order.py:30-37 and
// odoo-old/addons/l10n_it_edi/models/res_partner.py:34-37.
//
// addon-l10n-it-edi is not on this branch, so its
// `_l10n_it_edi_is_public_administration` port is not imported; the same
// expression is implemented here as a pure function of plain values.

export interface ItPaPartnerInput {
  /** `partner.country_id.code`. */
  readonly countryCode?: string | false | null;
  /** `partner.l10n_it_pa_index`, the SDI destination code. */
  readonly paIndex?: string | false | null;
}

/**
 * `_l10n_it_edi_is_public_administration` (res_partner.py:34-37): an Italian
 * partner with a 6-character destination code. Odoo calls `ensure_one()`;
 * this decides one partner's values.
 */
export function isPublicAdministration(partner: ItPaPartnerInput): boolean {
  return partner.countryCode === 'IT' && (partner.paIndex || '').length === 6;
}

/**
 * `_compute_l10n_it_partner_pa` (sale_order.py:33-37): the flag that shows the
 * origin-document fields, computed on `partner_id.commercial_partner_id`.
 * A null or undefined partner stands for Odoo's empty recordset and yields
 * false; a 7-character destination code marks a public body as well.
 */
export function computeSaleOrderPartnerPa(partner: ItPaPartnerInput | null | undefined): boolean {
  if (!partner) return false;
  return isPublicAdministration(partner) || (partner.paIndex || '').length === 7;
}
