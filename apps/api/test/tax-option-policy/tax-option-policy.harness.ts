import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getPrisma, PrismaModule, PrismaService } from '@odoo/pkg-db';
import { EXPECTED_MIGRATIONS, historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { Client } from 'pg';

import { TaxOptionPolicyModule } from '../../src/tax-option-policy/tax-option-policy.module';
import { TaxOptionPolicyService } from '../../src/tax-option-policy/tax-option-policy.service';

/**
 * Disposable-Postgres harness for the tax option policy integration test.
 * Creates one uniquely named database on a loopback PostgreSQL server named
 * by TAX_OPTION_POLICY_TEST_ADMIN_URL, replays the full migration history
 * through the public '@odoo/pkg-db/migration-fixture' entry, seeds a minimal
 * company and drops the database on cleanup. Fails closed when the variable
 * is absent or not loopback.
 */
export interface TaxOptionPolicyHarness {
  readonly companyId: bigint;
  readonly service: TaxOptionPolicyService;
  readonly pg: Client;
  cleanup: () => Promise<void>;
}

function adminUrlFromEnv(): URL {
  const raw = process.env.TAX_OPTION_POLICY_TEST_ADMIN_URL;
  if (!raw) throw new Error('TAX_OPTION_POLICY_TEST_ADMIN_URL is required');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('TAX_OPTION_POLICY_TEST_ADMIN_URL is not a valid URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'TAX_OPTION_POLICY_TEST_ADMIN_URL must be a loopback PostgreSQL URL without options',
    );
  }
  return url;
}

export async function createTaxOptionPolicyHarness(): Promise<TaxOptionPolicyHarness> {
  const adminUrl = adminUrlFromEnv();
  const dbName = `taxoption_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^taxoption_[0-9a-f]{32}$/.test(dbName)) throw new Error('unsafe test database name');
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
    const partnerId = (
      await db.query<{ id: string }>(
        `INSERT INTO "Partner" (name) VALUES ('Policy Co') RETURNING id`,
      )
    ).rows[0]!.id;
    const currencyId = (
      await db.query<{ id: string }>(
        `INSERT INTO "Currency" (code, symbol) VALUES ('USD', '$') RETURNING id`,
      )
    ).rows[0]!.id;
    const companyId = BigInt(
      (
        await db.query<{ id: string }>(
          `INSERT INTO "Company" (name, partner_id, currency_id)
           VALUES ('Policy Co', $1, $2) RETURNING id`,
          [partnerId, currencyId],
        )
      ).rows[0]!.id,
    );

    process.env.DATABASE_URL = testUrl.toString();
    prismaClient = getPrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, TaxOptionPolicyModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ client: prismaClient })
      .compile();
    const service = moduleRef.get(TaxOptionPolicyService);

    return {
      companyId,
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
