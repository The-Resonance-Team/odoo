// Shared shape and helpers of the import expectations transcribed from
// Odoo 20 l10n_account_edi_ubl_cii_tests.

import type { UblCiiImportFileType } from '@odoo/addon-account-edi-ubl-cii';

import type { RecordValues } from '../record-values';

export type ImportMoveType = 'in_invoice' | 'in_refund' | 'out_invoice' | 'out_refund';

export interface ExpectedInvoiceValues {
  /** The expected currency name; undefined when Odoo asserts none. */
  readonly currencyName?: string;
  readonly amountTotal?: number;
  readonly amountTax?: number;
  /** Odoo's invoice_lines entries, restricted to pure values. */
  readonly invoiceLines?: readonly RecordValues[];
}

export interface ImportCase {
  readonly id: string;
  readonly source: string;
  readonly fixture: string;
  readonly moveType: ImportMoveType;
  readonly builder: UblCiiImportFileType;
  readonly embeddedBuilder?: UblCiiImportFileType;
  readonly expected: ExpectedInvoiceValues;
}

export function subtotals(values: readonly number[]): RecordValues[] {
  return values.map((priceSubtotal) => ({ price_subtotal: priceSubtotal }));
}

export const bis3Lines: readonly RecordValues[] = [
  { price_subtotal: 1782, price_unit: 990, discount: 10 },
  { price_subtotal: 1000, price_unit: 100, discount: 0 },
  { price_subtotal: -100, price_unit: 100, discount: 0 },
];

export const usd = (
  amountTotal: number,
  amountTax: number,
  invoiceLines?: readonly RecordValues[],
): ExpectedInvoiceValues => ({ currencyName: 'USD', amountTotal, amountTax, invoiceLines });
