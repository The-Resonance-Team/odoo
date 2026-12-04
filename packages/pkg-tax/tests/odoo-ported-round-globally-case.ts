// Shape of a ported `assert_taxes_computation(..., rounding_method='round_globally')` call.
import type { GroupTaxInput, TaxInput } from '@odoo/pkg-tax';

export interface RoundGloballyCase {
  name: string;
  taxes: (TaxInput | GroupTaxInput)[];
  priceUnit: number;
  quantity?: number;
  /** `excluded_special_modes`: the special-mode checks Odoo skips for this call. */
  excludedSpecialModes?: ('total_excluded' | 'total_included')[];
  excludedTaxIds?: number[];
  expected: {
    totalIncluded: number;
    totalExcluded: number;
    taxesData: [base: number, taxAmount: number][];
  };
}

/** `percent_tax` / `division_tax` / `fixed_tax`: every new tax has sequence 1. */
export const leaf = (
  id: number,
  amountType: TaxInput['amountType'],
  amount: number,
  extra: Partial<TaxInput> = {},
): TaxInput => ({ id, sequence: 1, amount, amountType, includeBaseAmount: false, ...extra });
