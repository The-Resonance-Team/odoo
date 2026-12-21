/**
 * Pure company helpers of l10n_tr extensions
 * (odoo-old/addons/l10n_tr/models/res_company.py and ir_http.py).
 */

export interface TrSessionCompany {
  /** res.company id as used in ir.http session_info allowed_companies keys. */
  readonly id: number | bigint;
  /** account_fiscal_country_id.code; null when no fiscal country is set. */
  readonly fiscalCountryCode: string | null;
}

/**
 * ir.http.session_info (models/ir_http.py:7-14): every allowed company entry
 * gets `country_code` = its fiscal country code, so localization-specific
 * buttons can be shown on list views. Keys stringify the company id like the
 * JSON session does.
 */
export function allowedCompanyCountryCodes(
  companies: readonly TrSessionCompany[],
): Readonly<Record<string, string | null>> {
  const out: Record<string, string | null> = {};
  for (const company of companies) out[String(company.id)] = company.fiscalCountryCode;
  return out;
}

/**
 * res.company.l10n_tr_tax_office_id (models/res_company.py:6-13) is a
 * related field to partner_id.l10n_tr_tax_office_id with readonly=False:
 * reading returns the partner's value, writing delegates to the partner.
 * This projects the read side; the write side needs the ORM.
 */
export function companyTaxOfficeId(
  partnerTaxOfficeId: bigint | number | null | undefined,
): bigint | number | null {
  return partnerTaxOfficeId ?? null;
}
