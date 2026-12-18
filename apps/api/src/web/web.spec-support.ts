import type { PrismaService } from '@odoo/pkg-db';

import { WebService } from './web.service';

/** A WebService over one fake Prisma client (only the delegates a test uses). */
export function serviceWith(client: Record<string, unknown>): WebService {
  return new WebService({ client } as unknown as PrismaService);
}
