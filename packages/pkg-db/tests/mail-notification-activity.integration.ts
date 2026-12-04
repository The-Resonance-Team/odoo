import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';
import { user } from './ui-test-helpers';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back notification/activity storage');
const bigResId = 9_007_199_254_740_993n;

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

test('notifications and activities reuse canonical identities and distinct role namespaces', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const groupRole = await tx.role.create({
        data: { name: { en_US: 'Support' } },
      });
      const mailRole = await tx.mailRole.create({ data: { name: 'Support' } });
      expect(mailRole.id).toBeTypeOf('bigint');
      expect(groupRole.id).toBeTypeOf('bigint');
      const model = await tx.modelMetadata.create({
        data: {
          name: { en_US: 'Product' },
          technicalName: 'product.template',
          order: 'id',
        },
      });
      const type = await tx.mailActivityType.create({
        data: {
          name: { en_US: 'Call' },
          delayUnit: 'days',
          delayFrom: 'previous_activity',
          defaultRoleId: mailRole.id,
          defaultUserId: owner.id,
          defaultNote: { en_US: '<p>inert</p>' },
        },
      });
      const message = await tx.mailMessage.create({
        data: { messageType: 'comment', mailActivityTypeId: type.id },
      });
      const mail = await tx.mailMail.create({
        data: { mailMessageId: message.id },
      });
      const activity = await tx.mailActivity.create({
        data: {
          resModelId: model.id,
          resModel: model.technicalName,
          resId: bigResId,
          activityTypeId: type.id,
          userId: owner.id,
          roleId: mailRole.id,
          dateDeadline: new Date('2026-12-01T00:00:00Z'),
          note: '<p>inert note</p>',
        },
      });
      const attachment = await tx.attachment.create({
        data: { name: 'notes.txt', attachmentType: 'binary' },
      });
      await tx.activityAttachment.create({
        data: { activityId: activity.id, attachmentId: attachment.id },
      });
      const notified = await tx.mailNotification.create({
        data: {
          mailMessageId: message.id,
          mailMailId: mail.id,
          resPartnerId: owner.partnerId,
          authorId: owner.partnerId,
          notificationType: 'email',
          mailEmailAddress: 'worker@example.test',
          notificationStatus: 'bounce',
        },
      });
      const anonymousA = await tx.mailNotification.create({
        data: {
          mailMessageId: message.id,
          notificationType: 'email',
          mailEmailAddress: 'a@x.test',
        },
      });
      const anonymousB = await tx.mailNotification.create({
        data: {
          mailMessageId: message.id,
          notificationType: 'email',
          mailEmailAddress: 'b@x.test',
        },
      });

      expect(activity.resId).toBe(bigResId);
      expect(activity.resModel).toBe(model.technicalName);
      expect(activity.roleId).toBe(mailRole.id);
      expect(groupRole.name).toEqual({ en_US: 'Support' });
      expect(
        (await tx.mailActivityType.findUnique({ where: { id: type.id } }))?.defaultRoleId,
      ).toBe(mailRole.id);
      expect(
        (await tx.mailMessage.findUnique({ where: { id: message.id } }))?.mailActivityTypeId,
      ).toBe(type.id);
      expect(notified.resPartnerId).toBe(owner.partnerId);
      expect(anonymousA.resPartnerId).toBeNull();
      expect(anonymousB.resPartnerId).toBeNull();
      expect(
        await tx.mailNotification.count({
          where: { mailMessageId: message.id },
        }),
      ).toBe(3);
      expect(
        (
          await tx.mailRole.findUnique({
            where: { id: mailRole.id },
            include: { users: true },
          })
        )?.users.length,
      ).toBe(0);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('notification partial uniqueness and polymorphic activity NULL/zero behavior', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const partner = await tx.partner.create({ data: { name: 'Recipient' } });
      const message = await tx.mailMessage.create({
        data: { messageType: 'comment' },
      });
      await tx.mailNotification.create({
        data: {
          mailMessageId: message.id,
          resPartnerId: partner.id,
          notificationType: 'inbox',
        },
      });
      await tx.mailNotification.create({
        data: {
          mailMessageId: message.id,
          notificationType: 'email',
          mailEmailAddress: 'no-partner@x.test',
        },
      });
      const zeroActivity = await tx.mailActivity.create({
        data: {
          resId: 0n,
          userId: owner.id,
          dateDeadline: new Date('2026-12-01T00:00:00Z'),
        },
      });
      const nullActivity = await tx.mailActivity.create({
        data: {
          userId: owner.id,
          dateDeadline: new Date('2026-12-01T00:00:00Z'),
        },
      });
      expect(zeroActivity.resId).toBe(0n);
      expect(nullActivity.resId).toBeNull();
      expect(
        await tx.mailNotification.count({
          where: { mailMessageId: message.id },
        }),
      ).toBe(2);
      throw rollback;
    }),
  ).rejects.toBe(rollback);

  await expect(
    prisma.$transaction(async (tx) => {
      const partner = await tx.partner.create({
        data: { name: 'Duplicate recipient' },
      });
      const message = await tx.mailMessage.create({
        data: { messageType: 'comment' },
      });
      await tx.mailNotification.create({
        data: {
          mailMessageId: message.id,
          resPartnerId: partner.id,
          notificationType: 'inbox',
        },
      });
      await tx.mailNotification.create({
        data: {
          mailMessageId: message.id,
          resPartnerId: partner.id,
          notificationType: 'email',
        },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('notification and activity deletion follows source cascade and restrict rules', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const type = await tx.mailActivityType.create({
        data: {
          name: { en_US: 'Mail' },
          delayUnit: 'weeks',
          delayFrom: 'current_date',
        },
      });
      const mailRole = await tx.mailRole.create({ data: { name: 'Sales' } });
      const message = await tx.mailMessage.create({
        data: { messageType: 'comment', mailActivityTypeId: type.id },
      });
      const mail = await tx.mailMail.create({
        data: { mailMessageId: message.id },
      });
      const activity = await tx.mailActivity.create({
        data: {
          activityTypeId: type.id,
          roleId: mailRole.id,
          userId: owner.id,
          dateDeadline: new Date('2026-12-01T00:00:00Z'),
        },
      });
      const notification = await tx.mailNotification.create({
        data: {
          mailMessageId: message.id,
          mailMailId: mail.id,
          resPartnerId: owner.partnerId,
          notificationType: 'email',
          mailEmailAddress: 'worker@example.test',
        },
      });
      await tx.mailRole.delete({ where: { id: mailRole.id } });
      expect((await tx.mailActivity.findUnique({ where: { id: activity.id } }))?.roleId).toBeNull();
      await tx.mailMail.delete({ where: { id: mail.id } });
      expect(
        (
          await tx.mailNotification.findUnique({
            where: { id: notification.id },
          })
        )?.mailMailId,
      ).toBeNull();
      await tx.mailMessage.delete({ where: { id: message.id } });
      expect(await tx.mailNotification.count({ where: { id: notification.id } })).toBe(0);
      expect(await tx.mailMessage.findUnique({ where: { id: message.id } })).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('activity type deletion is restricted while an activity references it', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const type = await tx.mailActivityType.create({
        data: {
          name: { en_US: 'Restricted' },
          delayUnit: 'days',
          delayFrom: 'current_date',
        },
      });
      await tx.mailActivity.create({
        data: {
          activityTypeId: type.id,
          userId: owner.id,
          dateDeadline: new Date('2026-12-01T00:00:00Z'),
        },
      });
      await tx.mailActivityType.delete({ where: { id: type.id } });
    }),
  ).rejects.toThrow();
});
