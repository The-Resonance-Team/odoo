import { convertUnrounded, type RateRow } from '@odoo/pkg-currency';
import { computeAll, type ComputeAllInput } from '@odoo/pkg-tax';

export interface SaleUntaxedTaxContext {
  /** ANY top-level source tax's raw price_include, not contextual isPriceIncluded. */
  readonly hasPriceIncluded: boolean;
  /** Caller-resolved core context: sale currency explicitly, tax-company default for links. */
  readonly computation: Omit<
    ComputeAllInput,
    | 'priceUnit'
    | 'quantity'
    | 'documentTaxMode'
    | 'isRefund'
    | 'includeCabaTags'
    | 'enabledOptions'
    | 'calculateWithholdingTaxes'
  >;
}

export interface SaleUntaxedInvoiceLine {
  readonly discount: number;
  readonly priceUnit: number;
  readonly quantity: number;
  readonly currencyId: bigint;
  readonly date: string | null;
  readonly invoiceDate: string | null;
  readonly taxes: SaleUntaxedTaxContext;
}

export interface SaleLineUntaxedToInvoiceInput {
  readonly state: string;
  readonly invoicePolicy: string;
  readonly productUomQty: number;
  readonly qtyDelivered: number;
  readonly priceUnit: number;
  readonly discount: number;
  readonly untaxedAmountInvoiced: number;
  readonly taxes: SaleUntaxedTaxContext;
  readonly currencyId: bigint;
  readonly rootCompanyId: bigint;
  readonly currencyRates: readonly RateRow[];
  readonly today: string;
  readonly accrualEntryDate?: string | null;
  readonly invoiceLines: readonly SaleUntaxedInvoiceLine[];
}

/** Raw _compute_untaxed_amount_to_invoice, before Monetary coercion/storage.
 * Identities, dates, units, access and source tax contexts are caller-resolved.
 */
export function computeSaleLineUntaxedToInvoice(input: SaleLineUntaxedToInvoiceInput): number {
  if (input.state !== 'sale') return 0;
  const quantity = input.invoicePolicy === 'delivery' ? input.qtyDelivered : input.productUomQty;
  const priceReduce = input.priceUnit * (1 - (input.discount || 0) / 100);
  let subtotal = priceReduce * quantity;
  if (input.taxes.hasPriceIncluded) {
    subtotal = computeAll({
      ...input.taxes.computation,
      priceUnit: priceReduce,
      quantity,
    }).totalExcluded;
  }
  const cutoff = input.accrualEntryDate;
  const links = cutoff
    ? input.invoiceLines.filter((line) => line.invoiceDate !== null && line.invoiceDate <= cutoff)
    : input.invoiceLines;
  if (!links.some((line) => line.discount !== input.discount)) {
    return subtotal - input.untaxedAmountInvoiced;
  }
  let amount = 0;
  for (const line of links) {
    const converted = convertUnrounded(
      line.priceUnit,
      line.currencyId,
      input.currencyId,
      input.currencyRates,
      input.rootCompanyId,
      line.date ?? input.today,
    );
    const extended = converted * line.quantity;
    amount += line.taxes.hasPriceIncluded
      ? computeAll({ ...line.taxes.computation, priceUnit: extended, quantity: 1 }).totalExcluded
      : extended;
  }
  const balance = subtotal - amount;
  // Python max(balance, 0) keeps the first value on equality, including -0.
  return balance < 0 ? 0 : balance;
}
