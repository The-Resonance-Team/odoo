import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';
import { isCurrencyZero } from '@odoo/pkg-currency';
import { pythonSum } from '@odoo/pkg-tax/python-sum';

// Odoo 20 addons/sale/models/sale_order_line.py:1279–1361,2280–2284,2396–2406.
export interface SaleLinkedInvoiceLine {
  readonly moveState: string;
  readonly moveType: string;
  readonly paymentState: string | null;
  readonly invoiceDate: string | null;
  readonly quantity: number;
  readonly balance: number;
  readonly directionSign: number;
  readonly uom: UnitOfMeasure | null;
  /** Resolved _affects_qty_invoiced result, including localization overrides. */
  readonly affectsQtyInvoiced: boolean;
}

interface LinkedInvoices {
  readonly lineUom: UnitOfMeasure | null;
  readonly invoiceLines: readonly SaleLinkedInvoiceLine[];
  /** Dates are canonical YYYY-MM-DD values. */
  readonly accrualEntryDate?: string | null;
}

export interface SaleLineQtyInvoicedInput extends LinkedInvoices {
  readonly isDownpayment: boolean;
  readonly currencyRounding: number;
}

export interface SaleLineQtyInvoicedPostedInput extends LinkedInvoices {
  /** Product Unit decimal places. */
  readonly digits: number;
}

export interface SaleLineQtyInvoicedAtDateInput extends SaleLineQtyInvoicedInput {
  /** Caller-resolved context date. */
  readonly today: string;
  readonly qtyInvoiced: number;
}

function invoiceLinesAtDate({ invoiceLines, accrualEntryDate }: LinkedInvoices) {
  if (!accrualEntryDate) return invoiceLines;
  return invoiceLines.filter(
    (row) => row.invoiceDate !== null && row.invoiceDate <= accrualEntryDate,
  );
}

/** Compute the value before ORM field coercion, preserving link order. */
export function computeSaleLineQtyInvoiced(input: SaleLineQtyInvoicedInput): number {
  const eligible = invoiceLinesAtDate(input).filter(
    (row) => row.moveState !== 'cancel' || row.paymentState === 'invoicing_legacy',
  );
  if (input.isDownpayment) {
    // The hook gates the calculation, but the balance set includes excluded rows.
    if (!eligible.some((row) => row.affectsQtyInvoiced)) return 0;
    const balance = pythonSum(eligible.map((row) => row.balance));
    return isCurrencyZero(balance, input.currencyRounding) ? 0 : 1;
  }

  let total = 0;
  for (const row of eligible) {
    if (!row.affectsQtyInvoiced) continue;
    const qty = computeQuantity(row.uom, row.quantity, input.lineUom, { round: false });
    if (row.moveType === 'out_invoice') total += qty;
    else if (row.moveType === 'out_refund') total -= qty;
  }
  return total;
}

export function computeSaleLineQtyInvoicedPosted(input: SaleLineQtyInvoicedPostedInput): number {
  let total = 0;
  for (const row of invoiceLinesAtDate(input)) {
    if (row.moveState !== 'posted' && row.paymentState !== 'invoicing_legacy') continue;
    if (!row.affectsQtyInvoiced) continue;
    const qty = computeQuantity(row.uom, row.quantity, input.lineUom, { digits: input.digits });
    total += qty * -row.directionSign;
  }
  return total;
}

export function computeSaleLineQtyInvoicedAtDate(input: SaleLineQtyInvoicedAtDateInput): number {
  if (!input.accrualEntryDate || input.accrualEntryDate >= input.today) return input.qtyInvoiced;
  return computeSaleLineQtyInvoiced(input);
}
