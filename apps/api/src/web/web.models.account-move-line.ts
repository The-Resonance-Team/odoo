import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { accountMoveLineFields } from './web.writes.account-move-line';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** Serialize a stored PostgreSQL date, without applying a user timezone. */
function odooDate(date: Date | null): string | false {
  return date?.toISOString().split('T')[0] ?? false;
}

/** Odoo 20 account_move_line.py: _format_aml_name. */
function displayName(name: string | null, ref: string | null, moveName: string | null): string {
  const names: string[] = [];
  if (moveName && moveName !== '/') names.push(moveName);
  if (ref && ref !== '/') names.push(`(${ref})`);
  if (name && !['/', moveName, `${ref} - ${moveName}`, ref].includes(name)) names.push(name);
  return names.join(' ') || 'Draft Entry';
}

/**
 * Stored account.move.line values only: no accounting recomputation or direct
 * generic writes. The exported field map is shared with the minimal line_ids
 * comodel write target in web.writes.account-move-line.ts.
 * Odoo 20: addons/account/models/account_move_line.py at 67611077d3ee.
 * Gaps and relation-label limits: docs/diff/account-move-line.md.
 */
export const accountMoveLineModel: ModelDescriptor = {
  model: 'account.move.line',
  order: 'date desc, move_name desc, id',
  fields: accountMoveLineFields,
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.accountMoveLine.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        move: { select: { id: true, name: true } },
        moveName: true,
        journal: { select: { id: true, name: true } },
        company: { select: { id: true, name: true } },
        companyCurrency: { select: { id: true, code: true } },
        currency: { select: { id: true, code: true } },
        account: { select: { id: true, name: true } },
        partner: { select: { id: true, name: true } },
        date: true,
        invoiceDate: true,
        dateMaturity: true,
        ref: true,
        sequence: true,
        parentState: true,
        displayType: true,
        debit: true,
        credit: true,
        balance: true,
        amountCurrency: true,
        amountResidual: true,
        amountResidualCurrency: true,
        reconciled: true,
      },
      orderBy: [{ date: 'desc' }, { moveName: 'desc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name ?? false,
          // ponytail: no product-name fallback. Upgrade if product fields join this read surface.
          display_name: displayName(row.name, row.ref, row.move.name),
          move_id: [Number(row.move.id), row.move.name ?? ''],
          move_name: row.moveName ?? false,
          journal_id: row.journal
            ? [Number(row.journal.id), resolveTranslatedText(row.journal.name) ?? '']
            : false,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          company_currency_id: row.companyCurrency
            ? [Number(row.companyCurrency.id), row.companyCurrency.code]
            : false,
          currency_id: [Number(row.currency.id), row.currency.code],
          account_id: row.account
            ? [Number(row.account.id), resolveTranslatedText(row.account.name) ?? '']
            : false,
          partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
          date: odooDate(row.date),
          invoice_date: odooDate(row.invoiceDate),
          date_maturity: odooDate(row.dateMaturity),
          ref: row.ref ?? false,
          sequence: row.sequence ?? 0,
          parent_state: row.parentState ?? false,
          display_type: row.displayType,
          debit: Number(row.debit ?? 0),
          credit: Number(row.credit ?? 0),
          balance: Number(row.balance ?? 0),
          amount_currency: Number(row.amountCurrency ?? 0),
          amount_residual: Number(row.amountResidual ?? 0),
          amount_residual_currency: Number(row.amountResidualCurrency ?? 0),
          reconciled: row.reconciled ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
