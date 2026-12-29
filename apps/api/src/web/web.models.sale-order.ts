import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { formatDate, formatDatetime } from './web.records';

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
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Order Reference', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    state: {
      type: 'selection',
      string: 'Status',
      selection: [
        ['draft', 'Quotation'],
        ['sent', 'Quotation Sent'],
        ['sale', 'Sales Order'],
        ['cancel', 'Cancelled'],
      ],
    },
    date_order: { type: 'datetime', string: 'Order Date', required: true },
    commitment_date: { type: 'datetime', string: 'Promised Delivery' },
    validity_date: { type: 'date', string: 'Expiration' },
    create_date: { type: 'datetime', string: 'Creation Date', readonly: true },
    client_order_ref: { type: 'char', string: 'Customer Reference' },
    origin: { type: 'char', string: 'Source Document' },
    reference: { type: 'char', string: 'Payment Ref.' },
    note: { type: 'html', string: 'Terms and conditions' },
    partner_id: { type: 'many2one', string: 'Customer', relation: 'res.partner', required: true },
    partner_invoice_id: {
      type: 'many2one',
      string: 'Invoice Address',
      relation: 'res.partner',
      required: true,
    },
    partner_shipping_id: {
      type: 'many2one',
      string: 'Delivery Address',
      relation: 'res.partner',
      required: true,
    },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company', required: true },
    currency_id: { type: 'many2one', string: 'Currency', relation: 'res.currency' },
    currency_rate: { type: 'float', string: 'Currency Rate' },
    pricelist_id: { type: 'many2one', string: 'Pricelist', relation: 'product.pricelist' },
    user_id: { type: 'many2one', string: 'Salesperson', relation: 'res.users' },
    team_id: { type: 'many2one', string: 'Sales Team', relation: 'crm.team' },
    payment_term_id: {
      type: 'many2one',
      string: 'Payment Terms',
      relation: 'account.payment.term',
    },
    fiscal_position_id: {
      type: 'many2one',
      string: 'Fiscal Position',
      relation: 'account.fiscal.position',
    },
    incoterm: { type: 'many2one', string: 'Incoterm', relation: 'account.incoterms' },
    incoterm_location: { type: 'char', string: 'Incoterm Location' },
    invoice_status: {
      type: 'selection',
      string: 'Invoice Status',
      selection: [
        ['upselling', 'Upselling Opportunity'],
        ['invoiced', 'Fully Invoiced'],
        ['to invoice', 'To Invoice'],
        ['no', 'Nothing to Invoice'],
      ],
    },
    amount_untaxed: { type: 'monetary', string: 'Untaxed Amount' },
    amount_tax: { type: 'monetary', string: 'Taxes' },
    amount_total: { type: 'monetary', string: 'Total' },
    locked: { type: 'boolean', string: 'Locked' },
    require_signature: { type: 'boolean', string: 'Online signature' },
    signed_by: { type: 'char', string: 'Signed By' },
    signed_on: { type: 'datetime', string: 'Signed On' },
  },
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
        amountUntaxed: true,
        amountTax: true,
        amountTotal: true,
        locked: true,
        requireSignature: true,
        signedBy: true,
        signedOn: true,
      },
      orderBy: [{ dateOrder: 'desc' }, { id: 'desc' }],
    });
    return new Map(
      rows.map((row: (typeof rows)[number]) => {
        const userName = row.user?.partner.name ?? row.user?.login ?? '';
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
          invoice_status: row.invoiceStatus ?? false,
          amount_untaxed: toNumber(row.amountUntaxed),
          amount_tax: toNumber(row.amountTax),
          amount_total: toNumber(row.amountTotal),
          locked: row.locked ?? false,
          require_signature: row.requireSignature ?? false,
          signed_by: row.signedBy ?? false,
          signed_on: datetimeOrFalse(row.signedOn),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
