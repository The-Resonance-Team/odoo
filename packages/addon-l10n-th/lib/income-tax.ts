// Pure Thailand withholding income-tax type behavior.
//
// Source: odoo-old/addons/l10n_th/models/account_tax.py (Odoo 20 @
// 67611077d3ee): the selection :9-31 and the two onchanges :37-50.

/** `l10n_th_income_tax_type` selection (:11-28), used on the 50 Tawi report. */
export const TH_INCOME_TAX_TYPES: readonly (readonly [string, string])[] = [
  ['service', '40 (2) - Services'],
  ['commission', '40 (2) - Commission / Brokerage'],
  ['royalties', '40 (3) - Royalties'],
  ['interest', '40 (4) a - Interest'],
  ['dividend', '40 (4) b - Dividend'],
  ['rentals', '40 (5) - Rentals'],
  ['prof_fees', '40 (6) - Professional fees'],
  ['contract', '40 (7) - Contract'],
  ['transportation', '40 (8) - Transportation'],
  ['advertising', '40 (8) - Advertising'],
  ['insurance', '40 (8) - Non-life insurance'],
  ['public_actor', '40 (8) - Public Actor'],
  ['prize', '40 (8) - Prize'],
  ['hire_of_work', '40 (8) - Hire of Work'],
  ['others', 'Others'],
  ['na', 'Not Applicable'],
];

export interface ThIncomeTaxDependencies {
  readonly isWithholdingTax: boolean;
  readonly typeTaxUse: string;
  readonly countryCode: string | null;
  readonly incomeTaxType: string | null;
}

/**
 * `_onchange_l10n_th_income_tax_type_dependencies` (:37-42): the income type
 * only exists for a Thai purchase withholding tax; otherwise it is reset.
 * Returns the value to store (null is Odoo's False).
 */
export function thIncomeTaxTypeAfterDependencyChange(tax: ThIncomeTaxDependencies): string | null {
  if (!tax.isWithholdingTax || tax.typeTaxUse !== 'purchase' || tax.countryCode !== 'TH') {
    return null;
  }
  return tax.incomeTaxType;
}

export interface ThIncomeTaxTypeChange {
  readonly incomeTaxType: string | null;
  readonly incomeTaxTypeOthers: string | null;
}

/**
 * `_onchange_l10n_th_income_tax_type` (:44-50): the free-text "Other Type" is
 * cleared unless the type is 'others'. Returns the value to store.
 */
export function thIncomeTaxTypeOthersAfterChange(change: ThIncomeTaxTypeChange): string | null {
  return change.incomeTaxType === 'others' ? change.incomeTaxTypeOthers : null;
}
