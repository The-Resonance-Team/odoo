import { Injectable } from '@nestjs/common';
import { computeMoveAmounts } from '@odoo/addon-account';
import { computeSaleOrderInvoiceStatus } from '@odoo/addon-sale';
import { computePickingState } from '@odoo/addon-stock';
import { PrismaService } from '@odoo/pkg-db';

import { assertId } from '../common/read-input';
import {
  INVOICE_SELECT,
  ORDER_SELECT,
  PICKING_SELECT,
  type InvoiceRow,
  type OrderRow,
  type PickingRow,
} from './sale-flow-read.rows';

import type { MoveType } from '@odoo/addon-account';
import type { SaleInvoiceStatus } from '@odoo/addon-sale';
import type { MoveState } from '@odoo/addon-stock';
import type {
  SaleFlowDelivery,
  SaleFlowInvoice,
  SaleFlowMove,
  SaleFlowOrder,
  SaleFlowOrderLine,
  SaleFlowReadInput,
  SaleFlowReadResult,
} from './sale-flow-read.types';

/** sale.order._get_invoiced keeps only these move types. */
const SALE_DOCUMENT_MOVE_TYPES = [
  'out_invoice',
  'out_refund',
  'out_receipt',
] as const satisfies readonly MoveType[];

const SALE_INVOICE_STATUSES: readonly SaleInvoiceStatus[] = [
  'no',
  'to invoice',
  'invoiced',
  'upselling',
];

/** A nullable stored selection reads as its Odoo default 'no'. */
function saleInvoiceStatusOf(value: string | null): SaleInvoiceStatus {
  return SALE_INVOICE_STATUSES.includes(value as SaleInvoiceStatus)
    ? (value as SaleInvoiceStatus)
    : 'no';
}

/**
 * Read-only sale order flow (sale.order -> stock.picking -> account.move)
 * through Prisma, normalized with the pure addon ports: the order invoice
 * status with addon-sale, each delivery picking state with addon-stock, and
 * each invoice's totals with addon-account (only the sale document move types
 * of sale.order._get_invoiced are read).
 *
 * Deliveries are the pickings of stock_picking.sale_id (sale.order.picking_ids
 * in sale_stock); invoices come from the order lines' invoice lines
 * (sale_order_line_invoice_rel -> account.move.line.move_id). No write, no
 * route, no authorization of its own: the caller must be trusted internal
 * code. Company record rules are not modelled, and order amounts, delivery
 * status, invoice payment state and tax totals are the stored columns, not
 * recomputed.
 */
@Injectable()
export class SaleFlowReadService {
  constructor(private readonly prisma: PrismaService) {}

  async getSaleFlow(input: SaleFlowReadInput): Promise<SaleFlowReadResult | null> {
    const id = assertId(input.id, 'id');
    const order = await this.prisma.client.saleOrder.findUnique({
      where: { id },
      select: ORDER_SELECT,
    });
    if (order === null) return null;
    const [companySale, deliveries, invoices] = await Promise.all([
      this.prisma.client.companySale.findUnique({
        where: { companyId: order.companyId },
        select: { saleDiscountProductId: true },
      }),
      this.readDeliveries(id),
      this.readInvoices(id),
    ]);
    return {
      order: this.toOrder(order, companySale?.saleDiscountProductId ?? null),
      deliveries,
      invoices,
    };
  }

  /** sale.order.picking_ids: the stock_picking rows whose sale_id is the order. */
  private async readDeliveries(orderId: bigint): Promise<SaleFlowDelivery[]> {
    const links = await this.prisma.client.stockPickingSaleStock.findMany({
      where: { saleId: orderId },
      select: { stockPickingId: true },
      orderBy: { stockPickingId: 'asc' },
    });
    if (links.length === 0) return [];
    const pickings = await this.prisma.client.stockPicking.findMany({
      where: { id: { in: links.map((link) => link.stockPickingId) } },
      select: PICKING_SELECT,
      orderBy: { id: 'asc' },
    });
    return pickings.map((picking) => this.toDelivery(picking));
  }

