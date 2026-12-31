import { convert, type RateRow } from '@odoo/pkg-currency';

export type SaleInvoiceTotalLine = {
  readonly moveState: string;
  readonly paymentState: string | null;
  readonly invoiceDate: string | null;
  readonly priceTotal: number;
  readonly currencyId: bigint;
  readonly directionSign: -1 | 1;
};

/** Caller-normalized values; identities, root company, dates, signs and access are resolved outside. */
export type SaleLineAmountInvoicedInput = {
  readonly currencyId: bigint;
  readonly currencyRounding: number;
  readonly rootCompanyId: bigint;
  readonly currencyRates: readonly RateRow[];
  readonly today: string;
  readonly accrualEntryDate?: string | null;
  readonly invoiceLines: readonly SaleInvoiceTotalLine[];
};

/** Raw sale_order_line.py:1489-1505 result, before Monetary field coercion or storage. */
export function computeSaleLineAmountInvoiced(input: SaleLineAmountInvoicedInput): number {
  let amount = 0;
  for (const line of input.invoiceLines) {
    if (input.accrualEntryDate && (!line.invoiceDate || line.invoiceDate > input.accrualEntryDate))
      continue;
    if (line.moveState !== 'posted' && line.paymentState !== 'invoicing_legacy') continue;
    const converted = convert(
      line.priceTotal,
      line.currencyId,
      input.currencyId,
      input.currencyRates,
      input.rootCompanyId,
      line.invoiceDate ?? input.today,
      input.currencyRounding,
    );
    amount += converted * -line.directionSign;
  }
  return amount;
}
