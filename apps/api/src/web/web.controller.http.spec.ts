import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { AuthenticationModule, SessionService } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule } from '@nestjs/config';
import { NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { PrismaModule, PrismaService } from '@odoo/pkg-db';

import { SessionModule } from '../session/session.module';
import { WebModule } from './web.module';

import type { SessionRecord } from '@nestjs/authentication';

/**
 * A minimal fake Prisma client behind the real authentication providers,
 * session store, WebSessionController, WebController, WebService and generic
 * callModel write policy. Only database rows are faked: HTTP routing, CSRF
 * protection, the authentication/authorization guards and the write decision
 * are the production ones.
 */
function fakePrisma(): PrismaService {
  const sessions = new Map<string, SessionRecord>();
  const client = {
    authSession: {
      findUnique: async ({ where }: { where: { id: string } }) => sessions.get(where.id) ?? null,
      create: async ({ data }: { data: SessionRecord }) => {
        sessions.set(data.id, data);
        return data;
      },
      deleteMany: async ({ where }: { where: { id?: string; userId?: bigint } }) => {
        let count = 0;
        for (const [id, row] of sessions) {
          const idMatches = where.id === undefined || id === where.id;
          const userMatches = where.userId === undefined || BigInt(row.userId) === where.userId;
          if (idMatches && userMatches) {
            sessions.delete(id);
            count += 1;
          }
        }
        return { count };
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; lastActiveAt: { lt: Date } };
        data: { lastActiveAt: Date };
      }) => {
        const row = sessions.get(where.id);
        if (!row || row.lastActiveAt.getTime() >= where.lastActiveAt.lt.getTime())
          return { count: 0 };
        sessions.set(row.id, { ...row, ...data });
        return { count: 1 };
      },
      findMany: async ({ where }: { where: { userId: bigint } }) =>
        [...sessions.values()].filter((row) => BigInt(row.userId) === where.userId),
    },
    // One dummy principal, id 1, in base.group_user (role 10).
    user: {
      findUnique: async ({ where }: { where: { id: bigint | string } }) =>
        BigInt(where.id) === 1n
          ? {
              id: 1n,
              login: 'admin',
              active: true,
              partnerId: 3n,
              defaultCompanyId: 5n,
              partner: { name: 'Administrator' },
              credential: { version: 1 },
            }
          : null,
    },
    userRole: {
      findMany: async ({ where }: { where: { userId: bigint } }) =>
        BigInt(where.userId) === 1n ? [{ roleId: 10n }] : [],
    },
    roleInheritance: { findMany: async () => [] },
    externalIdentifier: {
      findMany: async () => [
        { name: 'group_user', recordId: 10n },
        { name: 'group_erp_manager', recordId: 11n },
        { name: 'group_system', recordId: 12n },
        { name: 'group_public', recordId: 13n },
      ],
      findUnique: async ({
        where,
      }: {
        where: { module_name: { readonly module: string; readonly name: string } };
      }) =>
        where.module_name.module === 'base' && where.module_name.name === 'group_user'
          ? { modelName: 'res.groups', recordId: 10n }
          : null,
    },
    addon: { findFirst: async () => null },
    language: { count: async () => 1 },
  };
  return { client } as unknown as PrismaService;
}

let app: NestNodeApplication;
let origin: string;
let cookieHeader: string;

async function post(
  path: string,
  body: unknown,
  options: { readonly cookie?: string; readonly headers?: Record<string, string> } = {},
) {
  const response = await fetch(origin + path, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(options.cookie === undefined ? {} : { cookie: options.cookie }),
      ...options.headers,
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {
    // keep plain text
  }
  return { status: response.status, data, setCookie: response.headers.get('set-cookie') };
}

const WRITE = {
  model: 'res.partner',
  method: 'write',
  args: [[], {}],
  kwargs: {},
};

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => ({ DATABASE_URL: 'postgresql://local:local@127.0.0.1:5432/dummy' })],
      }),
      AuthenticationModule.forRoot({
        session: {
          cookieName: '__Host-sid',
          absoluteTtl: '14d',
          idleTtl: '3d',
          touchInterval: '1m',
          cookie: { secure: true, sameSite: 'lax', path: '/' },
          trustedOrigins: ['http://localhost:3000'],
        },
      }),
      AuthorizationModule.forRoot(),
      PrismaModule,
      SessionModule,
      WebModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(fakePrisma())
    .compile();
  app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
  app.enableCsrfProtection({ trustedOrigins: ['http://localhost:3000'] });
  await app.listen(0, '127.0.0.1');
  const address = app.getHttpServer().address();
  origin = 'http://127.0.0.1:' + (typeof address === 'object' && address ? address.port : 0);
  // Mint a real session through the real SessionService and store; never log its value.
  const issued = await app.get(SessionService).create('1', {
    metadata: { credentialVersion: 1 },
  });
  cookieHeader = issued.cookie.split(';')[0] ?? '';
});

