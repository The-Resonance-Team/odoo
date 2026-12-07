// _compute_tax_totals (account_move.py:1933-1963) through the pkg-tax seam.
// _get_rounded_base_and_tax_lines is represented by the caller-prepared base
// lines; the summary is pkg-tax's getTaxTotalsSummary, not a new computation.
//
// Gaps: the stored tax lines of _get_rounded_base_and_tax_lines (the
// round_from_tax_lines / reapply_currency_rate branches) are ORM work outside
// this slice, and pkg-tax does not support the non-deductible special type in
// the summary yet (#70).

import { computeBaseLinesTaxDetails, getTaxTotalsSummary } from '@odoo/pkg-tax';

import type {
  BaseLineInput,
  CashRoundingInput,
  CompanyInput,
  CurrencyInput,
  TaxTotalsSummary,
} from '@odoo/pkg-tax';

export interface MoveTaxTotalsInput {
  readonly moveType: string;
  /** The base lines prepared from the move (product, epd, rounding and non-deductible lines). */
  readonly baseLines: readonly BaseLineInput[];
  readonly currency: CurrencyInput;
  readonly company: CompanyInput;
  readonly cashRounding?: CashRoundingInput | null;
  /** A rounding line with a tax repartition line exists on the move. */
  readonly hasRoundingTaxLine?: boolean;
  /** `res.company.display_invoice_tax_company_currency`. */
  readonly displayInvoiceTaxCompanyCurrency?: boolean;
}

/** _get_tax_totals_summary plus the two keys _compute_tax_totals adds. */
export interface MoveTaxTotalsSummary extends TaxTotalsSummary {
  readonly displayInCompanyCurrency?: boolean;
}

function isSaleDocument(moveType: string): boolean {
  return moveType === 'out_invoice' || moveType === 'out_refund' || moveType === 'out_receipt';
}

function isInvoice(moveType: string): boolean {
  return (
    isSaleDocument(moveType) ||
    moveType === 'in_invoice' ||
    moveType === 'in_refund' ||
    moveType === 'in_receipt'
  );
}

/**
 * _compute_tax_totals: null for a non-invoice move; otherwise the tax totals
 * summary of the rounded base lines, flagged with the biggest-tax cash
 * rounding and whether the widget shows the company currency.
 */
export function computeMoveTaxTotals(input: MoveTaxTotalsInput): MoveTaxTotalsSummary | null {
  if (!isInvoice(input.moveType)) return null;
  const lines = computeBaseLinesTaxDetails(input.baseLines, input.company);
  const summary = getTaxTotalsSummary(
    lines,
    input.currency,
    input.company,
    input.cashRounding ?? null,
  );
  if (input.hasRoundingTaxLine) summary.hasBiggestTaxCashRounding = true;
  return {
    ...summary,
    displayInCompanyCurrency:
      (input.displayInvoiceTaxCompanyCurrency ?? false) &&
      input.company.currency.id !== input.currency.id &&
      summary.hasTaxGroups &&
      isSaleDocument(input.moveType),
  };
}
