import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * product.pricelist (product_pricelist.py), served from the ProductPricelist
 * table. display_name follows Odoo's "name (currency)" composition.
 */
export const pricelistModel: ModelDescriptor = {
  model: 'product.pricelist',
  order: 'sequence, id, name',
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Pricelist Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    active: { type: 'boolean', string: 'Active' },
    sequence: { type: 'integer', string: 'Sequence' },
    currency_id: { type: 'many2one', string: 'Currency', relation: 'res.currency', required: true },
    company_id: { type: 'many2one', string: 'Company', relation: 'res.company' },
    country_group_ids: {
      type: 'many2many',
      string: 'Country Groups',
      relation: 'res.country.group',
    },
    item_ids: { type: 'one2many', string: 'Pricelist Rules', relation: 'product.pricelist.item' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.productPricelist.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        active: true,
        sequence: true,
        currency: { select: { id: true, code: true } },
        company: { select: { id: true, name: true } },
        countryGroups: { select: { groupId: true } },
        items: { select: { id: true }, orderBy: { id: 'asc' } },
      },
      orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const currencyName = row.currency?.code ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          display_name: currencyName ? `${name} (${currencyName})` : name,
          active: row.active ?? true,
          sequence: row.sequence ?? 16,
          currency_id: row.currency ? [Number(row.currency.id), row.currency.code] : false,
          company_id: row.company ? [Number(row.company.id), row.company.name] : false,
          country_group_ids: row.countryGroups.map((group) => Number(group.groupId)),
          item_ids: row.items.map((item) => Number(item.id)),
        };
        return [row.id, record] as const;
      }),
    );
  },
};
