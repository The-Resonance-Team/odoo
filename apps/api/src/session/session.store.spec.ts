import { describe, expect, test } from 'bun:test';
import { AuthenticationStorage } from '@nestjs/authentication';

import { PrismaSessionStore } from './session.store';

import type { SessionRecord } from '@nestjs/authentication';
import type { PrismaService } from '@odoo/pkg-db';

const AT = new Date('2026-12-18T10:00:00.000Z');
const LATER = new Date('2026-12-18T10:05:00.000Z');

/** Only the authSession delegate; each method records its arguments. */
function storeWith(authSession: Record<string, (args: unknown) => unknown> = {}) {
  const calls: { method: string; args: unknown }[] = [];
  const defaults: Record<string, unknown> = {
    findUnique: null,
    findMany: [],
    create: {},
    updateMany: { count: 0 },
    deleteMany: { count: 0 },
  };
  const delegate = Object.fromEntries(
    Object.entries({ ...defaults, ...authSession }).map(([method, result]) => [
      method,
      async (args: unknown) => {
        calls.push({ method, args });
        return typeof result === 'function' ? await result(args) : result;
      },
    ]),
  );
  const prisma = { client: { authSession: delegate } } as unknown as PrismaService;
  return { calls, prisma, store: new PrismaSessionStore(prisma, new AuthenticationStorage()) };
}

const record: SessionRecord = {
  id: 'a'.repeat(64),
  userId: '7',
  createdAt: AT,
  expiresAt: LATER,
  lastActiveAt: AT,
  mfa: 'pending',
  metadata: { userAgent: 'bun', tags: ['a', 1] },
  extra: { user: { id: 7n } },
};

describe('PrismaSessionStore', () => {
  test('registers itself as the session source', () => {
    const storage = new AuthenticationStorage();
    const prisma = { client: {} } as unknown as PrismaService;
    const store = new PrismaSessionStore(prisma, storage);
    expect(storage.sessions).toBe(store);
  });

  test('getSession returns every stored field, optional ones absent not null', async () => {
    const row = {
      id: record.id,
      userId: 7n,
      createdAt: AT,
      expiresAt: LATER,
      lastActiveAt: AT,
      mfa: null,
      metadata: null,
    };
    const { store } = storeWith({ findUnique: async () => row });
    expect(await store.getSession(record.id)).toEqual({
      id: record.id,
      userId: '7',
      createdAt: AT,
      expiresAt: LATER,
      lastActiveAt: AT,
    });
  });

  test('getSession of an unknown id is undefined', async () => {
    const { store } = storeWith();
    expect(await store.getSession('missing')).toBeUndefined();
  });

  test('createSession prunes expired rows on the record clock, then stores no extra', async () => {
    const { calls, store } = storeWith();
    await store.createSession(record);
    expect(calls[0]).toEqual({
      method: 'deleteMany',
      args: { where: { expiresAt: { lt: AT } } },
    });
    expect(calls[1]).toEqual({
      method: 'create',
      args: {
        data: {
          id: record.id,
          userId: 7n,
          createdAt: AT,
          expiresAt: LATER,
          lastActiveAt: AT,
          mfa: 'pending',
          metadata: { userAgent: 'bun', tags: ['a', 1] },
        },
      },
    });
  });

  test('touchSession is one forward-only conditional write', async () => {
    const { calls, store } = storeWith();
    await store.touchSession(record.id, LATER);
    expect(calls).toEqual([
      {
        method: 'updateMany',
        args: {
          where: { id: record.id, lastActiveAt: { lt: LATER } },
          data: { lastActiveAt: LATER },
        },
      },
    ]);
  });

  test('deleteSession resolves whether this call deleted the row', async () => {
    const { store } = storeWith({ deleteMany: async () => ({ count: 1 }) });
    expect(await store.deleteSession(record.id)).toBe(true);
    const { store: gone } = storeWith();
    expect(await gone.deleteSession(record.id)).toBe(false);
  });

  test('listUserSessions maps the user rows', async () => {
    const row = {
      id: record.id,
      userId: 7n,
      createdAt: AT,
      expiresAt: LATER,
      lastActiveAt: AT,
      mfa: 'verified' as const,
      metadata: { device: 'phone' },
    };
    const { calls, store } = storeWith({ findMany: async () => [row] });
    expect(await store.listUserSessions('7')).toEqual([{ ...row, userId: '7' }]);
    expect(calls[0]).toEqual({ method: 'findMany', args: { where: { userId: 7n } } });
  });

  test('deleteUserSessions deletes every row of the user', async () => {
    const { calls, store } = storeWith();
    await store.deleteUserSessions('7');
    expect(calls[0]).toEqual({ method: 'deleteMany', args: { where: { userId: 7n } } });
  });
});
