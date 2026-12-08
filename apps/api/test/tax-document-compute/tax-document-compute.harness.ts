import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getPrisma, PrismaModule, PrismaService } from '@odoo/pkg-db';
import { EXPECTED_MIGRATIONS, historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { Client } from 'pg';

import { TaxDocumentComputeModule } from '../../src/tax-document-compute/tax-document-compute.module';
import { TaxDocumentComputeService } from '../../src/tax-document-compute/tax-document-compute.service';

/**
 * Disposable-Postgres harness for the document-to-compute integration test.
 * Creates one uniquely named database on a loopback PostgreSQL server named
 * by TAX_DOCUMENT_COMPUTE_TEST_ADMIN_URL, replays the full migration history
 * through the public '@odoo/pkg-db/migration-fixture' entry, seeds a minimal
 * company, journal, taxes and invoice move, and drops the database on
 * cleanup. Fails closed when the variable is absent or not loopback.
 */
export interface DocumentComputeHarness {
  readonly companyId: bigint;
  readonly moveId: bigint;
  readonly saleTaxId: bigint;
  readonly service: TaxDocumentComputeService;
  readonly pg: Client;
  cleanup: () => Promise<void>;
}

function adminUrlFromEnv(): URL {
  const raw = process.env.TAX_DOCUMENT_COMPUTE_TEST_ADMIN_URL;
  if (!raw) throw new Error('TAX_DOCUMENT_COMPUTE_TEST_ADMIN_URL is required');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('TAX_DOCUMENT_COMPUTE_TEST_ADMIN_URL is not a valid URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'TAX_DOCUMENT_COMPUTE_TEST_ADMIN_URL must be a loopback PostgreSQL URL without options',
    );
  }
  return url;
}

export async function createDocumentComputeHarness(): Promise<DocumentComputeHarness> {
  const adminUrl = adminUrlFromEnv();
  const dbName = `doccompute_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^doccompute_[0-9a-f]{32}$/.test(dbName)) throw new Error('unsafe test database name');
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

    const partnerId = await id(`INSERT INTO "Partner" (name) VALUES ('Compute Co') RETURNING id`);
    const currencyId = await id(
      `INSERT INTO "Currency" (code, symbol, rounding) VALUES ('USD', '$', 0.01) RETURNING id`,
    );
    const companyId = await id(
      `INSERT INTO "Company" (name, partner_id, currency_id) VALUES ('Compute Co', $1, $2) RETURNING id`,
      [partnerId, currencyId],
    );
    const countryId = await id(
      `INSERT INTO "Country" (code, name, postal_requirement) VALUES ('US', '{"en_US":"United States"}', 'optional') RETURNING id`,
    );
    await db.query(
      `INSERT INTO "CompanyAccount"
         (company_id, account_price_include, fiscalyear_last_day, fiscalyear_last_month, inventory_period, tax_calculation_rounding_method)
       VALUES ($1, 'tax_excluded', 31, '12', 'manual', 'round_per_line')`,
      [companyId.toString()],
    );
    const groupId = await id(
      `INSERT INTO account_tax_group (name, company_id, country_id) VALUES ('{"en_US":"Sales Tax"}', $1, $2) RETURNING id`,
      [companyId.toString(), countryId.toString()],
    );
    const saleTaxId = await id(
      `INSERT INTO account_tax (name, type_tax_use, amount_type, company_id, sequence, amount, tax_group_id, country_id)
       VALUES ('{"en_US":"Sales Tax 10%"}', 'sale', 'percent', $1, 1, 10, $2, $3) RETURNING id`,
      [companyId.toString(), groupId.toString(), countryId.toString()],
    );
    await db.query(
      `INSERT INTO account_tax_rate_version (tax_id, amount_type, amount) VALUES ($1, 'percent', 10)`,
      [saleTaxId.toString()],
    );
    await Promise.all(
      (
        [
          ['base', 'invoice'],
          ['tax', 'invoice'],
          ['base', 'refund'],
          ['tax', 'refund'],
        ] as const
      ).map(([repartitionType, documentType]) =>
        db.query(
          `INSERT INTO account_tax_repartition_line (factor_percent, repartition_type, document_type, tax_id, company_id, sequence)
           VALUES (100, $1, $2, $3, $4, 1)`,
          [repartitionType, documentType, saleTaxId.toString(), companyId.toString()],
        ),
      ),
    );
    const journalId = await id(
      `INSERT INTO "AccountJournal" (code, company_id, invoice_reference_model, invoice_reference_type, name, type)
       VALUES ('GEN', $1, 'odoo', 'invoice', '{"en_US":"General"}', 'general') RETURNING id`,
      [companyId.toString()],
    );
    const moveId = await id(
      `INSERT INTO "AccountMove" (auto_post, currency_id, date, journal_id, move_type, review_state, state, company_id, document_tax_mode)
       VALUES ('no', $1, '2026-02-02', $2, 'out_invoice', 'todo', 'posted', $3, 'tax_excluded') RETURNING id`,
      [currencyId, journalId, companyId],
    );
    const accountId = await id(
      `INSERT INTO "AccountAccount" (name, account_type) VALUES ('{"en_US":"Sales"}'::jsonb, 'income') RETURNING id`,
    );
    const lineId = await id(
      `INSERT INTO "AccountMoveLine" (currency_id, display_type, move_id, account_id)
       VALUES ($1, 'product', $2, $3) RETURNING id`,
      [currencyId, moveId, accountId],
    );
    await db.query(
      `INSERT INTO account_move_line_account_tax_rel (account_move_line_id, account_tax_id) VALUES ($1, $2)`,
      [lineId.toString(), saleTaxId.toString()],
    );

    process.env.DATABASE_URL = testUrl.toString();
    prismaClient = getPrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, TaxDocumentComputeModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ client: prismaClient })
      .compile();
    const service = moduleRef.get(TaxDocumentComputeService);

    return {
      companyId,
      moveId,
      saleTaxId,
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
