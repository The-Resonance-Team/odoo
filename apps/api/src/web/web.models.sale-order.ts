import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { formatDate, formatDatetime } from './web.records';
import { overageTemplateFields, saleOverage } from './web.sale-delivery';
import { invoiceIds } from './web.sale-invoice-links';
import { saleOrderFields, saleOrderWrites } from './web.writes.sale-order';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

function toNumber(value: unknown): number | false {
  if (value === null || value === undefined) return false;
  return Number(value);
}

function datetimeOrFalse(value: Date | null | undefined): string | false {
  return value === null || value === undefined ? false : formatDatetime(value);
}

function dateOrFalse(value: Date | null | undefined): string | false {
  return value === null || value === undefined ? false : formatDate(value);
}

/**
 * sale.order (sale/models/sale_order.py), served from the SaleOrder table.
 * Minimal read surface: identity, partners, commercial state and totals.
 */
export const saleOrderModel: ModelDescriptor = {
  model: 'sale.order',
  order: 'date_order desc, id desc',
  writes: saleOrderWrites,
  fields: saleOrderFields,
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.saleOrder.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        state: true,
        dateOrder: true,
        commitmentDate: true,
        validityDate: true,
        createdAt: true,
        clientOrderRef: true,
        origin: true,
        reference: true,
        note: true,
        partner: { select: { id: true, name: true } },
        partnerInvoice: { select: { id: true, name: true } },
        partnerShipping: { select: { id: true, name: true } },
        company: { select: { id: true, name: true } },
        currency: { select: { id: true, code: true } },
        currencyRate: true,
        pricelist: { select: { id: true, name: true } },
        user: { select: { id: true, login: true, partner: { select: { name: true } } } },
        team: { select: { id: true, name: true } },
        paymentTerm: { select: { id: true, name: true } },
        fiscalPosition: { select: { id: true, name: true } },
        incotermRel: { select: { id: true, name: true } },
        incotermLocation: true,
        invoiceStatus: true,
        invoicingClosed: true,
        invoiceOverages: true,
        amountUntaxed: true,
        amountTax: true,
        amountTotal: true,
        locked: true,
        requireSignature: true,
        signedBy: true,
        signedOn: true,
        saleOrderLines: {
          select: {
            id: true,
            saleOrderLineInvoices: {
              select: {
                invoiceLine: { select: { move: { select: { id: true, moveType: true } } } },
              },
              orderBy: [
                { invoiceLine: { date: 'desc' } },
                { invoiceLine: { moveName: 'desc' } },
                { invoiceLine: { id: 'asc' } },
              ],
            },
            productUomQty: true,
            qtyDelivered: true,
            product: { select: { template: { select: overageTemplateFields } } },
          },
          orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
        },
      },
      orderBy: [{ dateOrder: 'desc' }, { id: 'desc' }],
    });
    return new Map(
      rows.map((row: (typeof rows)[number]) => {
        const userName = row.user?.partner.name ?? row.user?.login ?? '';
        let linkedIds: number[] | undefined;
        const invoices = () => (linkedIds ??= invoiceIds(row.saleOrderLines));
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name,
          display_name: row.name,
          state: row.state ?? false,
          date_order: formatDatetime(row.dateOrder),
          commitment_date: datetimeOrFalse(row.commitmentDate),
          validity_date: dateOrFalse(row.validityDate),
          create_date: datetimeOrFalse(row.createdAt),
          client_order_ref: row.clientOrderRef ?? false,
          origin: row.origin ?? false,
          reference: row.reference ?? false,
          note: row.note ?? false,
          partner_id: [Number(row.partner.id), row.partner.name ?? ''],
          partner_invoice_id: [Number(row.partnerInvoice.id), row.partnerInvoice.name ?? ''],
          partner_shipping_id: [Number(row.partnerShipping.id), row.partnerShipping.name ?? ''],
          company_id: [Number(row.company.id), row.company.name],
          currency_id: row.currency ? [Number(row.currency.id), row.currency.code] : false,
          currency_rate: toNumber(row.currencyRate),
          pricelist_id: row.pricelist
            ? [Number(row.pricelist.id), resolveTranslatedText(row.pricelist.name) ?? '']
            : false,
          user_id: row.user ? [Number(row.user.id), userName] : false,
          team_id: row.team
            ? [Number(row.team.id), resolveTranslatedText(row.team.name) ?? '']
            : false,
          payment_term_id: row.paymentTerm
            ? [Number(row.paymentTerm.id), resolveTranslatedText(row.paymentTerm.name) ?? '']
            : false,
          fiscal_position_id: row.fiscalPosition
            ? [Number(row.fiscalPosition.id), resolveTranslatedText(row.fiscalPosition.name) ?? '']
            : false,
          incoterm: row.incotermRel
            ? [Number(row.incotermRel.id), resolveTranslatedText(row.incotermRel.name) ?? '']
            : false,
          incoterm_location: row.incotermLocation ?? false,
          get invoice_ids() {
            return invoices();
          },
          get invoice_count() {
            return invoices().length;
          },
          // Use the full relation before nested presentation limits or reordering.
          get has_overages() {
            return row.saleOrderLines.some((line) => saleOverage(line) !== 0);
          },
          get invoice_overages() {
            if (row.invoiceOverages !== null && typeof row.invoiceOverages !== 'boolean') {
              throw new BadRequestException('sale.order: invalid stored invoice_overages');
            }
            return row.invoiceOverages === true;
          },
          invoicing_closed: row.invoicingClosed === true,
          invoice_status: row.invoiceStatus ?? false,
          amount_untaxed: toNumber(row.amountUntaxed),
          amount_tax: toNumber(row.amountTax),
          amount_total: toNumber(row.amountTotal),
          locked: row.locked ?? false,
          require_signature: row.requireSignature ?? false,
          signed_by: row.signedBy ?? false,
          signed_on: datetimeOrFalse(row.signedOn),
          order_line: (row.saleOrderLines ?? []).map((line) => Number(line.id)),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
