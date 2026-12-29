import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';
import { companyWrites } from './web.writes.company';

/** Every company row with the relations the webclient's company switcher reads. */
export async function companyRecords(
  prisma: PrismaService,
  ids?: readonly bigint[],
): Promise<Map<bigint, OrmRecord>> {
  const rows = await prisma.client.company.findMany({
    where: ids === undefined ? {} : { id: { in: [...ids] } },
    include: {
      currency: { select: { id: true, code: true } },
      partner: {
        select: {
          id: true,
          name: true,
          country: { select: { id: true, name: true } },
        },
      },
      parent: { select: { id: true, name: true } },
      children: { select: { id: true }, orderBy: { id: 'asc' } },
    },
    orderBy: [{ sequence: 'asc' }, { name: 'asc' }],
  });
  return new Map(
    rows.map((row) => {
      const record: OrmRecord = {
        id: Number(row.id),
        name: row.name,
        display_name: row.name,
        active: row.active ?? true,
        sequence: row.sequence,
        currency_id: row.currency ? [Number(row.currency.id), row.currency.code] : false,
        partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
        parent_id: row.parent ? [Number(row.parent.id), row.parent.name] : false,
        child_ids: row.children.map((child) => Number(child.id)),
        country_id:
          row.partner?.country === null || row.partner?.country === undefined
            ? false
            : [
                Number(row.partner.country.id),
                resolveTranslatedText(row.partner.country.name) ?? '',
              ],
        email: row.email ?? false,
        phone: row.phone ?? false,
      };
      return [row.id, record] as const;
    }),
  );
}

/** res.company (res_company.py), served from the Company table. */
export const companyModel: ModelDescriptor = {
  model: 'res.company',
  order: 'sequence, name',
  writes: companyWrites,
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Company Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    active: { type: 'boolean', string: 'Active' },
    sequence: { type: 'integer', string: 'Sequence' },
    parent_id: { type: 'many2one', string: 'Parent Company', relation: 'res.company' },
    child_ids: { type: 'one2many', string: 'Branches', relation: 'res.company' },
    partner_id: { type: 'many2one', string: 'Partner', relation: 'res.partner' },
    currency_id: { type: 'many2one', string: 'Currency', relation: 'res.currency' },
    country_id: { type: 'many2one', string: 'Country', relation: 'res.country' },
    email: { type: 'char', string: 'Email' },
    phone: { type: 'char', string: 'Phone' },
  },
  load: companyRecords,
};
