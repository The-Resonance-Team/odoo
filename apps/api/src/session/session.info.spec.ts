import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';

import { buildSessionInfo, databaseNameFromUrl } from './session.info';

import type { SessionUser } from './session.types';

/** Only the Prisma delegates a test uses, like web.spec-support. */
function prismaWith(client: Record<string, unknown>): PrismaService {
  return { client } as unknown as PrismaService;
}

const aggregate = { aggregate: async () => ({ _max: { updatedAt: null }, _count: 0 }) };

const baseClient = {
  menu: aggregate,
  action: aggregate,
  view: aggregate,
  role: aggregate,
  currency: {
    findMany: async () => [
      {
        id: 1n,
        code: 'USD',
        fullName: 'US Dollar',
        symbol: '$',
        position: 'before',
        decimalPlaces: 2,
      },
      { id: 2n, code: 'EUR', fullName: null, symbol: '€', position: 'after', decimalPlaces: 2 },
    ],
  },
  configurationParameter: { findMany: async () => [] },
  language: { findFirst: async () => ({ code: 'en_US' }) },
};

const user: SessionUser = {
  id: 7n,
  login: 'ada',
  name: 'Ada',
  partnerId: 3n,
  defaultCompanyId: 5n,
  credentialVersion: 1,
};

/** The rows of an internal admin: base groups 10 (user) <- 11 (admin) <- 12 (system). */
function authenticatedClient(settings: { id: bigint } | null = { id: 4n }) {
  return {
    ...baseClient,
    user: {
      findUnique: async () => ({
        id: 7n,
        login: 'ada',
        active: true,
        actionId: 9n,
        partner: {
          id: 3n,
          name: 'Ada',
          type: 'contact',
          isCompany: false,
          parentId: null,
          email: 'ada@example.com',
          language: 'en_US',
          timezone: 'Asia/Ho_Chi_Minh',
          updatedAt: new Date('2026-12-18T10:00:00Z'),
          parent: null,
          commercialPartner: null,
        },
        userSettings: settings,
      }),
    },
    userSettings: { upsert: async () => ({ id: 8n }) },
    userRole: { findMany: async () => [{ roleId: 12n }] },
    roleInheritance: {
      findMany: async () => [
        { roleId: 12n, impliedRoleId: 11n },
        { roleId: 11n, impliedRoleId: 10n },
      ],
    },
    externalIdentifier: {
      findMany: async () => [
        { name: 'group_user', recordId: 10n },
        { name: 'group_erp_manager', recordId: 11n },
        { name: 'group_system', recordId: 12n },
      ],
    },
    userCompany: { findMany: async () => [{ companyId: 5n }] },
    company: {
      findMany: async () => [
        { id: 5n, name: 'My Company', sequence: 1, parentId: null, currencyId: 1n, children: [] },
      ],
    },
  };
}

describe('databaseNameFromUrl', () => {
  test('reads the database from the connection url', () => {
    expect(databaseNameFromUrl('postgresql://odoo:odoo@localhost:5432/shop?schema=public')).toBe(
      'shop',
    );
  });
  test('falls back to odoo for a missing or invalid url', () => {
    expect(databaseNameFromUrl(undefined)).toBe('odoo');
    expect(databaseNameFromUrl('not a url')).toBe('odoo');
  });
});

describe('buildSessionInfo', () => {
  test('an anonymous session is Odoo public user with no user fields', async () => {
    const info = await buildSessionInfo(prismaWith(baseClient), {
      user: null,
      expiresAt: null,
      database: 'odoo',
    });
    expect(info).toMatchObject({
      authenticated: false,
      expires_at: null,
      uid: null,
      is_public: true,
      is_admin: false,
      is_internal_user: false,
      is_regular_user: false,
      name: '',
      username: '',
      partner_id: null,
      home_action_id: null,
      db: 'odoo',
      server_version: '20.0',
      server_version_info: [20, 0, 0, 'final', 0, ''],
      active_ids_limit: 20000,
      max_file_upload_size: 128 * 1024 * 1024,
      quick_login: true,
      bundle_params: { lang: 'en_US' },
      user_context: { lang: 'en_US' },
      user_settings: {},
    });
    expect(info.currencies['1']).toEqual({
      name: 'US Dollar',
      symbol: '$',
      position: 'before',
      digits: [69, 2],
    });
    // No full name in the database: Odoo's name falls back to the code.
    expect(info.currencies['2']?.name).toBe('EUR');
    expect(info.view_info.list?.icon).toBe('reorder');
    expect(info.user_companies).toBeUndefined();
    expect(info.registry_hash).toHaveLength(16);
  });

  test('an internal admin session reads the user, groups and companies', async () => {
    const expiresAt = new Date('2027-01-01T00:00:00.000Z');
    const info = await buildSessionInfo(prismaWith(authenticatedClient()), {
      user,
      expiresAt,
      database: 'shop',
    });
    expect(info.authenticated).toBe(true);
    expect(info.expires_at).toBe(expiresAt.toISOString());
    expect(info.uid).toBe(7);
    expect(info.username).toBe('ada');
    expect(info.partner_id).toBe(3);
    expect(info.partner_write_date).toBe('2026-12-18 10:00:00');
    expect(info.is_admin).toBe(true);
    expect(info.is_system).toBe(true);
    expect(info.is_internal_user).toBe(true);
    expect(info.is_regular_user).toBe(true);
    expect(info.is_public).toBe(false);
    expect(info.user_context).toEqual({ lang: 'en_US', tz: 'Asia/Ho_Chi_Minh', uid: 7 });
    expect(info.user_settings).toEqual({ id: 4, user_id: { id: 7 } });
    expect(info.home_action_id).toBe(9);
    expect(info.user_companies?.current_company).toBe(5);
    expect(info.user_companies?.allowed_companies['5']?.name).toBe('My Company');
    expect(info.show_effect).toBe(true);
    expect(info.db).toBe('shop');
  });

  test('a user without settings gets one created on read', async () => {
    const info = await buildSessionInfo(prismaWith(authenticatedClient(null)), {
      user,
      database: 'odoo',
    });
    expect(info.user_settings).toEqual({ id: 8, user_id: { id: 7 } });
  });

  test('config parameters override the Odoo defaults when present', async () => {
    const info = await buildSessionInfo(
      prismaWith({
        ...baseClient,
        configurationParameter: {
          findMany: async () => [
            { key: 'web.active_ids_limit', value: '500' },
            { key: 'web.max_file_upload_size', value: '1024' },
            { key: 'web.quick_login', value: 'false' },
          ],
        },
      }),
      { user: null, database: 'odoo' },
    );
    expect(info.active_ids_limit).toBe(500);
    expect(info.max_file_upload_size).toBe(1024);
    expect(info.quick_login).toBe(false);
  });
});