  /** sale.order.invoice_ids: distinct invoice lines' moves of the order lines, sale documents only. */
  private async readInvoices(orderId: bigint): Promise<SaleFlowInvoice[]> {
    const links = await this.prisma.client.saleOrderLineInvoice.findMany({
      where: { orderLine: { orderId } },
      select: { invoiceLine: { select: { moveId: true } } },
    });
    const moveIds = [...new Set(links.map((link) => link.invoiceLine.moveId))];
    if (moveIds.length === 0) return [];
    const moves = await this.prisma.client.accountMove.findMany({
      where: { id: { in: moveIds }, moveType: { in: [...SALE_DOCUMENT_MOVE_TYPES] } },
      select: INVOICE_SELECT,
      orderBy: { id: 'asc' },
    });
    return moves.map((move) => this.toInvoice(move));
  }

  private toOrder(row: OrderRow, discountProductId: bigint | null): SaleFlowOrder {
    const lines: SaleFlowOrderLine[] = row.saleOrderLines.map((line) => ({
      id: line.id,
      productId: line.productId,
      name: line.name,
      productUomQty: line.productUomQty.toString(),
      qtyDelivered: line.qtyDelivered?.toString() ?? null,
      qtyInvoiced: line.qtyInvoiced?.toString() ?? null,
      qtyToInvoice: line.qtyToInvoice?.toString() ?? null,
      invoiceStatus: saleInvoiceStatusOf(line.invoiceStatus),
      displayType: line.displayType,
      isDownpayment: line.isDownpayment ?? false,
    }));
    return {
      id: row.id,
      name: row.name,
      state: row.state,
      partnerId: row.partnerId,
      companyId: row.companyId,
      dateOrder: row.dateOrder,
      currencyId: row.currencyId,
      deliveryStatus: row.deliveryStatus,
      invoiceStatus: computeSaleOrderInvoiceStatus({
        state: row.state,
        invoicingClosed: row.invoicingClosed ?? false,
        lines: lines.map((line) => ({
          invoiceStatus: line.invoiceStatus,
          isDownpayment: line.isDownpayment,
          displayType: line.displayType,
          // sale.order.line._can_be_invoiced_alone(): not the company discount product.
          canBeInvoicedAlone: (line.productId ?? null) !== discountProductId,
        })),
      }),
      storedInvoiceStatus: row.invoiceStatus,
      amounts: {
        amountUntaxed: row.amountUntaxed?.toString() ?? null,
        amountTax: row.amountTax?.toString() ?? null,
        amountTotal: row.amountTotal?.toString() ?? null,
      },
      lines,
    };
  }

  private toDelivery(row: PickingRow): SaleFlowDelivery {
    const state = computePickingState({
      id: row.id,
      moveType: row.moveType,
      locationUsage: row.location.usage,
      moves: row.moves.map((move) => ({
        pickingId: row.id,
        state: (move.state ?? 'draft') as MoveState,
        productUomQty: Number(move.productUomQty),
        procureMethod: move.procureMethod,
        isScrap: move.isScrap ?? false,
      })),
    });
    const moves: SaleFlowMove[] = row.moves.map((move) => ({
      id: move.id,
      productId: move.productId,
      state: move.state ?? 'draft',
      productUomQty: move.productUomQty.toString(),
      quantity: move.quantity?.toString() ?? null,
      isScrap: move.isScrap ?? false,
      saleLineId: move.stockMoveSaleStock?.saleLineId ?? null,
    }));
    return {
      id: row.id,
      name: row.name,
      origin: row.origin,
      state,
      storedState: row.state,
      scheduledDate: row.scheduledDate,
      dateDone: row.dateDone,
      moves,
    };
  }

  private toInvoice(row: InvoiceRow): SaleFlowInvoice {
    return {
      id: row.id,
      name: row.name,
      moveType: row.moveType as MoveType,
      state: row.state,
      paymentState: row.paymentState,
      invoiceDate: row.invoiceDate,
      amounts: computeMoveAmounts({
        moveType: row.moveType,
        lines: row.accountMoveLines.map((line) => ({
          balance: Number(line.balance ?? 0),
          amountCurrency: Number(line.amountCurrency ?? 0),
          debit: line.debit === null ? undefined : Number(line.debit),
          displayType: line.displayType,
          taxRepartitionLineId: line.taxRepartitionLineId,
        })),
      }),
    };
  }
}
