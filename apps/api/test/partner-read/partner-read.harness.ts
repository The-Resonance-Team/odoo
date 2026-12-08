import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getPrisma, PrismaModule, PrismaService } from '@odoo/pkg-db';
import { EXPECTED_MIGRATIONS, historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { Client } from 'pg';

import { PartnerReadModule } from '../../src/partner-read/partner-read.module';
import { PartnerReadService } from '../../src/partner-read/partner-read.service';

/**
 * Disposable-Postgres harness for the partner read integration test.
 * Creates one uniquely named database on a loopback PostgreSQL 19 server
 * named by PARTNER_READ_TEST_ADMIN_URL, replays the full migration history
 * through the public '@odoo/pkg-db/migration-fixture' entry, seeds two
 * companies, a country/region and partners (hierarchy, shared, other
 * company, archived) and drops the database on cleanup. Fails closed when
 * the variable is absent or not loopback.
 */
export interface PartnerReadHarness {
  readonly companyAId: bigint;
  readonly companyBId: bigint;
  readonly companyPartnerAId: bigint;
  readonly contactAId: bigint;
  readonly contactNoNameId: bigint;
  readonly partnerBId: bigint;
  readonly sharedPartnerId: bigint;
  readonly archivedPartnerId: bigint;
  readonly service: PartnerReadService;
  readonly pg: Client;
  cleanup: () => Promise<void>;
}

function adminUrlFromEnv(): URL {
  const raw = process.env.PARTNER_READ_TEST_ADMIN_URL;
  if (!raw) throw new Error('PARTNER_READ_TEST_ADMIN_URL is required');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('PARTNER_READ_TEST_ADMIN_URL is not a valid URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'PARTNER_READ_TEST_ADMIN_URL must be a loopback PostgreSQL URL without options',
    );
  }
  return url;
}

export async function createPartnerReadHarness(): Promise<PartnerReadHarness> {
  const adminUrl = adminUrlFromEnv();
  const dbName = `partnerread_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^partnerread_[0-9a-f]{32}$/.test(dbName)) throw new Error('unsafe test database name');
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
    const companyPartnerAId = await id(
      `INSERT INTO "Partner" (name, is_company, active) VALUES ('Company A', true, true) RETURNING id`,
    );
    const companyPartnerBId = await id(
      `INSERT INTO "Partner" (name, is_company, active) VALUES ('Company B', true, true) RETURNING id`,
    );
    const companyAId = await id(
      `INSERT INTO "Company" (name, partner_id, currency_id) VALUES ('Company A', $1, $2) RETURNING id`,
      [companyPartnerAId, currencyId],
    );
    const companyBId = await id(
      `INSERT INTO "Company" (name, partner_id, currency_id) VALUES ('Company B', $1, $2) RETURNING id`,
      [companyPartnerBId, currencyId],
    );
    const countryId = await id(
      `INSERT INTO "Country" (code, name, postal_requirement, address_format)
       VALUES ('VN', '{"en_US":"Vietnam","vi_VN":"Việt Nam"}'::jsonb, 'optional',
               '%(street)s\n%(street2)s\n%(city)s, %(state_code)s %(zip)s\n%(country_name)s')
       RETURNING id`,
    );
    const regionId = await id(
      `INSERT INTO "CountryRegion" (country_id, code, name) VALUES ($1, 'HN', 'Hanoi') RETURNING id`,
      [countryId],
    );
    const contactAId = await id(
      `INSERT INTO "Partner"
         (name, type, is_company, active, company_id, parent_id, email, street, city, postal_code, country_id, region_id)
       VALUES ('Contact A', 'contact', false, true, $1, $2, 'contact@example.com', '1 Main St', 'Hanoi', '100000', $3, $4)
       RETURNING id`,
      [companyAId, companyPartnerAId, countryId, regionId],
    );
    const contactNoNameId = await id(
      `INSERT INTO "Partner" (name, type, is_company, active, company_id, parent_id)
       VALUES (NULL, 'invoice', false, true, $1, $2) RETURNING id`,
      [companyAId, companyPartnerAId],
    );
    const partnerBId = await id(
      `INSERT INTO "Partner" (name, is_company, active, company_id) VALUES ('Customer B', false, true, $1) RETURNING id`,
      [companyBId],
    );
    const sharedPartnerId = await id(
      `INSERT INTO "Partner" (name, is_company, active, company_id) VALUES ('Shared Customer', false, true, NULL) RETURNING id`,
    );
    const archivedPartnerId = await id(
      `INSERT INTO "Partner" (name, is_company, active, company_id) VALUES ('Archived A', false, false, $1) RETURNING id`,
      [companyAId],
    );

    process.env.DATABASE_URL = testUrl.toString();
    prismaClient = getPrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, PartnerReadModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ client: prismaClient })
      .compile();
    const service = moduleRef.get(PartnerReadService);

    return {
      companyAId,
      companyBId,
      companyPartnerAId,
      contactAId,
      contactNoNameId,
      partnerBId,
      sharedPartnerId,
      archivedPartnerId,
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
