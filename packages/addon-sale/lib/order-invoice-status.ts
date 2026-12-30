// _compute_invoice_status (odoo-old/addons/sale/models/sale_order.py:865-917).
//
// The line statuses come from sale.order.line._compute_invoice_status
// (sale_order_line.py:1398-1437), which follows the delivered/invoiced
// quantities; this function takes them as plain values, like Odoo's
// _read_group result. The is_downpayment/display_type domain (:882) is applied
// here. _can_be_invoiced_alone (sale_order_line.py:1439-1449) is the line's
// canBeInvoicedAlone flag.

export type SaleInvoiceStatus = 'no' | 'to invoice' | 'invoiced' | 'upselling';

export interface SaleOrderInvoiceLine {
  /** Unset Odoo selections group as false, distinct from 'no'. */
  readonly invoiceStatus: SaleInvoiceStatus | false;
  readonly isDownpayment?: boolean;
  readonly displayType?: string | false | null;
  /** _can_be_invoiced_alone(); Odoo's default for a non-discount line is true. */
  readonly canBeInvoicedAlone?: boolean;
}

export interface SaleOrderInvoiceStatusInput {
  /** order.state; only 'sale' is confirmed. */
  readonly state: string | false | null;
  readonly invoicingClosed?: boolean;
  readonly lines: readonly SaleOrderInvoiceLine[];
}

/** The lines _read_group returns for the domain [is_downpayment = False, display_type = False]. */
function groupedLines(lines: readonly SaleOrderInvoiceLine[]): SaleOrderInvoiceLine[] {
  return lines.filter((line) => !line.isDownpayment && !line.displayType);
}

/** _compute_invoice_status: the order status from its state and its lines' invoice statuses. */
export function computeSaleOrderInvoiceStatus(
  input: SaleOrderInvoiceStatusInput,
): SaleInvoiceStatus {
  if (input.state !== 'sale') return 'no';
  if (input.invoicingClosed) return 'invoiced';

  const lines = groupedLines(input.lines);
  const statuses = lines.map((line) => line.invoiceStatus);
  if (statuses.includes('to invoice')) {
    if (!statuses.includes('no')) return 'to invoice';
    // If only discount/delivery/promotion lines can be invoiced, the SO is not invoiceable.
    const invoiceable = lines.filter((line) => line.invoiceStatus === 'to invoice');
    return invoiceable.every((line) => !(line.canBeInvoicedAlone ?? true)) ? 'no' : 'to invoice';
  }
  if (statuses.length > 0 && statuses.every((status) => status === 'invoiced')) {
    return 'invoiced';
  }
  if (
    statuses.length > 0 &&
    statuses.every((status) => status === 'invoiced' || status === 'upselling')
  ) {
    return 'upselling';
  }
  return 'no';
}
