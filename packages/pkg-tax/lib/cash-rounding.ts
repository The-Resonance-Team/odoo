// The cash rounding part of `_get_tax_totals_summary` (odoo-old/addons/account/models/account_tax.py:2959-3016).
//
// Floating point: the totals are rounded after the sum (`currency.round(base + tax)`), the delta is
// `expected - total` with its float noise, the rate is `abs(total_currency / total) if total else 0.0`
// and the company delta is `company.round(delta / rate) if rate else 0.0`, in that order. The biggest
// tax is the FIRST maximum (Python `max` keeps the first on ties), found with a strict `>` scan.

import { floatIsZero, floatRound } from '@odoo/pkg-currency/float-round';

import { roundWith } from './base-line-details';

import type {
  BaseLineWithDetails,
  CashRoundingInput,
  CompanyInput,
  CurrencyInput,
  TaxTotalsSubtotal,
  TaxTotalsSummary,
  TaxTotalsTaxGroup,
} from './document-types';

export const UNTAXED_AMOUNT_LABEL = 'Untaxed Amount';

/**
 * Applies the cash rounding to the summary (before the base amounts lose it), like Odoo. `subtotals` is
 * the label map the summary was built from, so a missing "Untaxed Amount" subtotal is left alone.
 */
export function applyCashRounding(
  summary: TaxTotalsSummary,
  subtotals: ReadonlyMap<string, TaxTotalsSubtotal>,
  baseLines: readonly BaseLineWithDetails[],
  currency: CurrencyInput,
  company: CompanyInput,
  cashRounding: CashRoundingInput | null | undefined,
): void {
  const cashRoundingLines = baseLines.filter(
    (baseLine) => baseLine.specialType === 'cash_rounding',
  );
  if (cashRoundingLines.length > 0) {
    summary.cashRoundingBaseAmountCurrency = 0.0;
    summary.cashRoundingBaseAmount = 0.0;
    for (const baseLine of cashRoundingLines) {
      const details = baseLine.taxDetails;
      summary.cashRoundingBaseAmountCurrency += details.totalExcludedCurrency;
      summary.cashRoundingBaseAmount += details.totalExcluded;
    }
    return;
  }
  if (!cashRounding) return;

  // Round first so cash rounding doesn't inflate a sub-unit float residue.
  const totalAmountCurrency = roundWith(
    currency,
    summary.baseAmountCurrency + summary.taxAmountCurrency,
  );
  const totalAmount = roundWith(company.currency, summary.baseAmount + summary.taxAmount);
  const expectedTotalAmountCurrency = floatRound(totalAmountCurrency, {
    precisionRounding: cashRounding.rounding,
    roundingMethod: cashRounding.roundingMethod,
  });
  const deltaCurrency = expectedTotalAmountCurrency - totalAmountCurrency;
  const rate = totalAmount !== 0 ? Math.abs(totalAmountCurrency / totalAmount) : 0.0;
  const delta = rate !== 0 ? roundWith(company.currency, deltaCurrency / rate) : 0.0;
  if (floatIsZero(deltaCurrency, { precisionRounding: currency.rounding })) return;

  if (cashRounding.strategy === 'add_invoice_line') {
    summary.cashRoundingBaseAmountCurrency = deltaCurrency;
    summary.cashRoundingBaseAmount = delta;
    summary.baseAmountCurrency += deltaCurrency;
    summary.baseAmount += delta;
    const untaxed = subtotals.get(UNTAXED_AMOUNT_LABEL);
    if (untaxed) {
      untaxed.baseAmountCurrency += deltaCurrency;
      untaxed.baseAmount += delta;
    }
  } else if (cashRounding.strategy === 'biggest_tax') {
    let maxSubtotal: TaxTotalsSubtotal | undefined;
    let maxGroup: TaxTotalsTaxGroup | undefined;
    for (const subtotal of summary.subtotals) {
      for (const group of subtotal.taxGroups) {
        if (floatIsZero(group.taxAmountCurrency, { precisionRounding: currency.rounding }))
          continue;
        if (!maxGroup || group.taxAmountCurrency > maxGroup.taxAmountCurrency) {
          maxSubtotal = subtotal;
          maxGroup = group;
        }
      }
    }
    // No tax: the cash rounding fails and leaves no delta.
    if (!maxGroup || !maxSubtotal) return;
    maxGroup.taxAmountCurrency += deltaCurrency;
    maxGroup.taxAmount += delta;
    maxSubtotal.taxAmountCurrency += deltaCurrency;
    maxSubtotal.taxAmount += delta;
    summary.taxAmountCurrency += deltaCurrency;
    summary.taxAmount += delta;
    summary.hasBiggestTaxCashRounding = true;
  }
}
