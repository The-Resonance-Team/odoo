import { isSeFiscalCountry } from './country';

/**
 * The Swedish organization number shown on res.company, computed from VAT.
 *
 * Port of res.company._compute_org_number (l10n_se/models/res_company.py:
 * 13-22, depends on vat). Odoo strips every non-digit (Python \\D keeps
 * Unicode decimal digits), drops the two VAT check digits, then inserts '-'
 * after the sixth digit: 'SE810354746201' -> '8103547462' -> '810354-7462'.
 * A non-SE fiscal country or an empty VAT yields ''.
 */
export interface SeOrgNumberInput {
  /** company.vat, including its country prefix when present. */
  readonly vat: string | null | undefined;
  /** company.account_fiscal_country_id.code. */
  readonly fiscalCountryCode: string | null | undefined;
}

export function computeSeOrgNumber(input: SeOrgNumberInput): string {
  if (!isSeFiscalCountry(input.fiscalCountryCode) || !input.vat) {
    return '';
  }
  const digits = [...input.vat].filter((char) => /\p{Nd}/u.test(char)).join('');
  const withoutCheckDigits = digits.slice(0, -2);
  return withoutCheckDigits.slice(0, 6) + '-' + withoutCheckDigits.slice(6);
}
