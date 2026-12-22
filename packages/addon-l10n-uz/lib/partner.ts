// Pure port of the l10n_uz res.partner company heuristic.
// Sources: odoo-old/addons/l10n_uz/models/res_partner.py:7-13 (the override)
// and odoo-old/odoo/addons/base/models/res_partner.py:942-960 (has_vat and the
// base _compute_is_company it falls back to).

/** Country code the override dispatches on (res_partner.py:9). */
export const UZ_COUNTRY_CODE = 'UZ';

/** A UZ VAT is exactly 9 characters (res_partner.py:11). */
export const UZ_VAT_LENGTH = 9;

export interface UzPartnerCompanyValues {
  /** `country_code`, the related country_id.code; null when no country. */
  readonly countryCode: string | null | undefined;
  /** Raw `vat` text; no trimming or prefix stripping happens in Odoo. */
  readonly vat: string | null | undefined;
  /** `commercial_partner_id == partner`: the partner is its own commercial entity. */
  readonly isCommercialPartner: boolean;
}

/**
 * `has_vat` (base res_partner.py:942-945): a non-empty VAT that is not one of
 * the placeholders '/', 'na' or 'NA'.
 */
export function hasVat(vat: string | null | undefined): boolean {
  return Boolean(vat) && vat !== '/' && vat !== 'na' && vat !== 'NA';
}

/**
 * The l10n_uz company test (res_partner.py:11): a 9-character VAT on the
 * commercial partner itself. Only meaningful where the override applies; a
 * 9-character VAT already implies has_vat, so no separate check is needed.
 */
export function isUzCompanyVat(
  vat: string | null | undefined,
  isCommercialPartner: boolean,
): boolean {
  return (vat?.length ?? 0) === UZ_VAT_LENGTH && isCommercialPartner;
}

/**
 * `_compute_is_company` for one partner (res_partner.py:7-13): UZ partners
 * with a VAT use the 9-character rule, every other partner (including UZ partners
 * without a VAT) keeps the base heuristic, which also requires a VAT on the
 * commercial partner itself (base res_partner.py:951-960).
 */
export function computeIsCompany(values: UzPartnerCompanyValues): boolean {
  if (values.countryCode === UZ_COUNTRY_CODE && hasVat(values.vat)) {
    return isUzCompanyVat(values.vat, values.isCommercialPartner);
  }
  return values.isCommercialPartner && hasVat(values.vat);
}
