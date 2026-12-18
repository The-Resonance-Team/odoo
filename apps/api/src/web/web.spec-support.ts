import type { PrismaService } from '@odoo/pkg-db';

import { WebService } from './web.service';

/** A PrismaService over one fake client (only the delegates a test uses). */
export function prismaWith(client: Record<string, unknown>): PrismaService {
  return { client } as unknown as PrismaService;
}

/** A WebService over one fake Prisma client. */
export function serviceWith(client: Record<string, unknown>): WebService {
  return new WebService(prismaWith(client));
}
