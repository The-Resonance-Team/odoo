import { PrismaService } from '@odoo/pkg-db';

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
 * for list/form views; writes and computed business methods are out of scope.
 */
export const purchaseOrderModel: ModelDescriptor = {
  model: 'purchase.order',
  order: 'priority desc, id desc',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Order Reference', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    state: {
      type: 'selection',
      string: 'Status',
      selection: [
        ['draft', 'RFQ'],
        ['sent', 'RFQ Sent'],
        ['to approve', 'To Approve'],
        ['purchase', 'Purchase Order'],
        ['cancel', 'Cancelled'],
      ],
    },
    priority: {
      type: 'selection',
      string: 'Priority',
      selection: [
        ['0', 'Normal'],
        ['1', 'Urgent'],
      ],
    },
    partner_id: { type: 'many2one', string: 'Vendor', relation: 'res.partner', required: true },
    partner_ref: { type: 'char', string: 'Vendor Reference' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company', required: true },
    currency_id: { type: 'many2one', string: 'Currency', relation: 'res.currency', required: true },
    user_id: { type: 'many2one', string: 'Buyer', relation: 'res.users' },
    date_order: { type: 'datetime', string: 'Order Deadline', required: true },
    date_approve: { type: 'datetime', string: 'Order Date' },
    date_planned: { type: 'datetime', string: 'Expected Arrival' },
    origin: { type: 'char', string: 'Source' },
    note: { type: 'html', string: 'Terms and Conditions' },
    amount_untaxed: { type: 'monetary', string: 'Untaxed Amount' },
    amount_tax: { type: 'monetary', string: 'Taxes' },
    amount_total: { type: 'monetary', string: 'Total' },
    invoice_status: {
      type: 'selection',
      string: 'Billing Status',
      selection: [
        ['no', 'Nothing to Bill'],
        ['to invoice', 'Waiting Bills'],
        ['invoiced', 'Fully Billed'],
      ],
    },
    locked: { type: 'boolean', string: 'Locked' },
  },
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
        };
        return [row.id, record] as const;
      }),
    );
  },
};
