import { Injectable } from '@nestjs/common';
import { AuthenticationStorage } from '@nestjs/authentication';
import { PrismaService } from '@odoo/pkg-db';

import type { MfaState, SessionRecord, SessionStore } from '@nestjs/authentication';

/** What a Json column accepts: the session metadata is plain application data. */
type JsonObject = { [key: string]: JsonValue | null };
type JsonValue = string | number | boolean | JsonValue[] | JsonObject;

/** The persisted columns of one AuthSession row; null stands for an absent field. */
interface AuthSessionRow {
  readonly id: string;
  readonly userId: bigint;
  readonly createdAt: Date;
  readonly expiresAt: Date;
  readonly lastActiveAt: Date;
  readonly mfa: string | null;
  readonly metadata: unknown;
}

/** The row back to the package record: optional fields absent, never null. */
function toRecord(row: AuthSessionRow): SessionRecord {
  return {
    id: row.id,
    userId: String(row.userId),
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    lastActiveAt: row.lastActiveAt,
    ...(row.mfa === null ? {} : { mfa: row.mfa as MfaState }),
    ...(row.metadata === null ? {} : { metadata: row.metadata as Record<string, unknown> }),
  };
}

/** The record's columns; `extra` is per-request data and is never stored. */
function toRow(record: SessionRecord) {
  return {
    id: record.id,
    userId: BigInt(record.userId),
    createdAt: record.createdAt,
    expiresAt: record.expiresAt,
    lastActiveAt: record.lastActiveAt,
    mfa: record.mfa ?? null,
    // Omitted, not null: Prisma's Json input distinguishes SQL NULL from JSON null.
    ...(record.metadata === undefined ? {} : { metadata: record.metadata as JsonObject }),
  };
}

/**
 * @nestjs/authentication's sessions in PostgreSQL (AuthSession): one row per
 * session, shared by every API instance, so a restart or a second instance
 * does not lose or reject a sign-in. Registered with AuthenticationStorage
 * from the constructor, which the module reads at startup.
 */
@Injectable()
export class PrismaSessionStore implements SessionStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const row = await this.prisma.client.authSession.findUnique({ where: { id } });
    return row === null ? undefined : toRecord(row);
  }

  async createSession(record: SessionRecord): Promise<void> {
    // Prune sessions past their absolute expiry, on the record's clock, so
    // the table stays bounded without a cron job.
    await this.prisma.client.authSession.deleteMany({
      where: { expiresAt: { lt: record.createdAt } },
    });
    await this.prisma.client.authSession.create({ data: toRow(record) });
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    // One conditional write, forward only: a request that read the session
    // before a sign-out or rotation deleted it cannot bring it back.
    await this.prisma.client.authSession.updateMany({
      where: { id, lastActiveAt: { lt: lastActiveAt } },
      data: { lastActiveAt },
    });
  }

  async deleteSession(id: string): Promise<boolean> {
    const { count } = await this.prisma.client.authSession.deleteMany({ where: { id } });
    return count > 0;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const rows = await this.prisma.client.authSession.findMany({
      where: { userId: BigInt(userId) },
    });
    return rows.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.prisma.client.authSession.deleteMany({ where: { userId: BigInt(userId) } });
  }
}
