import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { partnerIndustryWrites } from './web.writes.partner-industry';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * res.partner.industry (res_partner.py), served from the PartnerIndustry table.
 * name and full_name are translated strings in Odoo.
 */
export const partnerIndustryModel: ModelDescriptor = {
  model: 'res.partner.industry',
  order: 'name, id',
  writes: partnerIndustryWrites,
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name' },
    full_name: { type: 'char', string: 'Full Name' },
    active: { type: 'boolean', string: 'Active' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.partnerIndustry.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      select: { id: true, name: true, fullName: true, active: true },
      orderBy: [{ id: 'asc' }],
    });
    return new Map(
      rows.map((row) => {
        const name = resolveTranslatedText(row.name) ?? '';
        const record: OrmRecord = {
          id: Number(row.id),
          name,
          full_name: resolveTranslatedText(row.fullName) ?? '',
          active: row.active ?? true,
          display_name: name,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
