import { describe, expect, test } from 'bun:test';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const prisma = prismaWith({
  menu: { findMany: async () => [] },
});

// Odoo 20: /web/dataset/call_kw guards of the rewrite model surface.
describe('callModel guards', () => {
  test('an unknown model is a 404 naming the allow-list', async () => {
    await expect(
      callModel(prisma, { model: 'mail.message', method: 'read', args: [[1]] }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      callModel(prisma, { model: 'mail.message', method: 'read', args: [[1]] }),
    ).rejects.toThrow('mail.message is not exposed');
  });

  test('a model method outside the dispatcher is a 400 on an allow-listed model', async () => {
    await expect(
      callModel(prisma, { model: 'ir.attachment', method: 'web_create_image_variants' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  test.each(['create', 'write', 'unlink', 'web_save', 'web_save_multi'])(
    'a write method (%s) is a 400 on a read-only allow-listed model',
    async (method) => {
      await expect(
        callModel(prisma, { model: 'ir.ui.menu', method, args: [[], {}] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  test('onchange is served for every allow-listed model as a safe echo', async () => {
    expect(
      await callModel(prisma, { model: 'ir.ui.menu', method: 'onchange', args: [{}, [], {}] }),
    ).toEqual({ value: {}, warning: false });
  });

  const servedWriteArgs: Record<string, unknown[]> = {
    create: [{}],
    write: [[], {}],
    unlink: [[]],
    web_unlink: [[]],
    name_create: ['New'],
    web_save: [[], {}, {}],
  };

  test.each(Object.entries(servedWriteArgs))(
    'a served write method (%s) on res.partner without a session is a 403',
    async (method, args) => {
      await expect(
        callModel(prismaWith({}), { model: 'res.partner', method, args }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  test('a write method outside the served set is a 400 even on a writable model', async () => {
    await expect(
      callModel(prisma, { model: 'res.partner', method: 'web_save_multi', args: [[], []] }),
    ).rejects.toThrow('not served');
  });

  test('an unknown method is a 400 naming the read methods', async () => {
    await expect(
      callModel(prisma, { model: 'ir.ui.menu', method: 'action_open', args: [1] }),
    ).rejects.toThrow('read methods');
  });

  test('an unknown field is a 400, not undefined in the record', async () => {
    await expect(
      callModel(prisma, {
        model: 'ir.ui.menu',
        method: 'search_read',
        kwargs: { fields: ['not_a_field'] },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  test('an unsupported domain operator is a 400', async () => {
    await expect(
      callModel(prisma, {
        model: 'ir.ui.menu',
        method: 'search_read',
        kwargs: { domain: [['id', 'child_of', 1]] },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  test('a non-list domain is a 400', async () => {
    await expect(
      callModel(prisma, {
        model: 'ir.ui.menu',
        method: 'search_read',
        kwargs: { domain: 'name=x' },
      }),
    ).rejects.toThrow('domain must be a list');
  });

  test('a malformed views argument is a 400', async () => {
    await expect(
      callModel(prisma, { model: 'ir.ui.menu', method: 'get_views', kwargs: { views: 'form' } }),
    ).rejects.toThrow('views must be a list');
  });
});
