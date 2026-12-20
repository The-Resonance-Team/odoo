import { describe, expect, test } from 'bun:test';
import { BadRequestException } from '@nestjs/common';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

// Odoo 20: ir.http.lazy_session_info (ir_http.py), fetched after WEB_CLIENT_READY.
describe('ir.http.lazy_session_info', () => {
  test('an anonymous session reports the demo flag, public access and languages', async () => {
    const prisma = prismaWith({
      addon: { findFirst: async () => ({ id: 1n }) },
      language: { count: async () => 2 },
    });
    expect(await callModel(prisma, { model: 'ir.http', method: 'lazy_session_info' })).toEqual({
      is_demo: true,
      is_system: false,
      is_admin: false,
      is_public: true,
      uid: null,
      multi_lang: true,
    });
  });

  test('a session user reports their id and access flags', async () => {
    const prisma = prismaWith({
      addon: { findFirst: async () => null },
      language: { count: async () => 1 },
      userRole: { findMany: async () => [{ roleId: 6n }] },
      roleInheritance: { findMany: async () => [{ roleId: 6n, impliedRoleId: 5n }] },
      externalIdentifier: {
        findMany: async () => [
          { name: 'group_system', recordId: 6n },
          { name: 'group_user', recordId: 5n },
        ],
      },
    });
    expect(await callModel(prisma, { model: 'ir.http', method: 'lazy_session_info' }, 7n)).toEqual({
      is_demo: false,
      is_system: true,
      is_admin: true,
      is_public: false,
      uid: 7,
      multi_lang: false,
    });
  });

  test('another ir.http method is not served', async () => {
    const prisma = prismaWith({});
    await expect(
      callModel(prisma, { model: 'ir.http', method: 'session_info' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
