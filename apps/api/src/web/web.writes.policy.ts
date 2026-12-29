import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { accessFlagsOf } from '../session/session.access';

/** Who may write a model: any internal user, an admin, or a system user. */
export type WritePolicy = 'internal' | 'admin' | 'system';

/**
 * Odoo's write access: a session is required, the public user is refused, and
 * the model policy may additionally require the admin or system group.
 */
export async function authorizeWriteAccess(
  prisma: PrismaService,
  policy: WritePolicy | undefined,
  sessionUserId?: bigint,
): Promise<void> {
  if (sessionUserId === undefined) {
    throw new ForbiddenException('write access requires an authenticated session');
  }
  const access = await accessFlagsOf(prisma, sessionUserId);
  if (access.is_public) {
    throw new ForbiddenException('the public user cannot write records');
  }
  const effective = policy ?? 'internal';
  if (effective === 'admin' && !access.is_admin) {
    throw new ForbiddenException('this write requires the admin group');
  }
  if (effective === 'system' && !access.is_system) {
    throw new ForbiddenException('this write requires the system group');
  }
}
