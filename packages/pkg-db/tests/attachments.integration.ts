import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back test data');

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

test('attachments retain polymorphic resource and storage metadata', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const attachment = await tx.attachment.create({
        data: {
          name: 'Product image',
          resourceModel: 'product.template',
          resourceId: 123n,
          resourceField: 'image_1920',
          attachmentType: 'binary',
          databaseData: Buffer.from('synthetic image'),
          storedFilename: 'synthetic/file',
          fileSize: 15,
          checksum: 'a'.repeat(40),
          mimetype: 'image/png',
        },
      });
      expect(attachment.id).toBeGreaterThan(0n);
      expect(attachment.resourceId).toBe(123n);
      expect(attachment.databaseData).toEqual(Buffer.from('synthetic image'));
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('URL attachments can omit binary storage fields', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const attachment = await tx.attachment.create({
        data: {
          name: 'Reference',
          attachmentType: 'url',
          url: 'https://example.com/file',
        },
      });
      expect(attachment.databaseData).toBeNull();
      expect(attachment.storedFilename).toBeNull();
      expect(attachment.url).toBe('https://example.com/file');
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a product document delegates identity to its canonical attachment', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const attachment = await tx.attachment.create({
        data: {
          name: 'Document',
          attachmentType: 'url',
          url: 'https://example.com/doc',
        },
      });
      const document = await tx.productDocument.create({
        data: { attachmentId: attachment.id, active: true, sequence: 10 },
      });
      expect(document.id).toBeGreaterThan(0n);
      expect(
        await tx.productDocument.findUniqueOrThrow({
          where: { id: document.id },
          include: { attachment: true },
        }),
      ).toMatchObject({ attachment: { id: attachment.id, name: 'Document' } });
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('one product document cannot delegate to the same attachment twice', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const attachment = await tx.attachment.create({
        data: {
          name: 'Document',
          attachmentType: 'url',
          url: 'https://example.com/doc',
        },
      });
      const data = { attachmentId: attachment.id };
      await tx.productDocument.create({ data });
      await tx.productDocument.create({ data });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('deleting a product document keeps its delegated attachment identity', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const attachment = await tx.attachment.create({
        data: {
          name: 'Document',
          attachmentType: 'url',
          url: 'https://example.com/doc',
        },
      });
      const document = await tx.productDocument.create({
        data: { attachmentId: attachment.id },
      });
      await tx.productDocument.delete({ where: { id: document.id } });
      expect(await tx.attachment.findUnique({ where: { id: attachment.id } })).toBeTruthy();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('public and token fields are stored without implementing authorization', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const attachment = await tx.attachment.create({
        data: {
          name: 'Unsafe public-looking metadata',
          attachmentType: 'url',
          url: 'https://example.com/file',
          isPublic: true,
          accessToken: 'synthetic-token',
        },
      });
      expect(attachment.isPublic).toBe(true);
      expect(attachment.accessToken).toBe('synthetic-token');
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
