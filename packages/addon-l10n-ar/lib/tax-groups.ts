/**
 * AFIP tax-group codes of l10n_ar (models/account_tax_group.py:10-33).
 *
 * The selections are the ARCA catalogue values, and the classifiers are the
 * predicates the invoice and report helpers use (models/account_move.py).
 */

/** VAT ARCA codes (OperacionCondicionIVA). */
export const AR_VAT_AFIP_CODES: Readonly<Record<string, string>> = {
  '0': 'Not Applicable',
  '1': 'Untaxed',
  '2': 'Exempt',
  '3': '0%',
  '4': '10.5%',
  '5': '21%',
  '6': '27%',
  '8': '5%',
  '9': '2,5%',
};

/** Tribute ARCA codes (otros_Tributos). */
export const AR_TRIBUTE_AFIP_CODES: Readonly<Record<string, string>> = {
  '01': '01 - National Taxes',
  '02': '02 - Provincial Taxes',
  '03': '03 - Municipal Taxes',
  '04': '04 - Internal Taxes',
  '06': '06 - VAT perception',
  '07': '07 - IIBB perception',
  '08': '08 - Municipal Taxes Perceptions',
  '09': '09 - Other Perceptions',
  '99': '99 - Others',
};

/**
 * _l10n_ar_is_tax_group_vat (models/account_move.py:567-569): any VAT code,
 * including the string '0' (Python truthiness of a non-empty string).
 */
export function isVatTaxGroup(vatAfipCode: string | null | undefined): boolean {
  return Boolean(vatAfipCode);
}

/** _l10n_ar_is_tax_group_other_national_ind_tax (models/account_move.py:563-565). */
export function isOtherNationalIndTaxGroup(tributeAfipCode: string | null | undefined): boolean {
  return tributeAfipCode === '01' || tributeAfipCode === '04';
}

/** _l10n_ar_is_tax_group_iibb_perception (models/account_move.py:571-572). */
export function isIibbPerceptionTaxGroup(tributeAfipCode: string | null | undefined): boolean {
  return tributeAfipCode === '07';
}

/**
 * The grouping predicate of _l10n_ar_get_amounts
 * (models/account_move.py:327-330): a VAT code that is neither missing nor
 * 0/1/2 (not applicable, untaxed, exempt).
 */
export function isVatAfipCodeNot012(vatAfipCode: string | null | undefined): boolean {
  return !(
    vatAfipCode === null ||
    vatAfipCode === undefined ||
    ['0', '1', '2'].includes(vatAfipCode)
  );
}
