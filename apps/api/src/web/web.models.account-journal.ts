import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * account.journal (account_journal.py), served from the AccountJournal table.
 * Minimal read surface: identity, type, company/currency and the default account
 * the web client needs to pick and display journals.
 */
export const accountJournalModel: ModelDescriptor = {
  model: 'account.journal',
  order: 'sequence, type, code',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Journal Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    code: { type: 'char', string: 'Sequence Prefix', required: true },
    type: {
      type: 'selection',
      string: 'Type',
      selection: [
        ['sale', 'Sales'],
        ['purchase', 'Purchase'],
        ['cash', 'Cash'],
        ['bank', 'Bank'],
        ['credit', 'Credit Card'],
        ['general', 'Miscellaneous'],
      ],
      required: true,
    },
    active: { type: 'boolean', string: 'Active' },
    sequence: { type: 'integer', string: 'Sequence' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    currency_id: { type: 'many2one', string: 'Currency', relation: 'res.currency' },
    default_account_id: {
      type: 'many2one',
      string: 'Default Account',
      relation: 'account.account',
    },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.accountJournal.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        code: true,
        type: true,
        active: true,
        sequence: true,
        company: { select: { id: true, name: true } },
        currency: { select: { id: true, code: true } },
        defaultAccount: { select: { id: true, name: true } },
      },
      orderBy: [{ sequence: 'asc' }, { type: 'asc' }, { code: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row: (typeof rows)[number]) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const defaultAccountName = row.defaultAccount
          ? resolveTranslatedText(row.defaultAccount.name)
          : null;
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: name,
          code: row.code,
          type: row.type,
          active: row.active ?? true,
          sequence: row.sequence ?? 10,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          currency_id: row.currency ? [Number(row.currency.id), row.currency.code] : false,
          default_account_id: row.defaultAccount
            ? [Number(row.defaultAccount.id), defaultAccountName ?? '']
            : false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
