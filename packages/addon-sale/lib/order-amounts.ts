// _compute_amounts (odoo-old/addons/sale/models/sale_order.py:726-741) and
// _compute_tax_totals (:1182-1194) through the pkg-tax seam.
//
// _get_priced_lines (:722-723) is the display_type filter below. The sale line
// _prepare_base_line_for_taxes_computation (:1063-1095) and
// _add_base_lines_for_early_payment_discount (:743-780) are the caller's: the
// order functions take pkg-tax base lines, and early-payment lines are passed
// in already prepared (see docs/diff/sale-order.md).
//
// Monetary amounts are pkg-tax's: computeBaseLinesTaxDetails then
// getTaxTotalsSummary. Nothing is recomputed here.

import { computeBaseLinesTaxDetails, getTaxTotalsSummary } from '@odoo/pkg-tax';

import type { BaseLineInput, CompanyInput, CurrencyInput, TaxTotalsSummary } from '@odoo/pkg-tax';

/** A sale line prepared as a pkg-tax base line, with the display_type _get_priced_lines filters on. */
export interface SaleOrderTaxLine extends BaseLineInput {
  readonly displayType?: string | false | null;
}

export interface SaleOrderAmountsInput {
  readonly lines: readonly SaleOrderTaxLine[];
  /** _add_base_lines_for_early_payment_discount() output; not generated here. */
  readonly earlyPaymentDiscountLines?: readonly BaseLineInput[];
  /** order.currency_id or company.currency_id. */
  readonly currency: CurrencyInput;
  readonly company: CompanyInput;
}

/** The three monetary fields _compute_amounts assigns. */
export interface SaleOrderAmounts {
  readonly amountUntaxed: number;
  readonly amountTax: number;
  readonly amountTotal: number;
}

function pricedBaseLines(lines: readonly SaleOrderTaxLine[]): BaseLineInput[] {
  const baseLines: BaseLineInput[] = [];
  for (const line of lines) {
    if (line.displayType) continue;
    const { displayType: _displayType, ...baseLine } = line;
    baseLines.push(baseLine);
  }
  return baseLines;
}

/** _add_tax_details_in_base_lines, _round_base_lines_tax_details and _get_tax_totals_summary. */
function computeOrderTaxSummary(input: SaleOrderAmountsInput): TaxTotalsSummary {
  const baseLines = [...pricedBaseLines(input.lines), ...(input.earlyPaymentDiscountLines ?? [])];
  const lines = computeBaseLinesTaxDetails(baseLines, input.company);
  return getTaxTotalsSummary(lines, input.currency, input.company);
}

/** _compute_amounts: amount_untaxed, amount_tax and amount_total from the tax totals summary. */
export function computeSaleOrderAmounts(input: SaleOrderAmountsInput): SaleOrderAmounts {
  const summary = computeOrderTaxSummary(input);
  return {
    amountUntaxed: summary.baseAmountCurrency,
    amountTax: summary.taxAmountCurrency,
    amountTotal: summary.totalAmountCurrency,
  };
}

/** _compute_tax_totals: the full tax totals summary of the priced lines. */
export function computeSaleOrderTaxTotals(input: SaleOrderAmountsInput): TaxTotalsSummary {
  return computeOrderTaxSummary(input);
}
