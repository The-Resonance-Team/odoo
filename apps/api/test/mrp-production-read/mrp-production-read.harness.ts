import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getPrisma, PrismaModule, PrismaService } from '@odoo/pkg-db';
import { EXPECTED_MIGRATIONS, historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { Client } from 'pg';

import { seedMrpProductionRead, type MrpProductionReadSeed } from './mrp-production-read.seed';
import { MrpProductionReadModule } from '../../src/mrp-production-read/mrp-production-read.module';
import { MrpProductionReadService } from '../../src/mrp-production-read/mrp-production-read.service';

/**
 * Disposable-Postgres harness for the MRP production read integration test.
 * Creates one uniquely named database on a loopback PostgreSQL 19 server
 * named by MRP_PRODUCTION_READ_TEST_ADMIN_URL, replays the full migration
 * history through the public '@odoo/pkg-db/migration-fixture' entry, seeds the
 * production fixture (see seedMrpProductionRead) and drops the database on
 * cleanup. Fails closed when the variable is absent or not loopback.
 */
export interface MrpProductionReadHarness extends MrpProductionReadSeed {
  readonly service: MrpProductionReadService;
  readonly pg: Client;
  cleanup: () => Promise<void>;
}

function adminUrlFromEnv(): URL {
  const raw = process.env.MRP_PRODUCTION_READ_TEST_ADMIN_URL;
  if (!raw) throw new Error('MRP_PRODUCTION_READ_TEST_ADMIN_URL is required');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('MRP_PRODUCTION_READ_TEST_ADMIN_URL is not a valid URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'MRP_PRODUCTION_READ_TEST_ADMIN_URL must be a loopback PostgreSQL URL without options',
    );
  }
  return url;
}

export async function createMrpProductionReadHarness(): Promise<MrpProductionReadHarness> {
  const adminUrl = adminUrlFromEnv();
  const dbName = `mrpread_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^mrpread_[0-9a-f]{32}$/.test(dbName)) throw new Error('unsafe test database name');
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
    const seed = await seedMrpProductionRead(db);

    process.env.DATABASE_URL = testUrl.toString();
    prismaClient = getPrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, MrpProductionReadModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ client: prismaClient })
      .compile();
    const service = moduleRef.get(MrpProductionReadService);

    return {
      ...seed,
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
