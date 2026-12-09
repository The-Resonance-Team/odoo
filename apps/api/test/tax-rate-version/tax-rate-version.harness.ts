import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getPrisma, PrismaModule, PrismaService } from '@odoo/pkg-db';
import { historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { Client } from 'pg';

import { TaxRateVersionModule } from '../../src/tax-rate-version/tax-rate-version.module';
import { TaxRateVersionSplitService } from '../../src/tax-rate-version/tax-rate-version-split.service';

import type { TaxRateVersionSplitPreview } from '../../src/tax-rate-version/tax-rate-version.types';

/**
 * Disposable-Postgres harness for the tax-rate-version integration tests.
 * Creates one uniquely named database on a loopback PostgreSQL 18+ server
 * named by TAX_RATE_VERSION_TEST_ADMIN_URL, replays the deployed migrations
 * through the rate-version migration, and drops the database on cleanup.
 * Fails closed when the variable is absent or not loopback; it never
 * touches a pre-existing database's tables.
 *
 * Migrations load through the public '@odoo/pkg-db/migration-fixture'
 * entry (historyThrough/migrationSql), replayed in pinned order through
 * the rate-version migration; the temporal constraint is asserted after
 * replay. apps/api is ESM, so that entry's import.meta files typecheck.
 */
const RATE_VERSIONS_MIGRATION = 't15_website_event_booth_sale_exhibitor__account_tax_rate_versions';

export const COMPANY_A = 9101n;
export const COMPANY_B = 9102n;
export const TAX_A = 9101n;
export const TAX_B = 9102n;
export const PROPOSED_JULY_DEC = {
  amountDecimal: '8',
  amountType: 'percent',
  effectiveFrom: '2026-07-01',
  effectiveTo: '2026-12-31',
} as const;

export interface StoredVersion {
  id: string;
  amount_type: string;
  amount: string;
  effective_from: string | null;
  effective_to: string | null;
}

export interface TaxRateVersionTestHarness {
  client: Client;
  service: TaxRateVersionSplitService;
  versionsOf: (taxId: bigint) => Promise<StoredVersion[]>;
  amountOf: (taxId: bigint) => Promise<string | null>;
  insertVersion: (
    taxId: bigint,
    amountText: string,
    amountType: string,
    from: string | null,
    to: string | null,
  ) => Promise<string>;
  seed: (amountText?: string, amountType?: string, withVersion?: boolean) => Promise<void>;
  previewJulyDec: (taxId?: bigint, companyId?: bigint) => Promise<TaxRateVersionSplitPreview>;
  cleanup: () => Promise<void>;
}

function adminUrlFromEnv(): URL {
  const raw = process.env.TAX_RATE_VERSION_TEST_ADMIN_URL;
  if (!raw) throw new Error('TAX_RATE_VERSION_TEST_ADMIN_URL is required');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('TAX_RATE_VERSION_TEST_ADMIN_URL is not a valid URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'TAX_RATE_VERSION_TEST_ADMIN_URL must be a loopback PostgreSQL URL without options',
    );
  }
  return url;
}

export async function createTaxRateVersionHarness(): Promise<TaxRateVersionTestHarness> {
  const adminUrl = adminUrlFromEnv();
  const dbName = `taxsplit_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^taxsplit_[0-9a-f]{32}$/.test(dbName)) throw new Error('unsafe test database name');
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

    const scripts = await Promise.all(
      historyThrough(RATE_VERSIONS_MIGRATION).map((name) => migrationSql(name)),
    );
    await scripts.reduce(async (prior, sql) => {
      await prior;
      await client!.query(sql);
    }, Promise.resolve());
    const constraint = (
      await client.query<{ def: string }>(
        "SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conname = 'account_tax_rate_version_tax_period_no_overlap'",
      )
    ).rows[0];
    if (constraint?.def !== 'UNIQUE (tax_id, period WITHOUT OVERLAPS)') {
      throw new Error('deployed temporal constraint missing after migration replay');
    }

    process.env.DATABASE_URL = testUrl.toString();
    prismaClient = getPrisma();
    // PrismaModule is global and imported once by AppModule in the real app;
    // the test root module replicates that registration, then overrides it.
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, TaxRateVersionModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ client: prismaClient })
      .compile();
    const service = moduleRef.get(TaxRateVersionSplitService);
    const db = client;

    const versionsOf = async (taxId: bigint): Promise<StoredVersion[]> =>
      (
        await db.query<StoredVersion>(
          `SELECT id::text AS id, amount_type, amount::text AS amount,
                  effective_from::text AS effective_from, effective_to::text AS effective_to
           FROM account_tax_rate_version WHERE tax_id = $1
           ORDER BY effective_from NULLS FIRST, effective_to NULLS LAST, id`,
          [taxId.toString()],
        )
      ).rows;

    const amountOf = async (taxId: bigint): Promise<string | null> =>
      (
        await db.query<{ amount: string }>(
          'SELECT amount::text AS amount FROM account_tax WHERE id = $1',
          [taxId.toString()],
        )
      ).rows[0]?.amount ?? null;

    const insertVersion = async (
      taxId: bigint,
      amountText: string,
      amountType: string,
      from: string | null,
      to: string | null,
    ): Promise<string> =>
      (
        await db.query<{ id: string }>(
          `INSERT INTO account_tax_rate_version (tax_id, amount_type, amount, effective_from, effective_to)
           VALUES ($1, $2, $3::numeric, $4::date, $5::date) RETURNING id::text AS id`,
          [taxId.toString(), amountType, amountText, from, to],
        )
      ).rows[0]!.id;

    const seed = async (
      amountText = '10',
      amountType = 'percent',
      withVersion = true,
    ): Promise<void> => {
      await db.query(
        `TRUNCATE account_tax_rate_version, account_tax, account_tax_group,
              "Company", "Country", "Currency", "Partner" CASCADE`,
      );
      await db.query(`
        INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (9101, 'User'), (9102, 'Company A'), (9103, 'Company B');
        INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (9101, 'USD', '$');
        INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES
          (9101, 'Company A', 9102, 9101), (9102, 'Company B', 9103, 9101);
        INSERT INTO "Country" (id, code, name, postal_requirement) OVERRIDING SYSTEM VALUE
          VALUES (9101, 'VN', '{"en_US":"Vietnam"}', 'optional');
        INSERT INTO account_tax_group (id, name, company_id) OVERRIDING SYSTEM VALUE VALUES
          (9101, '{"en_US":"VAT A"}', 9101), (9102, '{"en_US":"VAT B"}', 9102);
        INSERT INTO account_tax (id, name, type_tax_use, amount_type, company_id, sequence, amount, tax_group_id, country_id)
        OVERRIDING SYSTEM VALUE VALUES
          (9101, '{"en_US":"VAT"}', 'sale', '${amountType}', 9101, 1, ${amountText}::numeric, 9101, 9101),
          (9102, '{"en_US":"VAT B"}', 'sale', 'fixed', 9102, 1, 25.5, 9102, 9101);
      `);
      if (withVersion) await insertVersion(TAX_A, amountText, amountType, null, null);
      await insertVersion(TAX_B, '25.5', 'fixed', null, null);
    };

    const previewJulyDec = async (
      taxId: bigint = TAX_A,
      companyId: bigint = COMPANY_A,
    ): Promise<TaxRateVersionSplitPreview> =>
      service.previewTaxRateVersionSplit({
        taxId,
        companyId,
        proposed: { ...PROPOSED_JULY_DEC },
      });

    return {
      client: db,
      service,
      versionsOf,
      amountOf,
      insertVersion,
      seed,
      previewJulyDec,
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
