// Negative-line handling shared by the e-Faktur payload and download checks.
// Source: odoo-old/addons/l10n_id_efaktur_coretax/models/account_move_line.py:10-16
// (_l10n_id_coretax_is_negative_line) and
// models/account_move.py:419-443 (_l10n_id_coretax_dispatch_negative_lines).

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

/**
 * `_l10n_id_coretax_is_negative_line` (account_move_line.py:10-16): a line is
 * negative when its subtotal compares below zero at the currency rounding.
 */
export function isNegativeLine(priceSubtotal: number, currencyRounding: number): boolean {
  return compareCurrencyAmounts(priceSubtotal, 0, currencyRounding) < 0;
}

/** A base line as the addon-side discount pre-step sees it. */
export interface EfakturDiscountBaseLine {
  readonly taxIds: readonly string[];
  readonly displayType: string;
  readonly specialType: string | null;
  readonly isNegative: boolean;
}

/**
 * The addon-specific head of `_l10n_id_coretax_dispatch_negative_lines`
 * (account_move.py:431-437): keep base lines with taxes and product display
 * type, and mark every untyped negative line as a global discount. The actual
 * distribution is account.tax's and is not ported.
 */
export function markNegativeLinesAsGlobalDiscount<T extends EfakturDiscountBaseLine>(
  baseLines: readonly T[],
): T[] {
  return baseLines
    .filter((line) => line.taxIds.length > 0 && line.displayType === 'product')
    .map((line) =>
      !line.specialType && line.isNegative ? { ...line, specialType: 'global_discount' } : line,
    );
}

/**
 * The tail of `_l10n_id_coretax_dispatch_negative_lines` (account_move.py:439-443):
 * after distribution, any line whose total still compares below zero could not
 * be absorbed. Input totals are in company currency.
 */
export function remainingNegativeBaseLines<T extends { readonly totalExcluded: number }>(
  baseLines: readonly T[],
  companyCurrencyRounding: number,
): T[] {
  return baseLines.filter(
    (line) => compareCurrencyAmounts(line.totalExcluded, 0, companyCurrencyRounding) < 0,
  );
}
