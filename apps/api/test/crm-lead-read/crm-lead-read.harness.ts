import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getPrisma, PrismaModule, PrismaService } from '@odoo/pkg-db';
import { EXPECTED_MIGRATIONS, historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { Client } from 'pg';

import { CrmLeadReadModule } from '../../src/crm-lead-read/crm-lead-read.module';
import { CrmLeadReadService } from '../../src/crm-lead-read/crm-lead-read.service';

/**
 * Disposable-Postgres harness for the CRM lead read integration test.
 * Creates one uniquely named database on a loopback PostgreSQL 19 server
 * named by CRM_LEAD_READ_TEST_ADMIN_URL, replays the full migration history
 * through the public '@odoo/pkg-db/migration-fixture' entry, seeds a stage, a
 * team, a lead with both and a lead without a team, and drops the database on
 * cleanup. Fails closed when the variable is absent or not loopback.
 */
export interface CrmLeadReadHarness {
  readonly stageId: bigint;
  readonly teamId: bigint;
  readonly leadWithStageAndTeamId: bigint;
  readonly leadWithoutTeamId: bigint;
  readonly service: CrmLeadReadService;
  readonly pg: Client;
  cleanup: () => Promise<void>;
}

function adminUrlFromEnv(): URL {
  const raw = process.env.CRM_LEAD_READ_TEST_ADMIN_URL;
  if (!raw) throw new Error('CRM_LEAD_READ_TEST_ADMIN_URL is required');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('CRM_LEAD_READ_TEST_ADMIN_URL is not a valid URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'CRM_LEAD_READ_TEST_ADMIN_URL must be a loopback PostgreSQL URL without options',
    );
  }
  return url;
}

export async function createCrmLeadReadHarness(): Promise<CrmLeadReadHarness> {
  const adminUrl = adminUrlFromEnv();
  const dbName = `crmleadread_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^crmleadread_[0-9a-f]{32}$/.test(dbName)) throw new Error('unsafe test database name');
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  let client: Client | undefined;
  let prismaClient: ReturnType<typeof getPrisma> | undefined;
  try {
    await admin.query(`CREATE DATABASE "${dbName}"`);
    const testUrl = new URL(adminUrl);
    testUrl.pathname = `/${dbName}`;
    testUrl.search = '';
    testUrl.hash = '';
    client = new Client({ connectionString: testUrl.toString() });
    await client.connect();

    const lastMigration = EXPECTED_MIGRATIONS[EXPECTED_MIGRATIONS.length - 1]!;
    const scripts = await Promise.all(
      historyThrough(lastMigration).map((name) => migrationSql(name)),
    );
    await scripts.reduce(async (prior, sql) => {
      await prior;
      await client!.query(sql);
    }, Promise.resolve());

    const db = client;
    const id = async (sql: string, params: unknown[] = []): Promise<bigint> =>
      BigInt((await db.query<{ id: string }>(sql, params)).rows[0]!.id);

    const stageId = await id(
      `INSERT INTO "CrmStage" (name, sequence, fold, is_won)
       VALUES ('{"en_US":"Qualified","vi_VN":"Đủ điều kiện"}'::jsonb, 2, false, false) RETURNING id`,
    );
    const teamId = await id(
      `INSERT INTO "SalesTeam" (name, sequence, active)
       VALUES ('{"en_US":"Direct Sales","vi_VN":"Bán hàng trực tiếp"}'::jsonb, 1, true) RETURNING id`,
    );

    const leadWithStageAndTeamId = await id(
      `INSERT INTO "CrmLead"
         (name, type, active, probability, automated_probability, won_status,
          expected_revenue, prorated_revenue, stage_id, team_id)
       VALUES ('Big deal', 'opportunity', true, 40, 40, 'pending', 250.50, 100.20, $1, $2)
       RETURNING id`,
      [stageId, teamId],
    );
    const leadWithoutTeamId = await id(
      `INSERT INTO "CrmLead"
         (name, type, active, probability, automated_probability, won_status,
          expected_revenue, prorated_revenue, stage_id)
       VALUES ('Inbound lead', 'lead', true, 30, 60, 'pending', NULL, NULL, $1)
       RETURNING id`,
      [stageId],
    );

    process.env.DATABASE_URL = testUrl.toString();
    prismaClient = getPrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, CrmLeadReadModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ client: prismaClient })
      .compile();
    const service = moduleRef.get(CrmLeadReadService);

    return {
      stageId,
      teamId,
      leadWithStageAndTeamId,
      leadWithoutTeamId,
      service,
      pg: db,
      cleanup: async () => {
        await prismaClient?.$disconnect().catch(() => undefined);
        await db.end().catch(() => undefined);
        await admin
          .query(
            `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
             WHERE datname = $1 AND pid <> pg_backend_pid()`,
            [dbName],
          )
          .catch(() => undefined);
        await admin.query(`DROP DATABASE IF EXISTS "${dbName}"`).catch(() => undefined);
        await admin.end().catch(() => undefined);
      },
    };
  } catch (error) {
    await prismaClient?.$disconnect().catch(() => undefined);
    await client?.end().catch(() => undefined);
    await admin.query(`DROP DATABASE IF EXISTS "${dbName}"`).catch(() => undefined);
    await admin.end().catch(() => undefined);
    throw error;
  }
}
