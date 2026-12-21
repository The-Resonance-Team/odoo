import { describe, expect, test } from 'bun:test';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

import { resolveImage, type ImageRequest } from './web.image';
import { prismaWith } from './web.spec-support';

import type { ObjectStorage } from '@odoo/pkg-storage';

const attachmentRow = (overrides: Record<string, unknown> = {}) => ({
  id: 3n,
  name: 'cover.png',
  mimetype: 'image/png',
  checksum: 'abc123',
  isPublic: false,
  accessToken: null,
  databaseData: new Uint8Array([104, 105]),
  storedFilename: null,
  updatedAt: new Date('2026-01-02T03:04:05Z'),
  ...overrides,
});

const request: ImageRequest = {
  model: 'res.partner',
  id: '5',
  field: 'avatar_128',
  hasSession: true,
};

/** A Prisma whose attachment delegate answers the given rows and records the query. */
function fakePrisma(rows: Record<string, unknown>[]) {
  const queries: Record<string, unknown>[] = [];
  return {
    queries,
    prisma: prismaWith({
      attachment: {
        findFirst: async (query: Record<string, unknown>) => {
          queries.push(query);
          return rows[0] ?? null;
        },
        findUnique: async (query: Record<string, unknown>) => {
          queries.push(query);
          return rows.find((row) => row.id === (query.where as { id: bigint }).id) ?? null;
        },
      },
    }),
  };
}

/** A storage over one key map; a read of another key is null. */
function fakeStorage(objects: Record<string, Uint8Array>): ObjectStorage {
  return { read: async (key) => objects[key] ?? null };
}

describe('/web/image resolver', () => {
  test('serves database bytes with Odoo headers', async () => {
    const { prisma } = fakePrisma([attachmentRow()]);
    const image = await resolveImage({ prisma, storage: null }, request);
    expect(image.bytes).toEqual(new Uint8Array([104, 105]));
    expect(image.headers['Content-Type']).toBe('image/png');
    expect(image.headers['Content-Disposition']).toContain('inline;');
    expect(image.headers['Content-Disposition']).toContain("filename*=UTF-8''cover.png");
    expect(image.headers.ETag).toBe('"abc123"');
    expect(image.headers['Cache-Control']).toBe('no-cache, private');
    expect(image.headers['Last-Modified']).toBe('Fri, 02 Jan 2026 03:04:05 GMT');
  });

  test('looks the attachment up by resource model, id and field', async () => {
    const { prisma, queries } = fakePrisma([attachmentRow()]);
    await resolveImage({ prisma, storage: null }, request);
    expect(queries[0]).toMatchObject({
      where: { resourceModel: 'res.partner', resourceId: 5n, resourceField: 'avatar_128' },
      orderBy: { id: 'desc' },
    });
  });

  test('reads file-store bytes through the storage driver', async () => {
    const { prisma } = fakePrisma([
      attachmentRow({ databaseData: null, storedFilename: 'ab/cdef' }),
    ]);
    const storage = fakeStorage({ 'ab/cdef': new Uint8Array([9, 8]) });
    const image = await resolveImage({ prisma, storage }, request);
    expect(image.bytes).toEqual(new Uint8Array([9, 8]));
  });

  test('a file-store attachment without a configured driver is a 404', async () => {
    const { prisma } = fakePrisma([
      attachmentRow({ databaseData: null, storedFilename: 'ab/cdef' }),
    ]);
    await expect(resolveImage({ prisma, storage: null }, request)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  test('a missing attachment is a 404', async () => {
    const { prisma } = fakePrisma([]);
    await expect(resolveImage({ prisma, storage: null }, request)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  test('a non-numeric id is a 404', async () => {
    const { prisma } = fakePrisma([attachmentRow()]);
    await expect(
      resolveImage({ prisma, storage: null }, { ...request, id: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  test('a private attachment without a session is a 403', async () => {
    const { prisma } = fakePrisma([attachmentRow()]);
    await expect(
      resolveImage({ prisma, storage: null }, { ...request, hasSession: false }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  test('a public attachment is readable without a session', async () => {
    const { prisma } = fakePrisma([attachmentRow({ isPublic: true })]);
    const image = await resolveImage({ prisma, storage: null }, { ...request, hasSession: false });
    expect(image.headers['Cache-Control']).toBe('no-cache');
  });

  test('a matching access token replaces a session, a wrong one does not', async () => {
    const { prisma } = fakePrisma([attachmentRow({ accessToken: 'secret' })]);
    await expect(
      resolveImage(
        { prisma, storage: null },
        { ...request, hasSession: false, accessToken: 'secret' },
      ),
    ).resolves.toBeDefined();
    await expect(
      resolveImage(
        { prisma, storage: null },
        { ...request, hasSession: false, accessToken: 'wrong' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  test('ir.attachment/<id>/raw reads the attachment itself', async () => {
    const { prisma, queries } = fakePrisma([attachmentRow({ id: 7n })]);
    const image = await resolveImage(
      { prisma, storage: null },
      { model: 'ir.attachment', id: '7', field: 'raw', hasSession: true },
    );
    expect(image.bytes).toEqual(new Uint8Array([104, 105]));
    expect(queries[0]).toMatchObject({ where: { id: 7n } });
  });

  test('another ir.attachment field is not a streamable binary', async () => {
    const { prisma } = fakePrisma([attachmentRow({ id: 7n })]);
    await expect(
      resolveImage(
        { prisma, storage: null },
        { model: 'ir.attachment', id: '7', field: 'name', hasSession: true },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  test('sniffs the mimetype when the attachment has none', async () => {
    const { prisma } = fakePrisma([
      attachmentRow({ mimetype: null, databaseData: new Uint8Array([0xff, 0xd8, 0xff, 0]) }),
    ]);
    const image = await resolveImage({ prisma, storage: null }, request);
    expect(image.headers['Content-Type']).toBe('image/jpeg');
  });

  test('the filename parameter wins and its newlines are cleaned', async () => {
    const { prisma } = fakePrisma([attachmentRow()]);
    const image = await resolveImage(
      { prisma, storage: null },
      { ...request, filename: 'my\nphoto.png' },
    );
    expect(image.headers['Content-Disposition']).toContain('my_photo.png');
  });

  test('unique content is immutable and cached for a year', async () => {
    const { prisma } = fakePrisma([attachmentRow()]);
    const image = await resolveImage({ prisma, storage: null }, { ...request, unique: true });
    expect(image.headers['Cache-Control']).toBe('max-age=31536000, private, immutable');
  });
});