afterAll(async () => {
  await app?.close();
});

describe('web RPC dispatch session propagation (HTTP)', () => {
  test.each([
    ['body call_kw', '/web/dataset/call_kw', WRITE],
    ['url call_kw', '/web/dataset/call_kw/res.partner/write', { args: [[], {}], kwargs: {} }],
    ['body call_button', '/web/dataset/call_button', WRITE],
    [
      'url call_button',
      '/web/dataset/call_button/res.partner/write',
      { args: [[], {}], kwargs: {} },
    ],
  ])('a valid session reaches generic callModel write on %s', async (_name, path, body) => {
    const result = await post(path, body, { cookie: cookieHeader });
    // Real callModel -> dispatchWrite -> authorizeWriteAccess ran (not a stub success).
    expect(result.status).toBe(201);
    expect(result.data).toBe(true);
  });

  test('a valid session propagates its uid and groups, ignoring client-supplied identity', async () => {
    const info = await post(
      '/web/dataset/call_kw',
      {
        model: 'ir.http',
        method: 'lazy_session_info',
        args: [],
        kwargs: { context: { uid: 999, user_id: 999 } },
      },
      { cookie: cookieHeader },
    );
    expect(info.status).toBe(201);
    expect(info.data).toMatchObject({ uid: 1, is_public: false });

    const groups = await post(
      '/web/dataset/call_kw',
      {
        model: 'res.users',
        method: 'has_group',
        args: [999, 'base.group_user'],
        kwargs: { context: { uid: 999, user_id: 999 } },
      },
      { cookie: cookieHeader },
    );
    expect(groups.status).toBe(201);
    expect(groups.data).toBe(true);
  });

  test('anonymous read is still allowed and anonymous write is denied', async () => {
    const read = await post('/web/dataset/call_kw', {
      model: 'res.partner',
      method: 'read',
      args: [[], ['id']],
      kwargs: {},
    });
    expect(read.status).toBe(201);
    expect(read.data).toEqual([]);

    const maliciousWrite = await post('/web/dataset/call_kw', {
      ...WRITE,
      kwargs: { context: { uid: 1, user_id: 1 } },
    });
    expect(maliciousWrite.status).toBe(403);
    expect(maliciousWrite.data).toMatchObject({
      message: 'write access requires an authenticated session',
    });
  });

  test('an invalid session does not authenticate a write', async () => {
    const result = await post('/web/dataset/call_kw', WRITE, {
      cookie: '__Host-sid=' + 'A'.repeat(43),
    });
    expect(result.status).toBe(403);
    expect(result.data).toMatchObject({
      message: 'write access requires an authenticated session',
    });
  });

  test('logout revokes the presented session and keeps cookie security attributes', async () => {
    const logout = await post('/web/session/logout', {}, { cookie: cookieHeader });
    expect(logout.status).toBe(200);
    expect(logout.data).toEqual({ redirect: '/' });
    expect(logout.setCookie).toContain('__Host-sid=;');
    expect(logout.setCookie).toContain('Max-Age=0');
    expect(logout.setCookie).toContain('HttpOnly');
    expect(logout.setCookie).toContain('Secure');
    expect(logout.setCookie).toContain('SameSite=Lax');
    expect(logout.setCookie).toContain('Path=/');

    const replay = await post('/web/dataset/call_kw', WRITE, { cookie: cookieHeader });
    expect(replay.status).toBe(403);
    expect(replay.data).toMatchObject({
      message: 'write access requires an authenticated session',
    });
  });

  test('cross-origin CSRF protection still refuses a cookie write', async () => {
    const issued = await app.get(SessionService).create('1', {
      metadata: { credentialVersion: 1 },
    });
    const liveCookie = issued.cookie.split(';')[0] ?? '';
    const result = await post('/web/dataset/call_kw', WRITE, {
      cookie: liveCookie,
      headers: { origin: 'https://evil.example' },
    });
    expect(result.status).toBe(403);
    expect(result.data).not.toMatchObject({
      message: 'write access requires an authenticated session',
    });
  });
});
