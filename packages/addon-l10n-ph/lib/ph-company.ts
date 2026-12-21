/**
 * Company-side PH helpers, pure.
 *
 * Sources: l10n_ph/models/res_company.py:5-14 and
 * l10n_ph/models/base_document_layout.py:5-9.
 */

/**
 * res.company.l10n_ph_branch_code is related to partner_id.l10n_ph_branch_code
 * (res_company.py:8), so the company value is the partner's branch code,
 * including false when the partner has none.
 */
export function companyBranchCode(partnerBranchCode: string | false): string | false {
  return partnerBranchCode;
}

/** Fields the BIR document layout exposes from the company (base_document_layout.py:8-9). */
export const PH_DOCUMENT_LAYOUT_COMPANY_FIELDS = [
  'account_fiscal_country_id',
  'l10n_ph_is_vat_registered',
] as const;
