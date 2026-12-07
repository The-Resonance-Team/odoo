import type { PrismaService } from '@odoo/pkg-db';

import { resolveDocumentDate } from '../tax-document-date/tax-document-date.policy';

import { fail } from './tax-document-compute.errors';

/** What the compute materialization needs from a document. */
export interface DocumentRead {
  readonly documentDate: string;
  readonly companyId: bigint | null;
  readonly currencyId: bigint | null;
  readonly isRefund: boolean;
  readonly documentTaxMode: 'tax_included' | 'tax_excluded' | null;
  /** Line taxes in document order, duplicates kept for the caller to dedupe. */
  readonly taxIds: readonly bigint[];
  readonly fiscalPositionId: bigint | null;
}

export function taxModeOf(value: string | null): 'tax_included' | 'tax_excluded' | null {
  return value === 'tax_included' || value === 'tax_excluded' ? value : null;
}

export function uniqueIds(ids: readonly bigint[]): bigint[] {
  return [...new Set(ids.map((id) => id.toString()))].map((id) => BigInt(id));
}

export async function readAccountMove(
  prisma: PrismaService,
  moveId: bigint,
  today: string,
): Promise<DocumentRead> {
  const move = await prisma.client.accountMove.findUnique({
    where: { id: moveId },
    select: {
      companyId: true,
      currencyId: true,
      moveType: true,
      state: true,
      date: true,
      invoiceDate: true,
      taxableSupplyDate: true,
      documentTaxMode: true,
      fiscalPositionId: true,
      accountMoveLines: {
        orderBy: { id: 'asc' },
        select: { taxes: { select: { accountTaxId: true } } },
      },
    },
  });
  if (move === null) fail('document_not_found', `account move ${moveId} was not found`);
  return {
    documentDate: resolveDocumentDate(
      {
        kind: 'account_move',
        moveType: move.moveType,
        state: move.state,
        date: move.date,
        invoiceDate: move.invoiceDate,
        taxableSupplyDate: move.taxableSupplyDate,
      },
      today,
    ),
    companyId: move.companyId,
    currencyId: move.currencyId,
    isRefund: move.moveType === 'out_refund' || move.moveType === 'in_refund',
    documentTaxMode: taxModeOf(move.documentTaxMode),
    taxIds: move.accountMoveLines.flatMap((line) => line.taxes.map((t) => t.accountTaxId)),
    fiscalPositionId: move.fiscalPositionId,
  };
}

export async function readPosOrder(
  prisma: PrismaService,
  orderId: bigint,
  today: string,
): Promise<DocumentRead> {
  const order = await prisma.client.posOrder.findUnique({
    where: { id: orderId },
    select: {
      companyId: true,
      dateOrder: true,
      partner: { select: { timezone: true } },
      posOrderLines: {
        orderBy: { id: 'asc' },
        select: { taxes: { select: { accountTaxId: true } } },
      },
    },
  });
  if (order === null) fail('document_not_found', `POS order ${orderId} was not found`);
  return {
    documentDate: resolveDocumentDate(
      {
        kind: 'pos_order',
        dateOrder: order.dateOrder,
        partnerTimezone: order.partner?.timezone ?? null,
      },
      today,
    ),
    companyId: order.companyId,
    // pos_order has no currency or fiscal position column in this schema.
    currencyId: null,
    isRefund: false,
    documentTaxMode: null,
    taxIds: order.posOrderLines.flatMap((line) => line.taxes.map((t) => t.accountTaxId)),
    fiscalPositionId: null,
  };
}

export async function readSaleOrder(
  prisma: PrismaService,
  orderId: bigint,
  today: string,
): Promise<DocumentRead> {
  const order = await prisma.client.saleOrder.findUnique({
    where: { id: orderId },
    select: {
      companyId: true,
      currencyId: true,
      documentTaxMode: true,
      dateOrder: true,
      fiscalPositionId: true,
      partner: { select: { timezone: true } },
      saleOrderLines: {
        orderBy: { id: 'asc' },
        select: { taxes: { select: { accountTaxId: true } } },
      },
    },
  });
  if (order === null) fail('document_not_found', `sale order ${orderId} was not found`);
  return {
    documentDate: resolveDocumentDate(
      {
        kind: 'sale_order',
        dateOrder: order.dateOrder,
        partnerTimezone: order.partner?.timezone ?? null,
      },
      today,
    ),
    companyId: order.companyId,
    currencyId: order.currencyId,
    isRefund: false,
    documentTaxMode: taxModeOf(order.documentTaxMode),
    taxIds: order.saleOrderLines.flatMap((line) => line.taxes.map((t) => t.accountTaxId)),
    fiscalPositionId: order.fiscalPositionId,
  };
}

export async function readPurchaseOrder(
  prisma: PrismaService,
  orderId: bigint,
  today: string,
): Promise<DocumentRead> {
  const order = await prisma.client.purchaseOrder.findUnique({
    where: { id: orderId },
    select: {
      companyId: true,
      currencyId: true,
      documentTaxMode: true,
      dateOrder: true,
      fiscalPositionId: true,
      partner: { select: { timezone: true } },
      purchaseOrderLines: {
        orderBy: { id: 'asc' },
        select: { taxes: { select: { accountTaxId: true } } },
      },
    },
  });
  if (order === null) fail('document_not_found', `purchase order ${orderId} was not found`);
  return {
    documentDate: resolveDocumentDate(
      {
        kind: 'purchase_order',
        dateOrder: order.dateOrder,
        partnerTimezone: order.partner?.timezone ?? null,
      },
      today,
    ),
    companyId: order.companyId,
    currencyId: order.currencyId,
    isRefund: false,
    documentTaxMode: taxModeOf(order.documentTaxMode),
    taxIds: order.purchaseOrderLines.flatMap((line) => line.taxes.map((t) => t.accountTaxId)),
    fiscalPositionId: order.fiscalPositionId,
  };
}
