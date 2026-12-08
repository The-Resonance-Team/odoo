import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getPrisma, PrismaModule, PrismaService } from '@odoo/pkg-db';
import { EXPECTED_MIGRATIONS, historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { Client } from 'pg';

import { AnalyticReadModule } from '../../src/analytic-read/analytic-read.module';
import { AnalyticReadService } from '../../src/analytic-read/analytic-read.service';

/**
 * Disposable-Postgres harness for the analytic read integration test.
 * Creates one uniquely named database on a loopback PostgreSQL 19 server
 * named by ANALYTIC_READ_TEST_ADMIN_URL, replays the full migration history
 * through the public '@odoo/pkg-db/migration-fixture' entry, seeds companies,
 * analytic plans/accounts and distribution models (canonical, partial,
 * rounding, unknown account, cross-company, other company, shared) and drops
 * the database on cleanup. Fails closed when the variable is absent or not
 * loopback.
 */
export interface AnalyticReadHarness {
  readonly companyAId: bigint;
  readonly companyBId: bigint;
  readonly companyCId: bigint;
  readonly rootPlan1Id: bigint;
  readonly childPlan1Id: bigint;
  readonly rootPlan2Id: bigint;
  readonly account1Id: bigint;
  readonly account2Id: bigint;
  readonly account3Id: bigint;
  readonly account4Id: bigint;
  readonly account5Id: bigint;
  readonly modelAId: bigint;
  readonly modelA2Id: bigint;
  readonly modelPartialId: bigint;
  readonly modelRoundingId: bigint;
  readonly modelUnknownId: bigint;
  readonly modelCrossCompanyId: bigint;
  readonly modelBId: bigint;
  readonly modelSharedId: bigint;
  readonly modelRootId: bigint;
  readonly service: AnalyticReadService;
  readonly pg: Client;
  cleanup: () => Promise<void>;
}

function adminUrlFromEnv(): URL {
  const raw = process.env.ANALYTIC_READ_TEST_ADMIN_URL;
  if (!raw) throw new Error('ANALYTIC_READ_TEST_ADMIN_URL is required');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('ANALYTIC_READ_TEST_ADMIN_URL is not a valid URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'ANALYTIC_READ_TEST_ADMIN_URL must be a loopback PostgreSQL URL without options',
    );
  }
  return url;
}

export async function createAnalyticReadHarness(): Promise<AnalyticReadHarness> {
  const adminUrl = adminUrlFromEnv();
  const dbName = `analyticread_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^analyticread_[0-9a-f]{32}$/.test(dbName)) throw new Error('unsafe test database name');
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

    const currencyId = await id(
      `INSERT INTO "Currency" (code, symbol) VALUES ('USD', '$') RETURNING id`,
    );
    const company = async (name: string): Promise<bigint> => {
      const partnerId = await id(
        `INSERT INTO "Partner" (name, is_company, active) VALUES ($1, true, true) RETURNING id`,
        [name],
      );
      return id(
        `INSERT INTO "Company" (name, partner_id, currency_id) VALUES ($1, $2, $3) RETURNING id`,
        [name, partnerId, currencyId],
      );
    };
    const companyAId = await company('Company A');
    const companyBId = await company('Company B');
    const companyCId = await company('Company C');
    const plan = async (name: string, parentId: bigint | null = null): Promise<bigint> =>
      id(
        `INSERT INTO "AccountAnalyticPlan" (name, parent_id) VALUES ($1::jsonb, $2) RETURNING id`,
        [name, parentId],
      );
    const rootPlan1Id = await plan('{"en_US":"Projects"}');
    const childPlan1Id = await plan('{"en_US":"Projects / R&D"}', rootPlan1Id);
    const rootPlan2Id = await plan('{"en_US":"Marketing"}');
    const account = async (
      name: string,
      planId: bigint,
      rootPlanId: bigint | null,
      companyId: bigint | null,
    ): Promise<bigint> =>
      id(
        `INSERT INTO "AccountAnalyticAccount" (name, plan_id, root_plan_id, company_id)
         VALUES ($1::jsonb, $2, $3, $4) RETURNING id`,
        [name, planId, rootPlanId, companyId],
      );
    const account1Id = await account('{"en_US":"A1"}', rootPlan1Id, null, companyAId);
    const account2Id = await account('{"en_US":"A2"}', rootPlan2Id, null, companyAId);
    const account3Id = await account('{"en_US":"B1"}', rootPlan2Id, null, companyBId);
    const account4Id = await account('{"en_US":"Shared"}', rootPlan1Id, null, null);
    const account5Id = await account('{"en_US":"A5"}', childPlan1Id, rootPlan1Id, companyAId);
    const model = async (distribution: string, companyId: bigint | null): Promise<bigint> =>
      id(
        `INSERT INTO "AccountAnalyticDistributionModel" (analytic_distribution, company_id)
         VALUES ($1::jsonb, $2) RETURNING id`,
        [distribution, companyId],
      );
    const modelAId = await model('{"2,1": 33.333, "1,2": 66.667}', companyAId);
    const modelA2Id = await model('{"1": 60, "4": 40}', companyAId);
    const modelPartialId = await model('{"1": 50}', companyAId);
    const modelRoundingId = await model('{"1": 33.333, "4": 66.667}', companyAId);
    const modelUnknownId = await model('{"999": 100}', companyCId);
    const modelCrossCompanyId = await model('{"3": 100}', companyCId);
    const modelBId = await model('{"3": 100}', companyBId);
    const modelSharedId = await model('{"4": 100}', null);
    const modelRootId = await model('{"5": 100}', companyAId);

    process.env.DATABASE_URL = testUrl.toString();
    prismaClient = getPrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, AnalyticReadModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ client: prismaClient })
      .compile();
    const service = moduleRef.get(AnalyticReadService);

    return {
      companyAId,
      companyBId,
      companyCId,
      rootPlan1Id,
      childPlan1Id,
      rootPlan2Id,
      account1Id,
      account2Id,
      account3Id,
      account4Id,
      account5Id,
      modelAId,
      modelA2Id,
      modelPartialId,
      modelRoundingId,
      modelUnknownId,
      modelCrossCompanyId,
      modelBId,
      modelSharedId,
      modelRootId,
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
