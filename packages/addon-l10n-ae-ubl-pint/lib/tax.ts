// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_tax.py:27-36
//
// The available tax category and exemption reason codes are per-country
// field values. The country is a plain code and the parent selections are
// inputs, since the base fields are storage.

import { AE_EXEMPTION_REASON_CODES, AE_TAX_CATEGORY_CODES } from './constants';

/**
 * _compute_ubl_cii_available_tax_category_codes override
 * (account_tax.py:27-31): an AE tax offers the aligned UNCL5305 codes, any
 * other country keeps the parent selection.
 */
export function getAeAvailableTaxCategoryCodes(
  countryCode: string | null | undefined,
  baseCodes: readonly string[],
): readonly string[] {
  return countryCode === 'AE' ? AE_TAX_CATEGORY_CODES : baseCodes;
}

/**
 * _compute_ubl_cii_available_tax_exemption_reason_codes override
 * (account_tax.py:33-36): an AE tax offers the four AE exemption reasons,
 * any other country keeps the parent selection.
 */
export function getAeAvailableTaxExemptionReasonCodes(
  countryCode: string | null | undefined,
  baseCodes: readonly string[],
): readonly string[] {
  return countryCode === 'AE' ? AE_EXEMPTION_REASON_CODES.map(([code]) => code) : baseCodes;
}
