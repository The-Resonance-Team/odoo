import { afterAll, beforeAll, expect, test } from 'bun:test';
import { connectTestClient, disconnectTestClient } from './test-client';
import type { TestPrisma } from './test-client';
import { allowExplicitIds } from './explicit-ids';
import { user } from './ui-test-helpers';

let prisma: TestPrisma;
const rollback = new Error('roll back utm storage');

beforeAll(async () => {
  prisma = connectTestClient();
});

afterAll(async () => {
  await disconnectTestClient(prisma);
});

test('utm rows keep source nullability, translated types and the swapped tag join', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['UtmCampaign', 'UtmTag']);
      const owner = await user(tx);
      const stage = await tx.utmStage.create({
        data: { name: { en_US: 'New' } },
      });
      expect(stage.sequence).toBeNull();
      const tag = await tx.utmTag.create({
        data: { name: { en_US: 'Newsletter' } },
      });
      expect(tag.color).toBeNull();
      const medium = await tx.utmMedium.create({ data: { name: 'email' } });
      expect(medium.active).toBeNull();
      const source = await tx.utmSource.create({ data: { name: 'google' } });
      const campaign = await tx.utmCampaign.create({
        data: {
          name: 'newsletter-2026',
          title: { en_US: 'Newsletter 2026' },
          userId: owner.id,
          stageId: stage.id,
        },
      });
      expect(campaign.active).toBeNull();
      expect(campaign.isAutoCampaign).toBeNull();
      expect(campaign.color).toBeNull();
      await tx.utmTagRel.create({
        data: { campaignId: campaign.id, tagId: tag.id },
      });
      expect(
        (
          await tx.utmCampaign.findUnique({
            where: { id: campaign.id },
            include: { campaignTagLinks: true },
          })
        )?.campaignTagLinks,
      ).toHaveLength(1);
      expect(
        (
          await tx.utmTag.findUnique({
            where: { id: tag.id },
            include: { tagCampaignLinks: true },
          })
        )?.tagCampaignLinks,
      ).toHaveLength(1);
      expect(medium.name).toBe('email');
      expect(source.name).toBe('google');
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('utm unique names and RESTRICT delete rules follow the captured constraint set', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['UtmCampaign', 'UtmTag']);
      const owner = await user(tx);
      const stage = await tx.utmStage.create({
        data: { name: { en_US: 'Stage' } },
      });
      await tx.utmCampaign.create({
        data: {
          name: 'campaign',
          title: { en_US: 'Campaign' },
          userId: owner.id,
          stageId: stage.id,
        },
      });
      await tx.utmStage.delete({ where: { id: stage.id } });
    }),
  ).rejects.toThrow();

  type Tx = import('@prisma/client').Prisma.TransactionClient;
  const creators: Array<(tx: Tx) => Promise<unknown>> = [
    (tx) => tx.utmMedium.create({ data: { name: 'dupe-medium' } }),
    (tx) => tx.utmSource.create({ data: { name: 'dupe-source' } }),
    async (tx) =>
      tx.utmCampaign.create({
        data: {
          name: 'dupe-campaign',
          title: { en_US: 'Dupe' },
          userId: (await user(tx)).id,
          stageId: (await tx.utmStage.create({ data: { name: { en_US: 'S' } } })).id,
        },
      }),
  ];
  await Promise.all(
    creators.map((create) =>
      expect(
        prisma.$transaction(async (tx) => {
          await allowExplicitIds(tx, ['UtmCampaign', 'UtmTag']);
          await create(tx);
          await create(tx);
        }),
      ).rejects.toMatchObject({ code: 'P2002' }),
    ),
  );
});

