import { EXPECTED_MIGRATIONS, historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { getPrisma } from '@odoo/pkg-db/client';
import { Client } from 'pg';

/**
 * Disposable-Postgres harness for the VN loader integration tests.
 * Mirrors the apps/api tax-rate-version harness: one uniquely named
 * database on a loopback PostgreSQL 18+ server named by
 * ADDON_L10N_VN_TEST_ADMIN_URL, full migration replay through the public
 * '@odoo/pkg-db/migration-fixture' entry (historyThrough/migrationSql),
 * database dropped on cleanup. Fails closed when the variable is absent
 * or not loopback; never touches a pre-existing database's tables.
 */
export interface VnLoaderHarness {
  readonly companyId: bigint;
  readonly otherCountryCompanyId: bigint;
  readonly vnCountryId: bigint;
  readonly prisma: ReturnType<typeof getPrisma>;
  readonly pg: Client;
  cleanup: () => Promise<void>;
}

function adminUrlFromEnv(): URL {
  const raw = process.env.ADDON_L10N_VN_TEST_ADMIN_URL;
  if (!raw) throw new Error('ADDON_L10N_VN_TEST_ADMIN_URL is required');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('ADDON_L10N_VN_TEST_ADMIN_URL is not a valid URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'ADDON_L10N_VN_TEST_ADMIN_URL must be a loopback PostgreSQL URL without options',
    );
  }
  return url;
}

export async function createVnLoaderHarness(): Promise<VnLoaderHarness> {
  const adminUrl = adminUrlFromEnv();
  const dbName = `vnloader_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^vnloader_[0-9a-f]{32}$/.test(dbName)) throw new Error('unsafe test database name');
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
      await db.query<{ id: string }>(`INSERT INTO "Partner" (name) VALUES ('VN Co') RETURNING id`)
    ).rows[0]!.id;
    const currencyId = (
      await db.query<{ id: string }>(
        `INSERT INTO "Currency" (code, symbol) VALUES ('VND', '₫') RETURNING id`,
      )
    ).rows[0]!.id;
    const companyId = BigInt(
      (
        await db.query<{ id: string }>(
          `INSERT INTO "Company" (name, partner_id, currency_id)
           VALUES ('VN Loader Co', $1, $2) RETURNING id`,
          [partnerId, currencyId],
        )
      ).rows[0]!.id,
    );
    const vnCountryId = BigInt(
      (
        await db.query<{ id: string }>(
          `INSERT INTO "Country" (code, name, postal_requirement)
           VALUES ('VN', '{"en_US":"Vietnam"}', 'optional') RETURNING id`,
        )
      ).rows[0]!.id,
    );
    await db.query(
      `INSERT INTO "CompanyAccount"
         (company_id, account_price_include, fiscalyear_last_day, fiscalyear_last_month, inventory_period)
       VALUES ($1, 'tax_excluded', 31, '12', 'manual')`,
      [companyId.toString()],
    );

    // Second company whose fiscal country is preset to US (mismatch probe).
    const usCountryId = (
      await db.query<{ id: string }>(
        `INSERT INTO "Country" (code, name, postal_requirement)
         VALUES ('US', '{"en_US":"United States"}', 'optional') RETURNING id`,
      )
    ).rows[0]!.id;
    const partner2Id = (
      await db.query<{ id: string }>(`INSERT INTO "Partner" (name) VALUES ('US Co') RETURNING id`)
    ).rows[0]!.id;
    const otherCompanyId = BigInt(
      (
        await db.query<{ id: string }>(
          `INSERT INTO "Company" (name, partner_id, currency_id)
           VALUES ('Other Co', $1, $2) RETURNING id`,
          [partner2Id, currencyId],
        )
      ).rows[0]!.id,
    );
    await db.query(
      `INSERT INTO "CompanyAccount"
         (company_id, account_price_include, fiscalyear_last_day, fiscalyear_last_month, inventory_period, account_fiscal_country_id)
       VALUES ($1, 'tax_excluded', 31, '12', 'manual', $2)`,
      [otherCompanyId.toString(), usCountryId],
    );

    process.env.DATABASE_URL = testUrl.toString();
    prismaClient = getPrisma();

    return {
      companyId,
      otherCountryCompanyId: otherCompanyId,
      vnCountryId,
      prisma: prismaClient,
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
