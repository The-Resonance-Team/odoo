import { describe, expect, test } from 'bun:test';
import { SessionAuth } from './session.auth';

import type { AuthenticationRegistry, SessionRecord } from '@nestjs/authentication';
import type { PrismaService } from '@odoo/pkg-db';

const AT = new Date('2026-12-18T10:00:00.000Z');

function authWith(credential: { version: number } | null, active = true) {
  const prisma = {
    client: {
      user: {
        findUnique: async () => ({
          id: 7n,
          login: 'ada',
          active,
          partnerId: 3n,
          defaultCompanyId: 5n,
          partner: { name: 'Ada' },
          credential,
        }),
      },
    },
  } as unknown as PrismaService;
  const registry = { registerProvider: () => {} } as unknown as AuthenticationRegistry;
  return new SessionAuth(prisma, registry);
}

function session(userId = '7', metadata?: Record<string, unknown>): SessionRecord {
  return {
    id: 'a'.repeat(64),
    userId,
    createdAt: AT,
    expiresAt: AT,
    lastActiveAt: AT,
    ...(metadata === undefined ? {} : { metadata }),
  };
}

/** validate() is protected on the provider; this is its runtime call. */
function validate(auth: SessionAuth, record: SessionRecord) {
  return (auth as unknown as { validate(s: SessionRecord): Promise<unknown> }).validate(record);
}

describe('SessionAuth.validate', () => {
  test('a session bound to the current credential version is valid', async () => {
    const user = await validate(authWith({ version: 3 }), session('7', { credentialVersion: 3 }));
    expect(user).toMatchObject({ id: 7n, login: 'ada', credentialVersion: 3 });
  });

  test('a session of an older credential version is refused', async () => {
    // A password change bumped UserCredential.version to 4.
    expect(
      await validate(authWith({ version: 4 }), session('7', { credentialVersion: 3 })),
    ).toBeNull();
  });

  test('a session without a bound version is refused', async () => {
    expect(await validate(authWith({ version: 1 }), session())).toBeNull();
  });

  test('a user without a credential matches version 0', async () => {
    expect(await validate(authWith(null), session('7', { credentialVersion: 0 }))).not.toBeNull();
  });

  test('an archived user has no valid session', async () => {
    expect(
      await validate(authWith({ version: 1 }, false), session('7', { credentialVersion: 1 })),
    ).toBeNull();
  });

  test('a non-numeric user id has no valid session', async () => {
    expect(
      await validate(authWith({ version: 1 }), session('not-a-number', { credentialVersion: 1 })),
    ).toBeNull();
  });
});
