// Port of Odoo 20 `account.tax.compute_all` for percent, price-excluded taxes with
// `round_per_line` in one currency.
// Source: odoo-old/addons/account/models/account_tax.py
//   compute_all :4872-4989, _get_tax_details :1142-1340,
//   _eval_tax_amount_price_excluded :1122, _flatten_taxes_and_sort_them :877.
//
// Floating point: the operation order below is Odoo's, so doubles are bit-identical.
// Every rounding goes through floatRound. Do not reorder sums or products, and keep the
// `+ 0` terms: in IEEE, -0 + 0 is +0, exactly as in Python.

import { floatRound } from '@odoo/pkg-currency/float-round';

import type { ComputeAllInput, ComputeAllResult, PercentTax, TaxData } from './types';

const DEFAULT_PRECISION_ROUNDING = 0.01;

function assertTracerScope(tax: PercentTax, roundingMethod: string): void {
  if (
    tax.amountType !== 'percent' ||
    tax.priceInclude !== false ||
    tax.includeBaseAmount !== false ||
    roundingMethod !== 'round_per_line'
  ) {
    throw new Error(
      `pkg-tax tracer supports only percent, price-excluded taxes with round_per_line (tax ${tax.id})`,
    );
  }
}

// sort_key in `_flatten_taxes_and_sort_them`: (sequence, id).
function bySequenceThenId(a: PercentTax, b: PercentTax): number {
  return a.sequence - b.sequence || a.id - b.id;
}

export function computeAll(input: ComputeAllInput): ComputeAllResult {
  const precisionRounding = input.precisionRounding ?? DEFAULT_PRECISION_ROUNDING;
  const roundingMethod = input.roundingMethod ?? 'round_per_line';
  const excluded = new Set(input.excludedTaxIds ?? []);
  for (const tax of input.taxes) assertTracerScope(tax, roundingMethod);

  const sortedTaxes = [...input.taxes]
    .sort(bySequenceThenId)
    .filter((tax) => !excluded.has(tax.id));

  // raw_base = quantity * price_unit, then float_round for round_per_line.
  const rawBase = floatRound(input.quantity * input.priceUnit, { precisionRounding });

  // extra_base_for_tax and extra_base_for_base are always 0.0 in this scope; Odoo still adds them.
  const extraBase = 0;
  const taxesData: TaxData[] = sortedTaxes.map((tax) => ({
    taxId: tax.id,
    baseAmount: rawBase + extraBase,
    // `raw_base * self.amount / 100.0`, left to right. The trailing `+ 0` is Odoo's
    // `tax_rep_data[...] += amounts_to_distribute` (account_tax.py:2490-2510), which turns -0 into +0
    // in the amount compute_all returns.
    taxAmount: floatRound(((rawBase + extraBase) * tax.amount) / 100.0, { precisionRounding }) + 0,
  }));

  let totalExcluded: number;
  let totalIncluded: number;
  const first = taxesData[0];
  if (first) {
    totalExcluded = first.baseAmount;
    // Python sum() starts from the int 0 and adds left to right.
    totalIncluded = totalExcluded + taxesData.reduce((sum, data) => sum + data.taxAmount, 0);
  } else {
    totalExcluded = totalIncluded = rawBase;
  }

  // compute_all rounds both totals with `currency.round` (context round_base defaults to True).
  return {
    totalExcluded: floatRound(totalExcluded, { precisionRounding }),
    totalIncluded: floatRound(totalIncluded, { precisionRounding }),
    taxesData,
  };
}
