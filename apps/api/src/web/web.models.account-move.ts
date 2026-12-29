import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { formatDate } from './web.records';
import { accountMoveFields, accountMoveWrites } from './web.writes.account-move';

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
 * relations, stored totals and the line_ids id projection. Display name is
 * the move number (or '*' when unset), not Odoo's full draft-name computation.
 * Writes and their limits: docs/diff/web-write.md, docs/diff/account-move.md.
 */
export const accountMoveModel: ModelDescriptor = {
  model: 'account.move',
  order: 'date desc, name desc, id desc',
  fields: accountMoveFields,
  writes: accountMoveWrites,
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
        accountMoveLines: {
          select: { id: true },
          orderBy: [{ id: 'asc' }],
        },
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
          line_ids: (row.accountMoveLines ?? []).map((line) => Number(line.id)),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
