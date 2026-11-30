import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';
import { user } from './ui-test-helpers';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back mail foundation');
const bigResId = 9_007_199_254_740_993n;

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

test('mail foundation stores canonical message, subtype, follower and attachment links', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const parentSubtype = await tx.mailMessageSubtype.create({
        data: { name: { en_US: 'Discussion' }, sequence: 1, isDefault: true },
      });
      const subtype = await tx.mailMessageSubtype.create({
        data: {
          name: { en_US: 'Stage change' },
          description: { en_US: 'Stage changed' },
          parentId: parentSubtype.id,
          resModel: 'product.template',
          relationField: 'product_id',
        },
      });
      const message = await tx.mailMessage.create({
        data: {
          subject: 'Order update',
          body: '<p>inert html</p>',
          messageType: 'comment',
          subtypeId: subtype.id,
          model: 'product.template',
          resId: bigResId,
          authorId: owner.partnerId,
          recordCompanyId: owner.defaultCompanyId,
          messageId: '<worker@example.test>',
        },
      });
      const zeroMessage = await tx.mailMessage.create({
        data: { messageType: 'notification', model: 'mail.message', resId: 0n },
      });
      const nullMessage = await tx.mailMessage.create({
        data: { messageType: 'comment', model: 'product.template' },
      });
      const child = await tx.mailMessage.create({
        data: { messageType: 'comment', parentId: message.id },
      });
      const attachment = await tx.attachment.create({
        data: { name: 'spec.txt', attachmentType: 'binary' },
      });
      await tx.messageAttachment.create({
        data: { messageId: message.id, attachmentId: attachment.id },
      });
      await tx.mailMessageRecipient.create({
        data: { messageId: message.id, partnerId: owner.partnerId },
      });
      await tx.mailMessageRecipientCc.create({
        data: { messageId: message.id, partnerId: owner.partnerId },
      });
      const follower = await tx.mailFollower.create({
        data: {
          resModel: 'product.template',
          resId: bigResId,
          partnerId: owner.partnerId,
        },
      });
      await tx.mailFollowerSubtype.create({
        data: { followerId: follower.id, subtypeId: subtype.id },
      });
      const mail = await tx.mailMail.create({
        data: {
          mailMessageId: message.id,
          bodyHtml: '<p>delegated</p>',
          state: 'outgoing',
          emailTo: 'worker@example.test',
        },
      });
      await tx.mailMailRecipient.create({
        data: { mailId: mail.id, partnerId: owner.partnerId },
      });

      expect(message.resId).toBe(bigResId);
      expect(zeroMessage.resId).toBe(0n);
      expect(nullMessage.resId).toBeNull();
      expect(message.authorId).toBe(owner.partnerId);
      expect(child.parentId).toBe(message.id);
      expect(mail.mailMessageId).toBe(message.id);
      expect(
        (
          await tx.mailMessage.findUnique({
            where: { id: message.id },
            include: {
              mails: true,
              attachments: true,
              recipients: true,
              recipientsCc: true,
            },
          })
        )?.mails[0]?.id,
      ).toBe(mail.id);
      expect(
        (
          await tx.mailFollower.findUnique({
            where: { id: follower.id },
            include: { subtypes: true },
          })
        )?.subtypes[0]?.subtypeId,
      ).toBe(subtype.id);

      await tx.mailMessage.delete({ where: { id: message.id } });
      expect(await tx.mailMail.count({ where: { id: mail.id } })).toBe(0);
      expect(await tx.messageAttachment.count({ where: { messageId: message.id } })).toBe(0);
      expect(
        await tx.mailMessageRecipient.count({
          where: { messageId: message.id },
        }),
      ).toBe(0);
      expect(await tx.attachment.count({ where: { id: attachment.id } })).toBe(1);
      expect(await tx.mailMessage.count({ where: { id: child.id } })).toBe(1);
      expect((await tx.mailMessage.findUnique({ where: { id: child.id } }))?.parentId).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('mail follower uniqueness keeps NULL res_id distinct and rejects duplicate targets', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      await tx.mailFollower.create({
        data: { resModel: 'product.template', partnerId: owner.partnerId },
      });
      await tx.mailFollower.create({
        data: { resModel: 'product.template', partnerId: owner.partnerId },
      });
      await tx.mailFollower.create({
        data: {
          resModel: 'product.template',
          resId: 0n,
          partnerId: owner.partnerId,
        },
      });
      expect(
        await tx.mailFollower.count({
          where: { partnerId: owner.partnerId, resModel: 'product.template' },
        }),
      ).toBe(3);
      throw rollback;
    }),
  ).rejects.toBe(rollback);

  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      await tx.mailFollower.create({
        data: {
          resModel: 'product.template',
          resId: bigResId,
          partnerId: owner.partnerId,
        },
      });
      await tx.mailFollower.create({
        data: {
          resModel: 'product.template',
          resId: bigResId,
          partnerId: owner.partnerId,
        },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('mail deletion sets author and subtype NULL and cascades partner joins', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const subtype = await tx.mailMessageSubtype.create({
        data: { name: { en_US: 'Note' } },
      });
      const message = await tx.mailMessage.create({
        data: {
          messageType: 'comment',
          subtypeId: subtype.id,
          authorId: owner.partnerId,
        },
      });
      const follower = await tx.mailFollower.create({
        data: {
          resModel: 'product.template',
          resId: bigResId,
          partnerId: owner.partnerId,
        },
      });
      await tx.mailFollowerSubtype.create({
        data: { followerId: follower.id, subtypeId: subtype.id },
      });
      await tx.mailMessageRecipient.create({
        data: { messageId: message.id, partnerId: owner.partnerId },
      });
      await tx.user.delete({ where: { id: owner.id } });
      await tx.partner.delete({ where: { id: owner.partnerId } });
      expect((await tx.mailMessage.findUnique({ where: { id: message.id } }))?.authorId).toBeNull();
      expect(await tx.mailFollower.count({ where: { id: follower.id } })).toBe(0);
      expect(
        await tx.mailMessageRecipient.count({
          where: { messageId: message.id },
        }),
      ).toBe(0);
      await tx.mailMessageSubtype.delete({ where: { id: subtype.id } });
      expect(
        (await tx.mailMessage.findUnique({ where: { id: message.id } }))?.subtypeId,
      ).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
