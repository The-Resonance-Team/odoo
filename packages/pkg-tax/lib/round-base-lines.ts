// Port of `_round_base_lines_tax_details` (odoo-old/addons/account/models/account_tax.py:2229-2339)
// and of the pair `_add_tax_details_in_base_lines` + `_round_base_lines_tax_details` that
// `populate_document` always calls (account/tests/common.py:1942).
//
// Not ported: manual amounts (global discount and down payment, deferred) and `tax_lines`
// (`_round_tax_details_tax_amounts_from_tax_lines` needs journal items and repartition records,
// deferred). Both are no-ops when absent, which is every input here.
//
// Floating point: `total_included` is `total_excluded` plus each tax amount with plain left-to-right
// `+=` (not `sum()`); `delta_total_excluded` starts at 0.0.

import { addTaxDetailsInBaseLine, roundWith } from './base-line-details';
import { roundTaxDetailsBaseLines, roundTaxDetailsTaxAmounts } from './round-deltas';

import type {
  BaseLineInput,
  BaseLineWithDetails,
  CompanyInput,
  WorkBaseLine,
} from './document-types';

function roundBaseLinesTaxDetails(baseLines: readonly WorkBaseLine[], company: CompanyInput): void {
  // Raw rounding: the document currency for `_currency`, the company currency otherwise.
  for (const baseLine of baseLines) {
    const details = baseLine.taxDetails;
    details.totalExcludedCurrency = roundWith(baseLine.currency, details.rawTotalExcludedCurrency);
    details.totalExcluded = roundWith(company.currency, details.rawTotalExcluded);
    for (const taxData of details.taxesData) {
      taxData.baseAmountCurrency = roundWith(baseLine.currency, taxData.rawBaseAmountCurrency);
      taxData.taxAmountCurrency = roundWith(baseLine.currency, taxData.rawTaxAmountCurrency);
      taxData.baseAmount = roundWith(company.currency, taxData.rawBaseAmount);
      taxData.taxAmount = roundWith(company.currency, taxData.rawTaxAmount);
    }
  }
  // Compute 'total_included' and start 'delta_total_excluded'.
  for (const baseLine of baseLines) {
    const details = baseLine.taxDetails;
    details.deltaTotalExcludedCurrency = 0.0;
    details.totalIncludedCurrency = details.totalExcludedCurrency;
    for (const taxData of details.taxesData)
      details.totalIncludedCurrency += taxData.taxAmountCurrency;
    details.deltaTotalExcluded = 0.0;
    details.totalIncluded = details.totalExcluded;
    for (const taxData of details.taxesData) details.totalIncluded += taxData.taxAmount;
  }
  roundTaxDetailsTaxAmounts(baseLines, company);
  roundTaxDetailsBaseLines(baseLines, company);
}

// `_prepare_base_line_for_taxes_computation` loads each field with `extra_values[field] or fallback`
// (account_tax.py:1583-1584), so a falsy value (0, -0) becomes the fallback: +0.0 for the price unit,
// the quantity and the discount, 1.0 for the rate. Python's NaN is truthy, hence `!== 0`.
const orFallback = (value: number | undefined, fallback: number): number =>
  value !== undefined && value !== 0 ? value : fallback;

function prepareBaseLine(baseLine: BaseLineInput): BaseLineInput {
  return {
    ...baseLine,
    priceUnit: orFallback(baseLine.priceUnit, 0.0),
    quantity: orFallback(baseLine.quantity, 0.0),
    discount: orFallback(baseLine.discount, 0.0),
    rate: orFallback(baseLine.rate, 1.0),
  };
}

/**
 * `_add_tax_details_in_base_lines` then `_round_base_lines_tax_details`: the raw and the rounded
 * amounts of every base line (after the normalization of `_prepare_base_line_for_taxes_computation`), in the document currency and the company currency, with the
 * `round_globally` deltas distributed. The input lines are not modified.
 */
export function computeBaseLinesTaxDetails(
  baseLines: readonly BaseLineInput[],
  company: CompanyInput,
): BaseLineWithDetails[] {
  const work: WorkBaseLine[] = baseLines.map((input) => {
    const baseLine = prepareBaseLine(input);
    return { ...baseLine, taxDetails: addTaxDetailsInBaseLine(baseLine, company) };
  });
  roundBaseLinesTaxDetails(work, company);
  return work;
}
