import { Injectable } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';

import { fail } from './tax-document-date.errors';
import { resolveDocumentDate } from './tax-document-date.policy';

import type { AccountMoveDocumentInput, OrderDocumentInput } from './tax-document-date.types';

export { TaxDocumentDateError } from './tax-document-date.errors';

/**
 * Internal ADR 0011 document-date service. Read-only: resolves the document
 * date that selects the tax rate version, by document type. It registers no
 * HTTP route and is not imported by AppModule in this slice; a future
 * trusted internal integration step must import it behind real
 * authorization. The tax rate version selection itself is pkg-tax
 * selectTaxForDate; this service supplies the document date it selects by.
 */
@Injectable()
export class TaxDocumentDateService {
  constructor(private readonly prisma: PrismaService) {}

  /** Current UTC day; injected so the policy stays clock-free. */
  private todayUtc(): string {
    return new Date().toISOString().slice(0, 10);
  }

  async resolveAccountMoveDate(moveId: bigint): Promise<string> {
    const move = await this.prisma.client.accountMove.findUnique({
      where: { id: moveId },
      select: {
        moveType: true,
        state: true,
        date: true,
        invoiceDate: true,
        taxableSupplyDate: true,
      },
    });
    if (move === null) fail('document_not_found', `account move ${moveId} was not found`);
    const document: AccountMoveDocumentInput = {
      kind: 'account_move',
      moveType: move.moveType,
      state: move.state,
      date: move.date,
      invoiceDate: move.invoiceDate,
      taxableSupplyDate: move.taxableSupplyDate,
    };
    return resolveDocumentDate(document, this.todayUtc());
  }

  async resolveSaleOrderDate(orderId: bigint): Promise<string> {
    return this.resolveOrderDate(orderId, 'sale_order');
  }

  async resolvePurchaseOrderDate(orderId: bigint): Promise<string> {
    return this.resolveOrderDate(orderId, 'purchase_order');
  }

  private async resolveOrderDate(
    orderId: bigint,
    kind: 'sale_order' | 'purchase_order',
  ): Promise<string> {
    const select = { dateOrder: true, partner: { select: { timezone: true } } } as const;
    const order =
      kind === 'sale_order'
        ? await this.prisma.client.saleOrder.findUnique({ where: { id: orderId }, select })
        : await this.prisma.client.purchaseOrder.findUnique({ where: { id: orderId }, select });
    if (order === null) fail('document_not_found', `${kind} ${orderId} was not found`);
    const document: OrderDocumentInput = {
      kind,
      dateOrder: order.dateOrder,
      partnerTimezone: order.partner?.timezone ?? null,
    };
    return resolveDocumentDate(document, this.todayUtc());
  }
}
