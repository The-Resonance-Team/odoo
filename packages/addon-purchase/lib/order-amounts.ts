// _amount_all (odoo-old/addons/purchase/models/purchase_order.py:32-48) and
// _compute_tax_totals (:300-318) through the pkg-tax seam.
//
// The priced-line filter is the display_type filter both computes apply. The
// purchase line _prepare_base_line_for_taxes_computation (:167-186) is the
// caller's adapter: the functions take pkg-tax base lines. Monetary amounts are
// pkg-tax's computeBaseLinesTaxDetails then getTaxTotalsSummary; nothing is
// recomputed here. _amount_all also assigns amount_total_cc from the summary's
// company-currency total.

import { computeBaseLinesTaxDetails, getTaxTotalsSummary } from '@odoo/pkg-tax';

import type { BaseLineInput, CompanyInput, CurrencyInput, TaxTotalsSummary } from '@odoo/pkg-tax';

/** A purchase line prepared as a pkg-tax base line, with the display_type the computes filter on. */
export interface PurchaseOrderTaxLine extends BaseLineInput {
  readonly displayType?: string | false | null;
}

export interface PurchaseOrderAmountsInput {
  readonly lines: readonly PurchaseOrderTaxLine[];
  /** order.currency_id or company.currency_id. */
  readonly currency: CurrencyInput;
  readonly company: CompanyInput;
}

/** The four monetary fields _amount_all assigns. */
export interface PurchaseOrderAmounts {
  readonly amountUntaxed: number;
  readonly amountTax: number;
  readonly amountTotal: number;
  /** amount_total_cc: the summary total in the company currency. */
  readonly amountTotalCc: number;
}

function pricedBaseLines(lines: readonly PurchaseOrderTaxLine[]): BaseLineInput[] {
  const baseLines: BaseLineInput[] = [];
  for (const line of lines) {
    if (line.displayType) continue;
    const { displayType: _displayType, ...baseLine } = line;
    baseLines.push(baseLine);
  }
  return baseLines;
}

/** _add_tax_details_in_base_lines, _round_base_lines_tax_details and _get_tax_totals_summary. */
function computeOrderTaxSummary(input: PurchaseOrderAmountsInput): TaxTotalsSummary {
  const lines = computeBaseLinesTaxDetails(pricedBaseLines(input.lines), input.company);
  return getTaxTotalsSummary(lines, input.currency, input.company);
}

/** _amount_all: amount_untaxed, amount_tax, amount_total and amount_total_cc from the tax totals summary. */
export function computePurchaseOrderAmounts(
  input: PurchaseOrderAmountsInput,
): PurchaseOrderAmounts {
  const summary = computeOrderTaxSummary(input);
  return {
    amountUntaxed: summary.baseAmountCurrency,
    amountTax: summary.taxAmountCurrency,
    amountTotal: summary.totalAmountCurrency,
    amountTotalCc: summary.totalAmount,
  };
}

/**
 * _compute_tax_totals: the full tax totals summary of the priced lines.
 * Odoo's no-company branch (tax_totals = False) and the formatted
 * amount_total_cc display string are the caller's (see docs/diff/purchase-order.md).
 */
export function computePurchaseOrderTaxTotals(input: PurchaseOrderAmountsInput): TaxTotalsSummary {
  return computeOrderTaxSummary(input);
}
