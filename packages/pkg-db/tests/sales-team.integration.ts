import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';
import { user } from './ui-test-helpers';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back sales team storage');

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

test('sales teams reuse canonical user and company identities with no SQL defaults', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const team = await tx.salesTeam.create({
        data: {
          name: { en_US: 'Hardware', vi_VN: 'Phần cứng' },
          companyId: owner.defaultCompanyId,
          userId: owner.id,
        },
      });
      expect(team.sequence).toBeNull();
      expect(team.active).toBeNull();
      expect(team.color).toBeNull();
      const memberA = await tx.crmTeamMember.create({
        data: { crmTeamId: team.id, userId: owner.id, active: true },
      });
      const memberB = await tx.crmTeamMember.create({
        data: { crmTeamId: team.id, userId: owner.id, active: false },
      });
      expect(memberA.id).not.toBe(memberB.id);
      expect(
        await tx.crmTeamMember.count({
          where: { crmTeamId: team.id, userId: owner.id },
        }),
      ).toBe(2);
      const tag = await tx.crmTag.create({
        data: { name: { en_US: 'Priority' } },
      });
      expect(tag.color).toBeNull();
      await tx.teamFavoriteUser.create({
        data: { teamId: team.id, userId: owner.id },
      });
      await tx.user.update({
        where: { id: owner.id },
        data: { saleTeamId: team.id },
      });
      expect(
        (
          await tx.user.findUnique({
            where: { id: owner.id },
            include: { saleTeam: true },
          })
        )?.saleTeam?.id,
      ).toBe(team.id);
      expect(
        (
          await tx.salesTeam.findUnique({
            where: { id: team.id },
            include: { memberships: true, favorites: true },
          })
        )?.memberships.length,
      ).toBe(2);
      await tx.salesTeam.delete({ where: { id: team.id } });
      expect(await tx.crmTeamMember.count({ where: { crmTeamId: team.id } })).toBe(0);
      expect(await tx.teamFavoriteUser.count({ where: { teamId: team.id } })).toBe(0);
      expect((await tx.user.findUnique({ where: { id: owner.id } }))?.saleTeamId).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('crm tag name is unique and computed team relations have no second membership table', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const owner = await user(tx);
      const team = await tx.salesTeam.create({
        data: { name: { en_US: 'Services' } },
      });
      await tx.crmTeamMember.create({
        data: { crmTeamId: team.id, userId: owner.id },
      });
      await tx.crmTeamMember.create({
        data: { crmTeamId: team.id, userId: owner.id, active: false },
      });
      const tables = await tx.$queryRaw<Array<{ table_name: string }>>`
        SELECT table_name FROM information_schema.tables
        WHERE table_schema = current_schema() AND table_name ILIKE '%team%user%'
        ORDER BY table_name
      `;
      expect(tables.map((row) => row.table_name)).toEqual(['TeamFavoriteUser']);
      throw rollback;
    }),
  ).rejects.toBe(rollback);

  await expect(
    prisma.$transaction(async (tx) => {
      await tx.crmTag.create({ data: { name: { en_US: 'Duplicate' } } });
      await tx.crmTag.create({ data: { name: { en_US: 'Duplicate' } } });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

test('sales team catalog shows source FK targets, indexes and no membership unique key', async () => {
  const fks = await prisma.$queryRaw<Array<{ source_table: string; target_table: string }>>`
    SELECT src.relname AS source_table, cl.relname AS target_table
    FROM pg_constraint c
    JOIN pg_class cl ON cl.oid = c.confrelid
    JOIN pg_class src ON src.oid = c.conrelid
    WHERE c.connamespace = current_schema()::regnamespace
      AND c.conname IN ('User_sale_team_id_fkey','CrmTeamMember_crm_team_id_fkey','TeamFavoriteUser_team_id_fkey')
    ORDER BY src.relname
  `;
  expect(fks).toEqual([
    { source_table: 'CrmTeamMember', target_table: 'SalesTeam' },
    { source_table: 'TeamFavoriteUser', target_table: 'SalesTeam' },
    { source_table: 'User', target_table: 'SalesTeam' },
  ]);
  const membershipUniques = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT count(*)::bigint AS count FROM pg_constraint
    WHERE connamespace = current_schema()::regnamespace
      AND conrelid = '"CrmTeamMember"'::regclass
      AND contype IN ('u', 'p')
      AND pg_get_constraintdef(oid) LIKE '%user_id%'
  `;
  expect(membershipUniques[0]?.count).toBe(0n);
});
