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
import { defaultHooks, type RoundingMode, type TaxComputationHooks } from './hooks';
import { hooksForOptions, type TaxOptionContext } from './tax-option-effects';
import type { TaxOptionId } from './tax-options';
import { roundTaxDetailsBaseLines, roundTaxDetailsTaxAmounts } from './round-deltas';

import type {
  BaseLineInput,
  BaseLineWithDetails,
  CompanyInput,
  WorkBaseLine,
} from './document-types';

function roundBaseLinesTaxDetails(
  baseLines: readonly WorkBaseLine[],
  company: CompanyInput,
  mode: RoundingMode,
): void {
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
  roundTaxDetailsTaxAmounts(baseLines, company, mode);
  roundTaxDetailsBaseLines(baseLines, company, mode);
}

/**
 * `_add_tax_details_in_base_lines` then `_round_base_lines_tax_details`: the raw and the rounded
 * amounts of every base line (after the normalization of `_prepare_base_line_for_taxes_computation`), in the document currency and the company currency, with the
 * `round_globally` deltas distributed. The input lines are not modified.
 */
export function computeBaseLinesTaxDetailsWith(
  baseLines: readonly BaseLineInput[],
  company: CompanyInput,
  hooks: TaxComputationHooks,
): BaseLineWithDetails[] {
  if (hooks.roundingMode !== 'mixed' && hooks.roundingMode !== 'included') {
    throw new Error(`pkg-tax does not port the '${String(hooks.roundingMode)}' rounding mode`);
  }
  const work: WorkBaseLine[] = baseLines.map((input) => {
    const baseLine = hooks.prepareBaseLine(input);
    return { ...baseLine, taxDetails: addTaxDetailsInBaseLine(baseLine, company, hooks) };
  });
  roundBaseLinesTaxDetails(work, company, hooks.roundingMode);
  return work;
}

/** Odoo defaults, or the hooks of an enabled tax option set (ADR 0012). */
export interface TaxOptionsInput {
  readonly enabledOptions?: Iterable<TaxOptionId>;
  readonly optionContext?: TaxOptionContext;
}

export const computeBaseLinesTaxDetails = (
  baseLines: readonly BaseLineInput[],
  company: CompanyInput,
  options: TaxOptionsInput = {},
): BaseLineWithDetails[] =>
  computeBaseLinesTaxDetailsWith(
    baseLines,
    company,
    options.enabledOptions
      ? hooksForOptions(options.enabledOptions, options.optionContext)
      : defaultHooks,
  );
