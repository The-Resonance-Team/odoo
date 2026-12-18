import { describe, expect, test } from 'bun:test';
import { BadRequestException, NotFoundException } from '@nestjs/common';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const prisma = prismaWith({
  menu: { findMany: async () => [] },
});

// Odoo 20: /web/dataset/call_kw guards of the rewrite model surface.
describe('callModel guards', () => {
  test('an unknown model is a 404 naming the allow-list', async () => {
    await expect(
      callModel(prisma, { model: 'res.partner', method: 'read', args: [[1]] }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      callModel(prisma, { model: 'res.partner', method: 'read', args: [[1]] }),
    ).rejects.toThrow('res.partner is not exposed');
  });

  test('a write method is a 400 even on an allow-listed model', async () => {
    for (const method of ['create', 'write', 'unlink', 'web_save', 'web_save_multi']) {
      await expect(
        callModel(prisma, { model: 'ir.ui.menu', method, args: [[], {}] }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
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
