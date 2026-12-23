/**
 * Pure port of the receipt decisions of l10n_in_pos:
 * receipt/pos_order_receipt.py:9-30 and receipt/pos_order_receipt.xml:4-52.
 *
 * The QWeb rendering, the currency formatter and the base receipt data are
 * not ported: the functions return the values the templates would read.
 */
import { computeBaseLinesTaxDetails } from '@odoo/pkg-tax';
import type { CompanyInput } from '@odoo/pkg-tax';

import {
  hsnSummaryTable,
  type HsnBaseLineInput,
  type HsnBaseLineWithDetails,
  type HsnSummary,
  type HsnSummaryItem,
} from './hsn-summary';

/** The order fields the receipt header template reads (pos_order_receipt.xml:31-43). */
export interface ReceiptTitleInput {
  /** `conditions.get('code_in')`: the company country is India (pos_order_receipt.py:18). */
  readonly codeIn: boolean;
  /** `order['is_refund']`. */
  readonly isRefund: boolean;
  /** `order['to_invoice']`. */
  readonly toInvoice: boolean;
}

/**
 * The title the Indian header adds (pos_order_receipt.xml:33-38):
 * `INVOICE`/`R-INVOICE` when not invoicing, `Tax Invoice`/`Tax R-Invoice`
 * when invoicing. `null` when not in India: the base title is kept
 * (pos_order_receipt.xml:40-42).
 */
export function receiptTitle(input: ReceiptTitleInput): string | null {
  if (!input.codeIn) {
    return null;
  }
  if (!input.toInvoice) {
    return `${input.isRefund ? 'R-' : ''}INVOICE`;
  }
  return `Tax ${input.isRefund ? 'R-' : ''}Invoice`;
}

/** The HSN table is rendered only for India and when a GST column exists (pos_order_receipt.xml:6). */
export function showHsnSummary(codeIn: boolean, summary: HsnSummary): boolean {
  return codeIn && summary.has_gst;
}

/** The optional IGST and CESS columns (pos_order_receipt.xml:16-17, 24-25). */
export function hsnSummaryColumns(summary: HsnSummary): { igst: boolean; cess: boolean } {
  return { igst: summary.has_igst, cess: summary.has_cess };
}

/** A line's HSN code is printed only for India and when it is set (pos_order_receipt.xml:46-49). */
export function showLineHsn(codeIn: boolean, hsnCode: string | null): boolean {
  return codeIn && Boolean(hsnCode);
}

/** One HSN row with the tax amounts formatted as currency (pos_order_receipt.py:20-28). */
export interface FormattedHsnSummaryItem extends Omit<
  HsnSummaryItem,
  'tax_amount_igst' | 'tax_amount_cgst' | 'tax_amount_sgst' | 'tax_amount_cess'
> {
  readonly tax_amount_igst: string;
  readonly tax_amount_cgst: string;
  readonly tax_amount_sgst: string;
  readonly tax_amount_cess: string;
}

/** The HSN summary with formatted amounts. */
export interface FormattedHsnSummary extends Omit<HsnSummary, 'items'> {
  readonly items: readonly FormattedHsnSummaryItem[];
}

/** The receipt data keys the Indian override sets (pos_order_receipt.py:17-18). */
export interface ReceiptHsnData {
  readonly extra_data: { readonly l10n_in_hsn_summary: FormattedHsnSummary };
  readonly conditions: { readonly code_in: true };
}

/**
 * `order_receipt_generate_data` (l10n_in_pos/receipt/pos_order_receipt.py:9-30):
 * for an Indian company, compute the base-line tax details, build the HSN
 * summary and format each tax amount with the receipt currency formatter.
 * Returns `null` when the company is not Indian (Odoo leaves `data` as is).
 *
 * `formatCurrency` is `_order_receipt_format_currency`.
 */
export function buildReceiptHsnData(input: {
  readonly countryCode: string | null;
  readonly baseLines: readonly HsnBaseLineInput[];
  readonly company: CompanyInput;
  readonly formatCurrency: (amount: number) => string;
}): ReceiptHsnData | null {
  if (input.countryCode !== 'IN') {
    return null;
  }
  const detailed = computeBaseLinesTaxDetails(
    input.baseLines,
    input.company,
  ) as unknown as readonly HsnBaseLineWithDetails[];
  const summary = hsnSummaryTable(detailed, false);
  const items = summary.items.map((item) => ({
    ...item,
    tax_amount_igst: input.formatCurrency(item.tax_amount_igst),
    tax_amount_cgst: input.formatCurrency(item.tax_amount_cgst),
    tax_amount_sgst: input.formatCurrency(item.tax_amount_sgst),
    tax_amount_cess: input.formatCurrency(item.tax_amount_cess),
  }));
  return {
    extra_data: { l10n_in_hsn_summary: { ...summary, items } },
    conditions: { code_in: true },
  };
}
