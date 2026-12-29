import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

function analyticDisplayName(row: {
  readonly name: unknown;
  readonly code: string | null;
  readonly partner: {
    readonly commercialPartner: { readonly name: string | null } | null;
    readonly name: string | null;
  } | null;
}): string {
  let name = resolveTranslatedText(row.name) ?? '';
  if (row.code) {
    name = `[${row.code}] ${name}`;
  }
  const partnerName = row.partner?.commercialPartner?.name ?? row.partner?.name ?? null;
  if (partnerName) {
    name = `${name} - ${partnerName}`;
  }
  return name;
}

/**
 * account.analytic.account (analytic_account.py), served from the
 * AccountAnalyticAccount table. display_name follows Odoo's code + name +
 * commercial-partner composition; balance/debit/credit are not projected (they
 * depend on analytic lines and context dates).
 */
export const analyticAccountModel: ModelDescriptor = {
  model: 'account.analytic.account',
  order: 'plan_id, name asc',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Analytic Account', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    code: { type: 'char', string: 'Reference' },
    active: { type: 'boolean', string: 'Active' },
    plan_id: {
      type: 'many2one',
      string: 'Plan',
      relation: 'account.analytic.plan',
      required: true,
    },
    root_plan_id: { type: 'many2one', string: 'Root Plan', relation: 'account.analytic.plan' },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    partner_id: { type: 'many2one', string: 'Customer', relation: 'res.partner' },
    color: { type: 'integer', string: 'Color Index' },
    currency_id: { type: 'many2one', string: 'Currency', relation: 'res.currency' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.accountAnalyticAccount.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        code: true,
        active: true,
        plan: { select: { id: true, name: true, color: true } },
        rootPlan: { select: { id: true, name: true } },
        company: {
          select: { id: true, name: true, currency: { select: { id: true, code: true } } },
        },
        partner: {
          select: {
            id: true,
            name: true,
            commercialPartner: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ planId: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: analyticDisplayName(row),
          code: row.code ?? false,
          active: row.active ?? true,
          plan_id: row.plan
            ? [Number(row.plan.id), resolveTranslatedText(row.plan.name) ?? '']
            : false,
          root_plan_id: row.rootPlan
            ? [Number(row.rootPlan.id), resolveTranslatedText(row.rootPlan.name) ?? '']
            : false,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
          color: row.plan?.color ?? 0,
          currency_id: row.company?.currency
            ? [Number(row.company.currency.id), row.company.currency.code]
            : false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
