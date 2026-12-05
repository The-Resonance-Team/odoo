import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';
import { user } from './ui-test-helpers';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back checkpoint repair');

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

test('activity and activity type role links target MailRole, not res.groups Role', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const groupRole = await tx.role.create({
        data: { name: { en_US: 'Overlap' } },
      });
      const mailRole = await tx.mailRole.create({ data: { name: 'Overlap' } });
      const type = await tx.mailActivityType.create({
        data: {
          name: { en_US: 'Call' },
          delayUnit: 'days',
          delayFrom: 'current_date',
          defaultRoleId: mailRole.id,
        },
      });
      const activity = await tx.mailActivity.create({
        data: {
          activityTypeId: type.id,
          roleId: mailRole.id,
          userId: owner.id,
          dateDeadline: new Date('2026-12-01T00:00:00Z'),
        },
      });
      const [activityFk, typeFk] = await Promise.all([
        tx.$queryRaw<Array<{ target: string }>>`
          SELECT DISTINCT cl.relname AS target FROM pg_constraint c
          JOIN pg_class cl ON cl.oid = c.confrelid
          JOIN pg_class src ON src.oid = c.conrelid
          WHERE src.relname = 'MailActivity' AND c.conname = 'MailActivity_role_id_fkey'
        `,
        tx.$queryRaw<Array<{ target: string }>>`
          SELECT DISTINCT cl.relname AS target FROM pg_constraint c
          JOIN pg_class cl ON cl.oid = c.confrelid
          JOIN pg_class src ON src.oid = c.conrelid
          WHERE src.relname = 'MailActivityType' AND c.conname = 'MailActivityType_default_role_id_fkey'
        `,
      ]);
      expect(activityFk).toEqual([{ target: 'MailRole' }]);
      expect(typeFk).toEqual([{ target: 'MailRole' }]);
      expect(
        (
          await tx.mailActivity.findUnique({
            where: { id: activity.id },
            include: { role: true },
          })
        )?.role?.name,
      ).toBe('Overlap');
      expect(groupRole.id).toBeTypeOf('bigint');
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('omitted active stores NULL; explicit true and false are preserved', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const omitted = await tx.mailRole.create({ data: { name: 'Omitted' } });
      const explicitNull = await tx.mailRole.create({
        data: { name: 'Explicit null', active: null },
      });
      const explicitTrue = await tx.mailRole.create({
        data: { name: 'True', active: true },
      });
      const explicitFalse = await tx.mailRole.create({
        data: { name: 'False', active: false },
      });
      const type = await tx.mailActivityType.create({
        data: {
          name: { en_US: 'Omitted type' },
          delayUnit: 'days',
          delayFrom: 'current_date',
        },
      });
      const activity = await tx.mailActivity.create({
        data: {
          userId: owner.id,
          dateDeadline: new Date('2026-12-01T00:00:00Z'),
        },
      });
      expect(omitted.active).toBeNull();
      expect(explicitNull.active).toBeNull();
      expect(explicitTrue.active).toBe(true);
      expect(explicitFalse.active).toBe(false);
      expect(type.active).toBeNull();
      expect(activity.active).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('message activity-type index exists with the source column and predicate', async () => {
  const rows = await prisma.$queryRaw<Array<{ indexdef: string }>>`
    SELECT indexdef FROM pg_indexes
    WHERE schemaname = current_schema()
      AND tablename = 'MailMessage'
      AND indexname = 'mail_message__mail_activity_type_id_index'
  `;
  expect(rows).toHaveLength(1);
  expect(rows[0]?.indexdef).toContain('(mail_activity_type_id)');
  expect(rows[0]?.indexdef).toContain('WHERE (mail_activity_type_id IS NOT NULL)');
});
