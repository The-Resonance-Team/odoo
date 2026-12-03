import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S3 migrations replay on top of the pinned history and keep existing product rows unchanged.
const cutoff = '20261128440000_modern_stock';
const s3Migrations = [
  't02_barcodes__barcode_rules',
  't03_barcodes_gs1_nomenclature__gs1_rules_sidecar',
  't05_product__variant_links',
];

async function applyAll(client: Client, names: readonly string[]) {
  await names.reduce(async (prior, name) => {
    await prior;
    await client.query(await migrationSql(name));
  }, Promise.resolve());
}

async function snapshot(client: Client) {
  return (
    await client.query(
      `SELECT 'UnitOfMeasure' AS t, id, name::text AS v FROM "UnitOfMeasure"
       UNION ALL SELECT 'ProductTemplate', id, name::text FROM "ProductTemplate"
       UNION ALL SELECT 'ProductVariant', id, template_id::text FROM "ProductVariant"
       UNION ALL SELECT 'ProductAttribute', id, name::text FROM "ProductAttribute"
       UNION ALL SELECT 'Company', id, name FROM "Company" ORDER BY 1, 2`,
    )
  ).rows;
}

test('slice S3 migrations are pinned and ordered by tier', () => {
  assertMigrationInventory();
  const positions = s3Migrations.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
});

test('slice S3 migrations leave existing product rows untouched and start empty', async () => {
  await withHistory('product_catalog_s3_upgrade', cutoff, async (client) => {
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (2, 'Company');
      INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
      INSERT INTO "UnitOfMeasure" (id, name, relative_factor) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Units"}', 1);
      INSERT INTO "ProductTemplate" (id, name, type, service_tracking, uom_id, base_unit_count) OVERRIDING SYSTEM VALUE
        VALUES (1, '{"en_US":"Product"}', 'consu', 'no', 1, 1);
      INSERT INTO "ProductVariant" (id, template_id, base_unit_count) OVERRIDING SYSTEM VALUE VALUES (1, 1, 1);
      INSERT INTO "ProductAttribute" (id, name, create_variant, display_type) OVERRIDING SYSTEM VALUE
        VALUES (1, '{"en_US":"Size"}', 'always', 'radio');
    `);
    const before = await snapshot(client);
    await applyAll(client, s3Migrations);
    expect(await snapshot(client)).toEqual(before);
    const counts = await Promise.all(
      [
        'BarcodeNomenclature',
        'BarcodeRule',
        'BarcodeNomenclatureGs1',
        'BarcodeRuleGs1',
        'CompanyBarcodes',
        'ProductAttributeTemplate',
        'ProductVariantUnit',
      ].map(async (table) => {
        const result = await client.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM "${table}"`,
        );
        return result.rows[0]?.n;
      }),
    );
    expect(counts).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
}, 30_000);
