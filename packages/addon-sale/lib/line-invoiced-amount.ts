import { convert, type RateRow } from '@odoo/pkg-currency';

export type SaleInvoiceAmountLine = {
  readonly moveState: string;
  readonly moveType: string;
  readonly paymentState: string | null;
  readonly invoiceDate: string | null;
  readonly priceSubtotal: number;
  readonly currencyId: bigint;
};

/** Caller-normalized values; identities, root company, dates and access are resolved outside. */
export type SaleLineUntaxedInvoicedInput = {
  readonly currencyId: bigint;
  readonly currencyRounding: number;
  readonly rootCompanyId: bigint;
  readonly currencyRates: readonly RateRow[];
  readonly today: string;
  readonly accrualEntryDate?: string | null;
  readonly invoiceLines: readonly SaleInvoiceAmountLine[];
};

/** Raw sale_order_line.py:1454-1486 result, before Monetary field coercion or storage. */
export function computeSaleLineUntaxedInvoiced(input: SaleLineUntaxedInvoicedInput): number {
  let amount = 0;
  for (const line of input.invoiceLines) {
    if (input.accrualEntryDate && (!line.invoiceDate || line.invoiceDate > input.accrualEntryDate))
      continue;
    if (line.moveState !== 'posted' && line.paymentState !== 'invoicing_legacy') continue;
    if (line.moveType !== 'out_invoice' && line.moveType !== 'out_refund') continue;
    const converted = convert(
      line.priceSubtotal,
      line.currencyId,
      input.currencyId,
      input.currencyRates,
      input.rootCompanyId,
      line.invoiceDate ?? input.today,
      input.currencyRounding,
    );
    if (line.moveType === 'out_invoice') amount += converted;
    else amount -= converted;
  }
  return amount;
}
