/**
 * Proof-of-issuance propagation of the Korean sales localization.
 *
 * Odoo source: odoo-old/addons/l10n_kr_sale/models/sale_order.py:10-27 (the
 * sale.order field and _compute_l10n_kr_issuance_type). The selection list is
 * the parent localization's L10N_KR_ISSUANCE_TYPES
 * (odoo-old/addons/l10n_kr/models/res_partner.py:4-10, surfaced on the partner
 * at res_partner.py:16-20); it belongs to addon-l10n-kr, which is not on this
 * branch, so this package takes the value as a plain string instead of
 * redefining the list. ORM compute/store/readonly/init_storage wiring is not
 * ported.
 */

/** The sale.order field the localization adds (sale_order.py:10). */
export const KR_SALE_ISSUANCE_FIELD = 'l10n_kr_issuance_type';

export interface KrSaleIssuanceInput {
  /**
   * sale.order.country_code, related to
   * company_id.account_fiscal_country_id.code
   * (odoo-old/addons/sale/models/sale_order.py:436-438).
   */
  readonly countryCode: string | null | undefined;
  /**
   * partner_id.commercial_partner_id.l10n_kr_default_issuance_type; Odoo
   * False when the partner has no default.
   */
  readonly commercialPartnerDefault: string | null | undefined;
}

/**
 * _compute_l10n_kr_issuance_type (sale_order.py:22-27): a KR order takes the
 * commercial partner's default proof of issuance, any other fiscal country
 * clears it. Returns null for Odoo's False.
 */
export function computeKrSaleIssuanceType(input: KrSaleIssuanceInput): string | null {
  if (input.countryCode !== 'KR') return null;
  return input.commercialPartnerDefault ?? null;
}
