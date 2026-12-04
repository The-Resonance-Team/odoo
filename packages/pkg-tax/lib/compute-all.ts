// Port of Odoo 20 `account.tax.compute_all` for percent, division and fixed taxes, price included
// or excluded, with `round_per_line` or `round_globally`, in one currency.
// Source: odoo-old/addons/account/models/account_tax.py
//   compute_all :4872-4989 and, of _add_accounting_data_to_base_line_tax_details :2470-2515, the single
//   100% repartition line. The taxes themselves come from `getTaxDetails`.
//
// Floating point: see get-tax-details.ts and repartition.ts. Every rounding goes through floatRound.

import { floatRound } from '@odoo/pkg-currency/float-round';

import { getTaxDetails } from './get-tax-details';
import { repartitionAmount } from './repartition';

import type { ComputeAllInput, ComputeAllResult } from './types';

const DEFAULT_PRECISION_ROUNDING = 0.01;

export function computeAll(input: ComputeAllInput): ComputeAllResult {
  const precisionRounding = input.precisionRounding ?? DEFAULT_PRECISION_ROUNDING;
  const details = getTaxDetails(input);
  // compute_all reads the raw amounts of `_add_tax_details_in_base_line` (rate 1.0) and rounds both
  // totals with `currency.round` (context round_base defaults to True).
  return {
    totalExcluded: floatRound(details.totalExcluded, { precisionRounding }),
    totalIncluded: floatRound(details.totalIncluded, { precisionRounding }),
    taxesData: details.taxesData.map((data) => ({
      taxId: data.tax.id,
      groupTaxId: data.groupTaxId,
      baseAmount: data.baseAmount,
      taxAmount: repartitionAmount(data.taxAmount, precisionRounding),
      priceInclude: data.originalPriceInclude,
    })),
  };
}
