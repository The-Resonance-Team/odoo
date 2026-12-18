import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, SessionCookieProvider } from '@nestjs/authentication';
import { PrismaService } from '@odoo/pkg-db';

import type { SessionRecord } from '@nestjs/authentication';
import type { SessionUser } from './session.types';

/** The Prisma user a session belongs to, or null for a deleted or archived user. */
export async function readSessionUser(
  prisma: PrismaService,
  id: bigint,
): Promise<SessionUser | null> {
  const user = await prisma.client.user.findUnique({
    where: { id },
    select: {
      id: true,
      login: true,
      active: true,
      partnerId: true,
      defaultCompanyId: true,
      partner: { select: { name: true } },
    },
  });
  if (user === null || user.active === false) return null;
  return {
    id: user.id,
    login: user.login,
    name: user.partner.name ?? user.login,
    partnerId: user.partnerId,
    defaultCompanyId: user.defaultCompanyId,
  };
}

/**
 * Cookie-session authentication over Prisma: the session's user id resolves
 * to the user the web client boots with. Registered in the authentication
 * registry, which the global guard runs on every non-public route.
 */
@Injectable()
export class SessionAuth extends SessionCookieProvider<SessionUser> {
  constructor(
    private readonly prisma: PrismaService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected async validate(session: SessionRecord): Promise<SessionUser | null> {
    let id: bigint;
    try {
      id = BigInt(session.userId);
    } catch {
      return null;
    }
    return readSessionUser(this.prisma, id);
  }
}
