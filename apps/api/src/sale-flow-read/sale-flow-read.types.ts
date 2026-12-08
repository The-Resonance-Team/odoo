import type { MoveAmountTotals, MoveType } from '@odoo/addon-account';
import type { SaleInvoiceStatus } from '@odoo/addon-sale';
import type { PickingState } from '@odoo/addon-stock';

/** Read one sale order flow by id. */
export interface SaleFlowReadInput {
  readonly id: bigint;
}

/** Stored sale.order monetary fields; the flow does not recompute taxes. */
export interface SaleFlowOrderAmounts {
  readonly amountUntaxed: string | null;
  readonly amountTax: string | null;
  readonly amountTotal: string | null;
}

export interface SaleFlowOrderLine {
  readonly id: bigint;
  readonly productId: bigint | null;
  readonly name: string | null;
  readonly productUomQty: string;
  readonly qtyDelivered: string | null;
  readonly qtyInvoiced: string | null;
  readonly qtyToInvoice: string | null;
  /** Stored sale.order.line.invoice_status; null reads as 'no'. */
  readonly invoiceStatus: SaleInvoiceStatus;
  readonly displayType: string | null;
  readonly isDownpayment: boolean;
}

export interface SaleFlowOrder {
  readonly id: bigint;
  readonly name: string;
  readonly state: string | null;
  readonly partnerId: bigint;
  readonly companyId: bigint;
  readonly dateOrder: Date;
  readonly currencyId: bigint | null;
  /** Stored sale.order.delivery_status (the sale_stock compute is not ported). */
  readonly deliveryStatus: string | null;
  /** _compute_invoice_status (addon-sale) from the stored line statuses. */
  readonly invoiceStatus: SaleInvoiceStatus;
  /** Stored sale.order.invoice_status, kept for comparison. */
  readonly storedInvoiceStatus: string | null;
  readonly amounts: SaleFlowOrderAmounts;
  readonly lines: readonly SaleFlowOrderLine[];
}

export interface SaleFlowMove {
  readonly id: bigint;
  readonly productId: bigint;
  /** stock.move.state; null reads as 'draft'. */
  readonly state: string;
  readonly productUomQty: string;
  readonly quantity: string | null;
  readonly isScrap: boolean;
  /** sale_stock's stock_move.sale_line_id sidecar. */
  readonly saleLineId: bigint | null;
}

export interface SaleFlowDelivery {
  readonly id: bigint;
  readonly name: string | null;
  readonly origin: string | null;
  /** stock.picking._compute_state (addon-stock) over the picking's moves. */
  readonly state: PickingState;
  /** Stored stock.picking.state, kept for comparison. */
  readonly storedState: string | null;
  readonly scheduledDate: Date | null;
  readonly dateDone: Date | null;
  readonly moves: readonly SaleFlowMove[];
}

export interface SaleFlowInvoice {
  readonly id: bigint;
  readonly name: string | null;
  readonly moveType: MoveType;
  readonly state: string;
  readonly paymentState: string | null;
  readonly invoiceDate: Date | null;
  /** account.move._compute_amount totals (addon-account) from the move lines. */
  readonly amounts: MoveAmountTotals;
}

/** One sale order with its delivery pickings and its invoices. */
export interface SaleFlowReadResult {
  readonly order: SaleFlowOrder;
  readonly deliveries: readonly SaleFlowDelivery[];
  readonly invoices: readonly SaleFlowInvoice[];
}
