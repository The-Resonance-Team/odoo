import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * The stored company-dependent account code: a JSON object keyed by company id,
 * or a plain string. The first non-empty value (sorted by key) is used as the
 * minimal read representation when no company context is available.
 */
function codeOf(codeStore: unknown): string | false {
  if (typeof codeStore === 'string') return codeStore || false;
  if (codeStore && typeof codeStore === 'object' && !Array.isArray(codeStore)) {
    const values = Object.entries(codeStore as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, value]) => (typeof value === 'string' ? value : ''))
      .filter((value) => value !== '');
    return values[0] ?? false;
  }
  return false;
}

/**
 * account.account (account_account.py), served from the AccountAccount table.
 * Minimal read surface: code is the stored company-dependent code without the
 * Odoo company-context computation, and display_name is "code name" (or name).
 */
export const accountAccountModel: ModelDescriptor = {
  model: 'account.account',
  order: 'id',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Account Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    code: { type: 'char', string: 'Code' },
    account_type: {
      type: 'selection',
      string: 'Type',
      required: true,
      selection: [
        ['asset_receivable', 'Receivable'],
        ['asset_cash', 'Bank and Cash'],
        ['asset_current', 'Current Assets'],
        ['asset_non_current', 'Non-current Assets'],
        ['asset_prepayments', 'Prepayments'],
        ['asset_fixed', 'Fixed Assets'],
        ['liability_payable', 'Payable'],
        ['liability_credit_card', 'Credit Card'],
        ['liability_current', 'Current Liabilities'],
        ['liability_non_current', 'Non-current Liabilities'],
        ['equity', 'Equity'],
        ['equity_unaffected', 'Current Year Earnings'],
        ['equity_retained', 'Retained Earnings'],
        ['income', 'Income'],
        ['income_other', 'Other Income'],
        ['expense', 'Expenses'],
        ['expense_other', 'Other Expenses'],
        ['expense_depreciation', 'Depreciation'],
        ['expense_direct_cost', 'Cost of Revenue'],
        ['off_balance', 'Off-Balance Sheet'],
      ],
    },
    active: { type: 'boolean', string: 'Active' },
    reconcile: { type: 'boolean', string: 'Allow Reconciliation' },
    non_trade: { type: 'boolean', string: 'Non Trade' },
    currency_id: { type: 'many2one', string: 'Account Currency', relation: 'res.currency' },
    company_ids: { type: 'many2many', string: 'Companies', relation: 'res.company' },
    note: { type: 'text', string: 'Internal Notes' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.accountAccount.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        codeStore: true,
        accountType: true,
        active: true,
        reconcile: true,
        nonTrade: true,
        note: true,
        currency: { select: { id: true, code: true } },
        accountAccountCompanies: {
          select: { resCompanyId: true },
          orderBy: { resCompanyId: 'asc' },
        },
      },
      orderBy: { id: 'asc' },
    });
    return new Map(
      rows.map((row) => {
        const code = codeOf(row.codeStore);
        const name = resolveTranslatedText(row.name) ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: code ? `${code} ${name}` : name,
          code,
          account_type: row.accountType,
          active: row.active ?? true,
          reconcile: row.reconcile ?? false,
          non_trade: row.nonTrade ?? false,
          currency_id: row.currency ? [Number(row.currency.id), row.currency.code] : false,
          company_ids: row.accountAccountCompanies.map((company) => Number(company.resCompanyId)),
          note: row.note ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
