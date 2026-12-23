import type { TaxUse, WithholdingTaxType } from './types';

/**
 * `EARNINGS_TAX_TYPES` (account_tax.py:4): the regimes whose withholdings
 * accumulate over the month.
 */
export const EARNINGS_TAX_TYPES = ['earnings', 'earnings_scale'] as const;

/** A regime that accumulates over the month. */
export type EarningsTaxType = (typeof EARNINGS_TAX_TYPES)[number];

/** `tax.l10n_ar_withholding_tax_type in EARNINGS_TAX_TYPES`. */
export function isEarningsRegime(
  withholdingTaxType: WithholdingTaxType | false | null | undefined,
): withholdingTaxType is EarningsTaxType {
  return (EARNINGS_TAX_TYPES as readonly unknown[]).includes(withholdingTaxType);
}

/** `account.tax` values `_check_l10n_ar_withholding_tax_type_alignment` reads (account_tax.py:46-57). */
export interface WithholdingTaxAlignmentValues {
  /** `country_id.code`, through `country_code`. */
  readonly countryCode: string | null;
  /** `is_withholding_tax`. */
  readonly isWithholdingTax: boolean;
  /** `l10n_ar_withholding_tax_type`; Odoo's False is null. */
  readonly withholdingTaxType: WithholdingTaxType | null;
  /** `l10n_ar_scale_id`. */
  readonly scaleId: bigint | null;
  /** `type_tax_use`. */
  readonly typeTaxUse: TaxUse;
  /** `l10n_ar_code`, the ARCA regime code. */
  readonly arcaCode: string | null;
  /** `display_name`, interpolated in the scale error message. */
  readonly displayName: string;
}

/**
 * `_check_l10n_ar_withholding_tax_type_alignment` (account_tax.py:46-57): a
 * tax of an Argentine company may only carry a regime when it withholds, an
 * earnings-scale regime needs its scale and an earnings regime withheld on the
 * purchase side needs its ARCA code. Returns the first Odoo ValidationError
 * message, or null; Odoo raises on the first failing tax of a recordset, so the
 * caller loops.
 */
export function checkWithholdingTaxTypeAlignment(
  tax: WithholdingTaxAlignmentValues,
): string | null {
  if (tax.countryCode !== 'AR') return null;
  if (tax.withholdingTaxType && !tax.isWithholdingTax) {
    return 'A tax cannot have an Argentine Withhold Type if it is not a withholding tax. Please, check the Withhold checkbox.';
  }
  if (tax.withholdingTaxType === 'earnings_scale' && !tax.scaleId) {
    return `The tax ${tax.displayName} withholds according to an earnings scale, please set the scale it uses.`;
  }
  if (isEarningsRegime(tax.withholdingTaxType) && tax.typeTaxUse === 'purchase' && !tax.arcaCode) {
    return 'The earnings tax type must have an ARCA Code.';
  }
  return null;
}

/** `account.tax` values `_l10n_ar_clean_regime_vals` reads and writes (account_tax.py:66-77). */
export interface WithholdingRegimeVals {
  readonly is_withholding_tax?: boolean;
  readonly l10n_ar_withholding_tax_type?: WithholdingTaxType | false;
  readonly type_tax_use?: TaxUse;
  readonly l10n_ar_code?: string | false;
  readonly [field: string]: unknown;
}

/**
 * `_l10n_ar_clean_regime_vals` (account_tax.py:66-77): drop the regime values a
 * saved tax no longer displays. `is_withholding_tax` defaults to true and
 * `type_tax_use` to 'purchase', like Odoo's `vals.get`. Returns a copy; Odoo
 * applies it on create and on write.
 */
export function cleanRegimeVals(vals: WithholdingRegimeVals): WithholdingRegimeVals {
  const cleaned: Record<string, unknown> = { ...vals };
  if (!(cleaned.is_withholding_tax ?? true)) {
    cleaned.l10n_ar_withholding_tax_type = false;
  }
  // vals.get('l10n_ar_withholding_tax_type', 'earnings'): an absent key means the default.
  const withholdingTaxType =
    cleaned.l10n_ar_withholding_tax_type === undefined
      ? 'earnings'
      : (cleaned.l10n_ar_withholding_tax_type as WithholdingTaxType | false);
  if (
    !isEarningsRegime(withholdingTaxType) ||
    (cleaned.type_tax_use ?? 'purchase') !== 'purchase'
  ) {
    // Only an earnings regime withheld on the purchase side identifies one.
    cleaned.l10n_ar_code = false;
  }
  return cleaned as WithholdingRegimeVals;
}
