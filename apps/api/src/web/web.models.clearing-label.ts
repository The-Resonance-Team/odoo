import type { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';
import type { ModelWrites } from './web.writes';

/**
 * clearing.label (clearing_label.py), served from the ClearingLabel table.
 * The label's country is projected as a many2one; display_name falls back to
 * the name as Odoo does outside the formatted-display context.
 */
export const clearingLabelModel: ModelDescriptor = {
  model: 'clearing.label',
  order: 'id',
  writes: {
    prismaModel: 'clearingLabel',
    columns: { name: 'name' },
    many2one: { country_id: 'countryId' },
    defaults: {},
  } satisfies ModelWrites,
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    country_id: { type: 'many2one', string: 'Country', relation: 'res.country' },
    country_code: { type: 'char', string: 'Country Code' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.clearingLabel.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: {
        id: true,
        name: true,
        country: { select: { id: true, name: true, code: true } },
      },
      orderBy: [{ id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name,
          display_name: row.name,
          country_id: row.country
            ? [Number(row.country.id), resolveTranslatedText(row.country.name) ?? '']
            : false,
          country_code: row.country?.code ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
