import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const attachmentRow = (overrides: Record<string, unknown> = {}) => ({
  id: 3n,
  name: 'cover.png',
  description: null,
  resourceModel: 'res.partner',
  resourceField: null,
  resourceId: 5n,
  resourceName: 'Alice',
  companyId: null,
  attachmentType: 'binary',
  url: null,
  isPublic: false,
  accessToken: null,
  databaseData: new Uint8Array([104, 105]),
  fileSize: 2,
  checksum: 'abc',
  mimetype: 'image/png',
  indexedContent: null,
  createdAt: new Date('2026-01-02T03:04:05Z'),
  updatedAt: null,
  ...overrides,
});

// Odoo 20: ir.attachment reads used by the kanban cover dialog and image library.
describe('ir.attachment adapter', () => {
  test('search_read filters resource model, id and mimetype and projects ids', async () => {
    const prisma = prismaWith({
      attachment: {
        findMany: async () => [
          attachmentRow({ id: 3n, mimetype: 'image/png' }),
          attachmentRow({ id: 4n, mimetype: 'text/plain' }),
          attachmentRow({ id: 5n, resourceModel: 'res.company' }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'ir.attachment',
      method: 'search_read',
      args: [],
      kwargs: {
        domain: [
          ['res_model', '=', 'res.partner'],
          ['res_id', '=', 5],
          ['mimetype', 'ilike', 'image'],
        ],
        fields: ['id'],
      },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 3 }]);
  });

  test('read returns raw as base64 content and Odoo field names', async () => {
    const prisma = prismaWith({
      attachment: { findMany: async () => [attachmentRow({ id: 3n })] },
    });
    expect(
      await callModel(prisma, {
        model: 'ir.attachment',
        method: 'read',
        args: [[3], ['raw', 'mimetype', 'res_model', 'res_id', 'file_size', 'type']],
      }),
    ).toEqual([
      {
        id: 3,
        raw: { content: 'aGk=', mimetype: 'image/png', filename: 'cover.png' },
        mimetype: 'image/png',
        res_model: 'res.partner',
        res_id: 5,
        file_size: 2,
        type: 'binary',
      },
    ]);
  });

  test('an attachment without database bytes has raw false', async () => {
    const prisma = prismaWith({
      attachment: {
        findMany: async () => [
          attachmentRow({
            id: 8n,
            attachmentType: 'url',
            url: 'https://example.com/x.png',
            databaseData: null,
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'ir.attachment',
      method: 'read',
      args: [[8], ['raw', 'url', 'type']],
    })) as Record<string, unknown>[];
    expect(records[0]?.raw).toBe(false);
    expect(records[0]?.url).toBe('https://example.com/x.png');
    expect(records[0]?.type).toBe('url');
  });
});
