import { computeBaseLinesTaxDetails, getTaxTotalsSummary } from '@odoo/pkg-tax';
import type {
  BaseLineInput,
  CashRoundingInput,
  CompanyInput,
  CurrencyInput,
  TaxInput,
} from '@odoo/pkg-tax';

/**
 * _compute_l10n_sg_customer_accounting_gst_amount
 * (l10n_sg/models/account_move.py:25-61).
 *
 * Under Singapore's Customer Accounting scheme the supplier issues a 0%
 * tax invoice for SRCA-S lines but must indicate the GST the customer
 * accounts for to IRAS. Odoo recomputes those lines with the company's
 * standard sales tax and reads the resulting tax amount. The pure part takes
 * the already-prepared product base lines (account's
 * _prepare_product_base_line_for_taxes_computation stays in addon-account)
 * and the tax math stays in pkg-tax: computeBaseLinesTaxDetails is
 * _add_tax_details_in_base_lines + _round_base_lines_tax_details, and
 * getTaxTotalsSummary is _get_tax_totals_summary.
 */

/** One invoice line's fields read by the SRCA-S filter (account_move.py:38-42). */
export interface SgInvoiceLineCategory {
  readonly displayType: string | null;
  readonly taxCategoryCodes: readonly string[];
}

/** True when the line is a product line carrying an SRCA-S tax. */
export function isCustomerAccountingLine(line: SgInvoiceLineCategory): boolean {
  return line.displayType === 'product' && line.taxCategoryCodes.includes('SRCA-S');
}

export interface SgCustomerAccountingInput {
  readonly moveType: string;
  /** Prepared product base lines of the lines isCustomerAccountingLine keeps. */
  readonly srcaSLines: readonly BaseLineInput[];
  /** company_id.account_sale_tax_id, the standard sales tax. */
  readonly saleTax: TaxInput | null;
  readonly currency: CurrencyInput;
  readonly company: CompanyInput;
  readonly cashRounding?: CashRoundingInput | null;
}

/**
 * The GST amount to print for Customer Accounting, 0.0 for a move that is
 * not an invoice/credit note, has no SRCA-S line, or has no default sales
 * tax (account_move.py:34-46). Each SRCA-S base line is recomputed with the
 * sales tax (account_move.py:48-60).
 */
export function customerAccountingGstAmount(input: SgCustomerAccountingInput): number {
  if (input.moveType !== 'out_invoice' && input.moveType !== 'out_refund') return 0;
  if (input.srcaSLines.length === 0 || input.saleTax === null) return 0;
  const saleTax = input.saleTax;
  const baseLines = input.srcaSLines.map((line) => ({ ...line, taxes: [saleTax] }));
  const lines = computeBaseLinesTaxDetails(baseLines, input.company);
  const summary = getTaxTotalsSummary(
    lines,
    input.currency,
    input.company,
    input.cashRounding ?? null,
  );
  return summary.taxAmount;
}
