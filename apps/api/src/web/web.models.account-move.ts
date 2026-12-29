import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { formatDate } from './web.records';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

function amount(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return Number(value);
}

function dateOnly(value: Date | null | undefined): string | false {
  return value === null || value === undefined ? false : formatDate(value);
}

/**
 * account.move (account_move.py), served from the AccountMove table. Minimal
 * read surface for journal entries and invoices: identity, dates, status,
 * relations and stored totals. Display name is the move number (or '*' when
 * unset), not Odoo's full draft-name computation.
 */
export const accountMoveModel: ModelDescriptor = {
  model: 'account.move',
  order: 'date desc, name desc, id desc',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Number' },
    display_name: { type: 'char', string: 'Display Name' },
    ref: { type: 'char', string: 'Reference' },
    date: { type: 'date', string: 'Date', required: true },
    invoice_date: { type: 'date', string: 'Invoice/Bill Date' },
    invoice_date_due: { type: 'date', string: 'Due Date' },
    state: {
      type: 'selection',
      string: 'Status',
      selection: [
        ['draft', 'Draft'],
        ['posted', 'Posted'],
        ['cancel', 'Cancelled'],
      ],
    },
    move_type: {
      type: 'selection',
      string: 'Type',
      selection: [
        ['entry', 'Journal Entry'],
        ['out_invoice', 'Customer Invoice'],
        ['out_refund', 'Customer Credit Note'],
        ['in_invoice', 'Vendor Bill'],
        ['in_refund', 'Vendor Credit Note'],
        ['out_receipt', 'Sales Receipt'],
        ['in_receipt', 'Purchase Receipt'],
      ],
    },
    payment_state: {
      type: 'selection',
      string: 'Payment Status',
      selection: [
        ['not_paid', 'Not Paid'],
        ['in_payment', 'In Payment'],
        ['paid', 'Paid'],
        ['partial', 'Partially Paid'],
        ['reversed', 'Reversed'],
        ['blocked', 'Blocked'],
        ['invoicing_legacy', 'Invoicing App Legacy'],
      ],
    },
    journal_id: {
      type: 'many2one',
      string: 'Journal',
      relation: 'account.journal',
      required: true,
    },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    partner_id: { type: 'many2one', string: 'Partner', relation: 'res.partner' },
    commercial_partner_id: {
      type: 'many2one',
      string: 'Commercial Entity',
      relation: 'res.partner',
    },
    currency_id: { type: 'many2one', string: 'Currency', relation: 'res.currency', required: true },
    invoice_payment_term_id: {
      type: 'many2one',
      string: 'Payment Terms',
      relation: 'account.payment.term',
    },
    invoice_user_id: { type: 'many2one', string: 'Salesperson', relation: 'res.users' },
    amount_untaxed: { type: 'monetary', string: 'Untaxed Amount' },
    amount_tax: { type: 'monetary', string: 'Tax' },
    amount_total: { type: 'monetary', string: 'Total' },
    amount_residual: { type: 'monetary', string: 'Amount Due' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.accountMove.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        ref: true,
        date: true,
        invoiceDate: true,
        invoiceDateDue: true,
        state: true,
        moveType: true,
        paymentState: true,
        journal: { select: { id: true, name: true } },
        company: { select: { id: true, name: true } },
        partner: { select: { id: true, name: true } },
        commercialPartner: { select: { id: true, name: true } },
        currency: { select: { id: true, code: true } },
        invoicePaymentTerm: { select: { id: true, name: true } },
        invoiceUser: { select: { id: true, partner: { select: { name: true } } } },
        amountUntaxed: true,
        amountTax: true,
        amountTotal: true,
        amountResidual: true,
      },
      orderBy: [{ date: 'desc' }, { name: 'desc' }, { id: 'desc' }],
    });
    return new Map(
      rows.map((row) => {
        const name = row.name ?? '*';
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name ?? false,
          display_name: name,
          ref: row.ref ?? false,
          date: dateOnly(row.date),
          invoice_date: dateOnly(row.invoiceDate),
          invoice_date_due: dateOnly(row.invoiceDateDue),
          state: row.state,
          move_type: row.moveType,
          payment_state: row.paymentState ?? false,
          journal_id: [Number(row.journal.id), resolveTranslatedText(row.journal.name) ?? ''],
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
          commercial_partner_id: row.commercialPartner
            ? [Number(row.commercialPartner.id), row.commercialPartner.name ?? '']
            : false,
          currency_id: [Number(row.currency.id), row.currency.code],
          invoice_payment_term_id: row.invoicePaymentTerm
            ? [
                Number(row.invoicePaymentTerm.id),
                resolveTranslatedText(row.invoicePaymentTerm.name) ?? '',
              ]
            : false,
          invoice_user_id: row.invoiceUser
            ? [Number(row.invoiceUser.id), row.invoiceUser.partner.name ?? '']
            : false,
          amount_untaxed: amount(row.amountUntaxed),
          amount_tax: amount(row.amountTax),
          amount_total: amount(row.amountTotal),
          amount_residual: amount(row.amountResidual),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
