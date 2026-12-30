import { floatCompare, floatIsZero } from '@odoo/pkg-currency/float-round';
import type { SaleInvoiceStatus } from './order-invoice-status';

// Odoo 20 addons/sale/models/sale_order_line.py:1363–1436.
interface LineQuantities {
  readonly state: string | false | null;
  readonly productUomQty: number;
  readonly qtyDelivered: number;
  readonly qtyInvoiced: number;
  readonly qtyOverage: number;
  readonly invoiceOverages: boolean;
}

export interface SaleLineQtyToInvoiceInput extends LineQuantities {
  readonly displayType: string | false | null;
  readonly productType: string | false | null;
  /** Effective line policy, including the company fallback for a productless line. */
  readonly invoicePolicy: string | false | null;
  readonly linkedLines: readonly { readonly isComboItem: boolean; readonly qtyToInvoice: number }[];
}

function invoicesOverage(line: LineQuantities): boolean {
  return line.qtyOverage !== 0 && line.invoiceOverages;
}

/** Callers supply normalized finite quantities and compute children first. Keep signed differences unrounded. */
export function computeSaleLineQtyToInvoice(line: SaleLineQtyToInvoiceInput): number {
  if (line.state !== 'sale' || line.displayType) return 0;
  if (line.productType === 'combo') {
    const invoiceable = line.linkedLines.some(
      (item) => item.isComboItem && item.qtyToInvoice !== 0,
    );
    return invoiceable ? line.productUomQty - line.qtyInvoiced : 0;
  }
  const useOrdered = line.invoicePolicy === 'order' && !invoicesOverage(line);
  return (useOrdered ? line.productUomQty : line.qtyDelivered) - line.qtyInvoiced;
}

export interface SaleLineBaseInvoiceStatusInput extends LineQuantities {
  /** Product policy only, without the company fallback. */
  readonly productInvoicePolicy: string | false | null;
  readonly qtyToInvoice: number;
  readonly untaxedAmountToInvoice: number;
  readonly isDownpayment: boolean;
  /** Product Unit decimal places (a nonnegative integer). */
  readonly digits: number;
}

/** Base sale status for finite inputs. Compare quantities at Product Unit precision, amounts exactly. */
export function computeSaleLineBaseInvoiceStatus(
  line: SaleLineBaseInvoiceStatusInput,
): SaleInvoiceStatus {
  if (line.state !== 'sale') return 'no';
  if (line.isDownpayment && line.untaxedAmountToInvoice === 0) return 'invoiced';
  const precision = { precisionDigits: line.digits };
  if (!floatIsZero(line.qtyToInvoice, precision)) return 'to invoice';
  if (
    line.productInvoicePolicy === 'order' &&
    line.productUomQty >= 0 &&
    floatCompare(line.qtyDelivered, line.productUomQty, precision) === 1 &&
    !invoicesOverage(line)
  )
    return 'upselling';
  return floatCompare(line.qtyInvoiced, line.productUomQty, precision) >= 0 ? 'invoiced' : 'no';
}
