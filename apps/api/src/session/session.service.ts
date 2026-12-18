import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@odoo/pkg-db';

import { buildSessionInfo, databaseNameFromUrl } from './session.info';

import type { SessionRecord } from '@nestjs/authentication';
import type { SessionInfo, SessionUser } from './session.types';

/** One entry point to the Odoo-shaped session_info of the current request. */
@Injectable()
export class SessionInfoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  info(user: SessionUser | null, session: SessionRecord | null): Promise<SessionInfo> {
    return buildSessionInfo(this.prisma, {
      user,
      expiresAt: session?.expiresAt ?? null,
      database: databaseNameFromUrl(this.config.get<string>('DATABASE_URL')),
    });
  }
}
