import type { PrismaService } from '@odoo/pkg-db';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/**
 * ir.http (ir_http.py): no table, only the model methods the webclient calls
 * (lazy_session_info, dispatched in web.orm.ts). It has no fields and no
 * records, so generic reads on it are empty rather than an unknown-model 404.
 */
export const httpModel: ModelDescriptor = {
  model: 'ir.http',
  order: 'id',
  fields: {},
  async load(_prisma: PrismaService): Promise<Map<bigint, OrmRecord>> {
    return new Map();
  },
};
