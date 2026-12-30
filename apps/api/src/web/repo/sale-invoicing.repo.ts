import { BadRequestException, ConflictException } from '@nestjs/common';
import { canBeInvoicedAlone as deliveryAllows } from '@odoo/addon-delivery';
import { computeSaleOrderInvoiceStatus, type SaleOrderInvoiceLine } from '@odoo/addon-sale';
import { canBeInvoicedAlone as loyaltyAllows, computeIsRewardLine } from '@odoo/addon-sale-loyalty';
import type { PrismaService } from '@odoo/pkg-db';
import { saleWriter } from './sale-actions.repo';
import { inTransaction, prismaOver } from '../web.writes.engine';

function lineStatus(value: string | null): SaleOrderInvoiceLine['invoiceStatus'] {
  if (value === null) return false;
  if (value === 'no' || value === 'invoiced' || value === 'upselling' || value === 'to invoice')
    return value;
  throw new BadRequestException('Invalid stored sale order line invoice status');
}

async function groupedLines(prisma: PrismaService, ids: bigint[]) {
  const grouped = new Map<bigint, SaleOrderInvoiceLine[]>();
  if (!ids.length) return grouped;
  const lines = await prisma.client.saleOrderLine.findMany({
    where: { orderId: { in: ids } },
    select: {
      orderId: true,
      invoiceStatus: true,
      isDownpayment: true,
      displayType: true,
      productId: true,
      order: {
        select: {
          company: { select: { companySale: { select: { saleDiscountProductId: true } } } },
        },
      },
      saleOrderLineDelivery: { select: { isDelivery: true } },
      saleOrderLineSaleLoyalty: { select: { rewardId: true } },
    },
  });
  for (const line of lines) {
    if (line.displayType || line.isDownpayment) continue;
    const discount = line.order.company.companySale?.saleDiscountProductId ?? null;
    const delivery = line.saleOrderLineDelivery?.isDelivery === true;
    const reward = computeIsRewardLine(line.saleOrderLineSaleLoyalty?.rewardId ?? null);
    const group = grouped.get(line.orderId) ?? [];
    group.push({
      invoiceStatus: lineStatus(line.invoiceStatus),
      canBeInvoicedAlone: loyaltyAllows({
        baseResult: deliveryAllows(line.productId !== discount, delivery),
        isRewardLine: reward,
      }),
    });
    grouped.set(line.orderId, group);
  }
  return grouped;
}

async function logTransitions(
  prisma: PrismaService,
  ids: bigint[],
  authorId: bigint,
  close: boolean,
) {
  if (!ids.length) return;
  const note = await prisma.client.externalIdentifier.findUnique({
    where: { module_name: { module: 'mail', name: 'mt_note' } },
    select: { modelName: true, recordId: true },
  });
  const subtypeId = note?.modelName === 'mail.message.subtype' ? note.recordId : null;
  const date = new Date();
  await prisma.client.mailMessage.createMany({
    data: ids.map((resId) => ({
      model: 'sale.order',
      resId,
      authorId,
      subtypeId,
      date,
      messageType: 'notification',
      body: close ? 'Invoicing closed' : 'Invoicing reopened',
      isInternal: true,
      emailAddSignature: false,
    })),
  });
}

export async function transitionInvoicing(
  prisma: PrismaService,
  userId: bigint,
  ids: bigint[],
  close: boolean,
): Promise<void> {
  await inTransaction(prisma, async (tx) => {
    const db = prismaOver(tx);
    const actor = await saleWriter(db, userId, 'invoicing');
    if (!ids.length) return;
    const rows = await db.client.saleOrder.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        state: true,
        companyId: true,
        userId: true,
        invoicingClosed: true,
        invoiceStatus: true,
      },
    });
    const orders = actor.authorize(ids, rows);
    if (close) {
      const invalid = orders.filter((row) => row.state !== 'sale');
      if (invalid.length)
        throw new BadRequestException(
          `Cannot close ${invalid.map((row) => row.name).join(', ')}: must be in 'Sales Order' state.`,
        );
    }
    const reopenIds = close
      ? []
      : orders.filter((row) => row.invoicingClosed && row.state === 'sale').map((row) => row.id);
    const lines = await groupedLines(db, reopenIds);
    const changed: bigint[] = [];
    // Validate in caller order, then acquire row locks in a consistent order.
    orders.sort((left, right) => Number(left.id - right.id));
    await orders.reduce(async (previous, row) => {
      await previous;
      const { id, state, companyId, invoicingClosed } = row;
      const transition = (invoicingClosed === true) !== close;
      if (!transition && (!close || row.invoiceStatus === 'invoiced')) return;
      const invoiceStatus = computeSaleOrderInvoiceStatus({
        state,
        invoicingClosed: close,
        lines: lines.get(id) ?? [],
      });
      const result = await db.client.saleOrder.updateMany({
        where: {
          id,
          state,
          companyId,
          userId: row.userId,
          invoicingClosed,
          invoiceStatus: row.invoiceStatus,
        },
        data: { invoicingClosed: close, invoiceStatus },
      });
      if (result.count !== 1)
        throw new ConflictException('Sale order changed during invoicing; retry the action');
      if (transition) changed.push(id);
    }, Promise.resolve());
    await logTransitions(db, changed, actor.partnerId, close);
  });
}
