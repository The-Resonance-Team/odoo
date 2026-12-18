import { describe, expect, test } from 'bun:test';
import { UnauthorizedException } from '@nestjs/common';
import { LoginAttempts } from './login-attempts';
import { WebSessionController } from './web-session.controller';

import type { PasswordHasher, SignInService } from '@nestjs/authentication';
import type { PrismaService } from '@odoo/pkg-db';
import type { SessionInfoService } from './session.service';

import type { SessionInfo } from './session.types';

const SESSION_INFO = { uid: 7, authenticated: true } as unknown as SessionInfo;
const EXPIRES = new Date('2027-01-01T00:00:00.000Z');

interface Fakes {
  readonly user?: Record<string, unknown>;
  readonly verify?: boolean;
  readonly needsRehash?: boolean;
}

function controllerWith(fakes: Fakes = {}, attempts = new LoginAttempts()) {
  const calls = {
    signIn: [] as string[],
    signInOptions: [] as unknown[],
    signOut: 0,
    updates: [] as unknown[],
    verify: 0,
  };
  const prisma = {
    client: {
      user: { findUnique: async () => fakes.user ?? null },
      userCredential: {
        update: async (args: unknown) => {
          calls.updates.push(args);
          return {};
        },
      },
    },
  } as unknown as PrismaService;
  const hasher = {
    verify: async () => {
      calls.verify += 1;
      return fakes.verify ?? false;
    },
    needsRehash: () => fakes.needsRehash ?? false,
    hash: async () => 'new-hash',
  } as unknown as PasswordHasher;
  const signIn = {
    signIn: async (userId: string, options?: unknown) => {
      calls.signIn.push(userId);
      calls.signInOptions.push(options);
      return { session: { expiresAt: EXPIRES } };
    },
    signOut: async () => {
      calls.signOut += 1;
      return true;
    },
  } as unknown as SignInService;
  const sessions = {
    info: async () => SESSION_INFO,
  } as unknown as SessionInfoService;
  const controller = new WebSessionController(prisma, hasher, signIn, sessions, attempts);
  return { attempts, calls, controller };
}

const ADMIN = {
  id: 7n,
  login: 'admin',
  active: true,
  partnerId: 3n,
  defaultCompanyId: 5n,
  partner: { name: 'Administrator' },
  credential: { password: 'stored-hash', version: 1 },
};

describe('WebSessionController.authenticate', () => {
  test('a valid login signs the browser in and returns session_info', async () => {
    const { calls, controller } = controllerWith({ user: ADMIN, verify: true });
    expect(await controller.authenticate({ login: 'admin', password: 'admin' })).toBe(SESSION_INFO);
    expect(calls.signIn).toEqual(['7']);
    // The session is bound to the credential version it signed in with.
    expect(calls.signInOptions).toEqual([
      { method: 'password', metadata: { credentialVersion: 1 } },
    ]);
  });

  test('a wrong password is a 401 and signs nothing', async () => {
    const { calls, controller } = controllerWith({ user: ADMIN, verify: false });
    await expect(
      controller.authenticate({ login: 'admin', password: 'nope' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(calls.signIn).toEqual([]);
  });

  test('an unknown login is a 401 too', async () => {
    const { controller } = controllerWith({ user: undefined });
    await expect(controller.authenticate({ login: 'ghost', password: 'x' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  test('an archived user cannot sign in', async () => {
    const { controller } = controllerWith({ user: { ...ADMIN, active: false }, verify: true });
    await expect(
      controller.authenticate({ login: 'admin', password: 'admin' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  test('an outdated hash is rehashed on a successful login', async () => {
    const { calls, controller } = controllerWith({ user: ADMIN, verify: true, needsRehash: true });
    await controller.authenticate({ login: 'admin', password: 'admin' });
    expect(calls.updates).toEqual([{ where: { userId: 7n }, data: { password: 'new-hash' } }]);
  });

  test('a locked login is refused before the password is hashed', async () => {
    const attempts = new LoginAttempts();
    attempts.fail('admin'); // locks for a second
    const { calls, controller } = controllerWith({ user: ADMIN, verify: true }, attempts);
    await expect(
      controller.authenticate({ login: 'admin', password: 'admin' }),
    ).rejects.toMatchObject({ status: 429 });
    expect(calls.verify).toBe(0);
    expect(calls.signIn).toEqual([]);
  });

  test('a wrong password locks the account; a valid one clears it', async () => {
    let clock = 1_000;
    const attempts = new LoginAttempts();
    attempts.now = () => clock;
    const wrong = controllerWith({ user: ADMIN, verify: false }, attempts);
    await expect(
      wrong.controller.authenticate({ login: 'admin', password: 'nope' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(() => attempts.assertAllowed('admin')).toThrow();

    clock += 1_000; // the first lock is one second
    const right = controllerWith({ user: ADMIN, verify: true }, attempts);
    await right.controller.authenticate({ login: 'admin', password: 'admin' });
    expect(() => attempts.assertAllowed('admin')).not.toThrow();
  });
});

describe('WebSessionController.logout', () => {
  test('ends the session and keeps a same-origin redirect', async () => {
    const { calls, controller } = controllerWith();
    expect(await controller.logout({ redirect: '/web/login' })).toEqual({ redirect: '/web/login' });
    expect(calls.signOut).toBe(1);
  });

  test('a foreign redirect is dropped', async () => {
    const { controller } = controllerWith();
    expect(await controller.logout({ redirect: '//evil.example' })).toEqual({ redirect: '/' });
    expect(await controller.logout({ redirect: 'https://evil.example/web' })).toEqual({
      redirect: '/',
    });
    expect(await controller.logout({})).toEqual({ redirect: '/' });
  });

  test('a backslash cannot smuggle another origin past the guard', async () => {
    const { controller } = controllerWith();
    // Browsers normalize /\evil.example to https://evil.example/.
    expect(await controller.logout({ redirect: '/\\evil.example' })).toEqual({ redirect: '/' });
  });

  test('a same-origin path keeps its query and hash', async () => {
    const { controller } = controllerWith();
    expect(await controller.logout({ redirect: '/web/login?db=odoo#top' })).toEqual({
      redirect: '/web/login?db=odoo#top',
    });
  });
});