test('utm catalog has named unique constraints, swapped join FKs and no mixin table', async () => {
  const constraints = await prisma.$queryRaw<Array<{ table_name: string; conname: string }>>`
    SELECT cl.relname AS table_name, conname
    FROM pg_constraint c JOIN pg_class cl ON cl.oid = c.conrelid
    WHERE c.connamespace = current_schema()::regnamespace AND c.contype = 'u'
      AND conname IN ('utm_campaign_unique_name','utm_medium_unique_name','utm_source_unique_name','utm_tag_name_uniq')
    ORDER BY conname
  `;
  expect(constraints).toEqual([
    { table_name: 'UtmCampaign', conname: 'utm_campaign_unique_name' },
    { table_name: 'UtmMedium', conname: 'utm_medium_unique_name' },
    { table_name: 'UtmSource', conname: 'utm_source_unique_name' },
    { table_name: 'UtmTag', conname: 'utm_tag_name_uniq' },
  ]);
  const joinFks = await prisma.$queryRaw<Array<{ column_name: string; target: string }>>`
    SELECT a.attname AS column_name, cl.relname AS target
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
    JOIN pg_class cl ON cl.oid = c.confrelid
    WHERE c.connamespace = current_schema()::regnamespace
      AND c.conrelid = '"UtmTagRel"'::regclass AND c.contype = 'f'
    ORDER BY a.attname
  `;
  expect(joinFks).toEqual([
    { column_name: 'campaign_id', target: 'UtmCampaign' },
    { column_name: 'tag_id', target: 'UtmTag' },
  ]);
  const joinKeys = await prisma.$queryRaw<Array<{ indexdef: string }>>`
    SELECT indexdef FROM pg_indexes
    WHERE schemaname = current_schema() AND tablename = 'UtmTagRel'
      AND indexname IN ('UtmTagRel_pkey','UtmTagRel_tag_id_campaign_id_idx')
    ORDER BY indexname
  `;
  expect(joinKeys).toHaveLength(2);
  expect(joinKeys.map((row) => row.indexdef).join('\n')).toContain('btree (campaign_id, tag_id)');
  expect(joinKeys.map((row) => row.indexdef).join('\n')).toContain('btree (tag_id, campaign_id)');
  const mixin = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT count(*)::bigint AS count FROM information_schema.tables
    WHERE table_schema = current_schema() AND table_name ILIKE '%utm%mixin%'
  `;
  expect(mixin[0]?.count).toBe(0n);
});

test('natural campaignId and tagId API keeps asymmetric overlapping IDs distinct', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await allowExplicitIds(tx, ['UtmCampaign', 'UtmTag']);
      const owner = await user(tx);
      const stage = await tx.utmStage.create({
        data: { name: { en_US: 'Stage' } },
      });
      const campaignData = (id: bigint, name: string) => ({
        id,
        name,
        title: { en_US: name },
        userId: owner.id,
        stageId: stage.id,
      });
      await tx.utmCampaign.create({
        data: campaignData(11n, 'campaign-eleven'),
      });
      await tx.utmCampaign.create({
        data: campaignData(22n, 'campaign-twenty-two'),
      });
      await tx.utmTag.create({
        data: { id: 11n, name: { en_US: 'tag-eleven' } },
      });
      await tx.utmTag.create({
        data: { id: 22n, name: { en_US: 'tag-twenty-two' } },
      });
      await tx.utmTagRel.create({ data: { campaignId: 11n, tagId: 22n } });
      await tx.utmTagRel.create({ data: { campaignId: 22n, tagId: 11n } });
      const c11 = await tx.utmCampaign.findUnique({
        where: { id: 11n },
        include: { campaignTagLinks: { include: { tag: true } } },
      });
      const c22 = await tx.utmCampaign.findUnique({
        where: { id: 22n },
        include: { campaignTagLinks: { include: { tag: true } } },
      });
      expect(c11?.campaignTagLinks.map((link) => link.tagId)).toEqual([22n]);
      expect(c11?.campaignTagLinks[0]?.tag.name).toEqual({
        en_US: 'tag-twenty-two',
      });
      expect(c22?.campaignTagLinks.map((link) => link.tagId)).toEqual([11n]);
      const t11 = await tx.utmTag.findUnique({
        where: { id: 11n },
        include: { tagCampaignLinks: true },
      });
      expect(t11?.tagCampaignLinks.map((link) => link.campaignId)).toEqual([22n]);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
