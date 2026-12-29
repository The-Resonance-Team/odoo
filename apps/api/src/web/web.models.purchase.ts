import { PrismaService } from '@odoo/pkg-db';

import { purchaseOrderFields, purchaseOrderWrites } from './web.writes.purchase-order';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** Odoo's datetime wire format for a Prisma timestamp. */
function odooDateTime(date: Date | null | undefined): string | false {
  return date === null || date === undefined
    ? false
    : date.toISOString().replace('T', ' ').slice(0, 19);
}

function decimal(value: unknown): number {
  if (value === null || value === undefined) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * purchase.order (purchase_order.py), minimal read surface served from the
 * PurchaseOrder table. The field set is the header fields the webclient reads
 * for list/form views plus order_line; computed business methods are out of scope.
 */
export const purchaseOrderModel: ModelDescriptor = {
  model: 'purchase.order',
  order: 'priority desc, id desc',
  writes: purchaseOrderWrites,
  fields: purchaseOrderFields,
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.purchaseOrder.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        state: true,
        priority: true,
        partnerRef: true,
        dateOrder: true,
        dateApprove: true,
        datePlanned: true,
        origin: true,
        note: true,
        amountUntaxed: true,
        amountTax: true,
        amountTotal: true,
        invoiceStatus: true,
        locked: true,
        partner: { select: { id: true, name: true } },
        company: { select: { id: true, name: true } },
        currency: { select: { id: true, code: true } },
        user: { select: { id: true, login: true, partner: { select: { name: true } } } },
        purchaseOrderLines: {
          select: { id: true },
          orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
        },
      },
      orderBy: [{ priority: 'desc' }, { id: 'desc' }],
    });
    return new Map(
      rows.map((row) => {
        const userName = row.user?.partner?.name ?? row.user?.login ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name,
          display_name: row.name,
          state: row.state ?? false,
          priority: row.priority ?? '0',
          partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
          partner_ref: row.partnerRef ?? false,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          currency_id: row.currency ? [Number(row.currency.id), row.currency.code] : false,
          user_id: row.user ? [Number(row.user.id), userName] : false,
          date_order: odooDateTime(row.dateOrder),
          date_approve: odooDateTime(row.dateApprove),
          date_planned: odooDateTime(row.datePlanned),
          origin: row.origin ?? false,
          note: row.note ?? false,
          amount_untaxed: decimal(row.amountUntaxed),
          amount_tax: decimal(row.amountTax),
          amount_total: decimal(row.amountTotal),
          invoice_status: row.invoiceStatus ?? false,
          locked: row.locked ?? false,
          order_line: (row.purchaseOrderLines ?? []).map((line) => Number(line.id)),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
