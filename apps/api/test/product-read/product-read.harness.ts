import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getPrisma, PrismaModule, PrismaService } from '@odoo/pkg-db';
import { EXPECTED_MIGRATIONS, historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { Client } from 'pg';

import { ProductReadModule } from '../../src/product-read/product-read.module';
import { ProductReadService } from '../../src/product-read/product-read.service';

/**
 * Disposable-Postgres harness for the product read integration test.
 * Creates one uniquely named database on a loopback PostgreSQL 19 server
 * named by PRODUCT_READ_TEST_ADMIN_URL, replays the full migration history
 * through the public '@odoo/pkg-db/migration-fixture' entry, seeds two
 * companies, units of measure and product templates with active, archived
 * and missing variants, and drops the database on cleanup. Fails closed when
 * the variable is absent or not loopback.
 */
export interface ProductReadHarness {
  readonly companyAId: bigint;
  readonly companyBId: bigint;
  readonly mainUomId: bigint;
  readonly packagingUomId: bigint;
  readonly templateAId: bigint;
  readonly templateAFirstVariantId: bigint;
  readonly templateA2Id: bigint;
  readonly templateBId: bigint;
  readonly sharedTemplateId: bigint;
  readonly archivedTemplateId: bigint;
  readonly service: ProductReadService;
  readonly pg: Client;
  cleanup: () => Promise<void>;
}

function adminUrlFromEnv(): URL {
  const raw = process.env.PRODUCT_READ_TEST_ADMIN_URL;
  if (!raw) throw new Error('PRODUCT_READ_TEST_ADMIN_URL is required');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('PRODUCT_READ_TEST_ADMIN_URL is not a valid URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'PRODUCT_READ_TEST_ADMIN_URL must be a loopback PostgreSQL URL without options',
    );
  }
  return url;
}

export async function createProductReadHarness(): Promise<ProductReadHarness> {
  const adminUrl = adminUrlFromEnv();
  const dbName = `productread_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^productread_[0-9a-f]{32}$/.test(dbName)) throw new Error('unsafe test database name');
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
    const mainUomId = await id(
      `INSERT INTO "UnitOfMeasure" (name, relative_factor) VALUES ('{"en_US":"Units"}'::jsonb, 1) RETURNING id`,
    );
    const packagingUomId = await id(
      `INSERT INTO "UnitOfMeasure" (name, relative_factor) VALUES ('{"en_US":"Box"}'::jsonb, 12) RETURNING id`,
    );
    const template = async (
      name: string,
      companyId: bigint | null,
      active = true,
      listPrice = '10.5',
    ): Promise<bigint> =>
      id(
        `INSERT INTO "ProductTemplate"
           (name, type, service_tracking, uom_id, base_unit_count, company_id, active, list_price, currency_id)
         VALUES ($1::jsonb, 'consu', 'no', $2, 1, $3, $4, $5, $6) RETURNING id`,
        [name, mainUomId, companyId, active, listPrice, currencyId],
      );
    const variant = async (
      templateId: bigint,
      volume: string,
      weight: string,
      active = true,
    ): Promise<bigint> =>
      id(
        `INSERT INTO "ProductVariant" (template_id, base_unit_count, volume, weight, active)
         VALUES ($1, 1, $2::numeric, $3::numeric, $4) RETURNING id`,
        [templateId, volume, weight, active],
      );

    const templateAId = await template('{"en_US":"Widget","vi_VN":"Vật phẩm"}', companyAId);
    const templateAFirstVariantId = await variant(templateAId, '2.5', '1.2');
    await variant(templateAId, '2.5', '1.2');
    await variant(templateAId, '9', '9', false);
    await db.query(
      `INSERT INTO "ProductTemplateUnit" (template_id, unit_id) VALUES ($1, $2), ($1, $3)`,
      [templateAId, mainUomId, packagingUomId],
    );
    const templateA2Id = await template('{"en_US":"Archived only"}', companyAId);
    await variant(templateA2Id, '4', '3', false);
    const templateBId = await template('{"en_US":"Widget B"}', companyBId);
    await variant(templateBId, '1', '1');
    const sharedTemplateId = await template('{"en_US":"Shared"}', null);
    await variant(sharedTemplateId, '7', '7');
    const archivedTemplateId = await template('{"en_US":"Archived template"}', companyAId, false);
    await variant(archivedTemplateId, '5', '5');

    process.env.DATABASE_URL = testUrl.toString();
    prismaClient = getPrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, ProductReadModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ client: prismaClient })
      .compile();
    const service = moduleRef.get(ProductReadService);

    return {
      companyAId,
      companyBId,
      mainUomId,
      packagingUomId,
      templateAId,
      templateAFirstVariantId,
      templateA2Id,
      templateBId,
      sharedTemplateId,
      archivedTemplateId,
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
