import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { assertMigrationInventory, migrationSql } from './migration-history';

const cutoff = '20261128390000_modern_base_core';
const migration = '20261128400000_modern_technical_product';

async function seed(client: Client) {
  await client.query(`
    INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
    INSERT INTO "ModelMetadata" (id, name, technical_name, "order", state, created_at)
    VALUES (3, '{"en_US":"Partner"}', 'res.partner', 'id', 'base', '2026-03-01 12:00:00');
    INSERT INTO "ModelFieldMetadata" (id, model_id, name, technical_model_name, field_description, field_type, state, translate, on_delete)
    VALUES (4, 3, 'name', 'res.partner', '{"en_US":"Name"}', 'char', 'base', 'standard', 'set null');
    INSERT INTO "ModelFieldSelection" (id, field_id, value, name) VALUES (5, 4, 'a', '{"en_US":"A"}');
    INSERT INTO "UnitOfMeasure" (id, name, relative_factor) VALUES (1, '{"en_US":"Units"}', 1);
    INSERT INTO "ProductTemplate" (id, name, type, service_tracking, uom_id, base_unit_count, created_at)
    VALUES (6, '{"en_US":"Product"}', 'consu', 'sale_project_custom', 1, 1, '2026-03-01 23:30:00');
    INSERT INTO "ProductVariant" (id, template_id, base_unit_count) VALUES (8, 6, 1);
    INSERT INTO "ProductUnit" (id, variant_id, unit_id, barcode) VALUES (9, 8, 1, 'BC-9');
    INSERT INTO "ProductAttribute" (id, name, create_variant, display_type)
    VALUES (10, '{"en_US":"Color"}', 'no_variant', 'multi');
    INSERT INTO "ProductPricelist" (id, name, currency_id) VALUES (11, '{"en_US":"Public"}', 1);
    INSERT INTO "ProductPricelistItem" (id, pricelist_id, applied_on, base, compute_price, start_date, end_date)
    VALUES (12, 11, '3_global', 'list_price', 'fixed', '2026-03-01 08:00:00', '2026-03-31 17:45:00');
    INSERT INTO "Attachment" (id, name, attachment_type) VALUES (13, 'file', 'cloud_storage');
  `);
}

const tables = [
  'Currency',
  'ModelMetadata',
  'ModelFieldMetadata',
  'ModelFieldSelection',
  'UnitOfMeasure',
  'ProductTemplate',
  'ProductVariant',
  'ProductUnit',
  'ProductAttribute',
  'ProductPricelist',
  'ProductPricelistItem',
  'Attachment',
];

async function snapshot(client: Client) {
  const parts = tables.map(
    (name) =>
      `SELECT '${name}' AS table_name,
         (to_jsonb(record) - 'created_at' - 'updated_at' - 'start_date' - 'end_date')::text AS value
         FROM "${name}" AS record`,
  );
  return (await client.query(`${parts.join(' UNION ALL ')} ORDER BY 1, 2`)).rows;
}

test('technical/product migration preserves rows, reads naive timestamps as UTC and advances id counters', async () => {
  assertMigrationInventory();
  await withHistory('technical_product_upgrade', cutoff, async (client) => {
    await seed(client);
    const before = await snapshot(client);
    await client.query(await migrationSql(migration));
    expect(await snapshot(client)).toEqual(before);

    await client.query(`SET TIME ZONE 'Pacific/Auckland'`);
    expect(
      (
        await client.query(
          `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS created
           FROM "ProductTemplate" WHERE id = 6`,
        )
      ).rows,
    ).toEqual([{ created: '2026-03-01T23:30:00' }]);
    expect(
      (
        await client.query(
          `SELECT to_char(start_date AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS start,
                  to_char(end_date AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS finish
           FROM "ProductPricelistItem" WHERE id = 12`,
        )
      ).rows,
    ).toEqual([{ start: '2026-03-01T08:00:00', finish: '2026-03-31T17:45:00' }]);

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO "ProductTemplate" (name, type, service_tracking, uom_id, base_unit_count)
       VALUES ('{"en_US":"New"}', 'service', 'no', 1, 1) RETURNING id::text`,
    );
    expect(BigInt(inserted.rows[0]!.id)).toBeGreaterThan(6n);
  });
}, 30_000);

test.each([
  [
    'an unknown product type',
    `UPDATE "ProductTemplate" SET type = 'storable' WHERE id = 6`,
    /"ProductTemplate".type holds values outside/,
  ],
  [
    'an unknown field translation mode',
    `UPDATE "ModelFieldMetadata" SET translate = 'machine' WHERE id = 4`,
    /"ModelFieldMetadata".translate holds values outside/,
  ],
])(
  'technical/product migration fails loudly and changes nothing for %s',
  async (_label, bad, message) => {
    await withHistory('technical_product_reject', cutoff, async (client) => {
      await seed(client);
      await client.query(bad);
      const before = await snapshot(client);
      await expect(client.query(await migrationSql(migration))).rejects.toThrow(message);
      await client.query('ROLLBACK');
      expect(await snapshot(client)).toEqual(before);
      expect(
        (
          await client.query(
            `SELECT data_type FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = 'ProductTemplate' AND column_name = 'created_at'`,
          )
        ).rows,
      ).toEqual([{ data_type: 'timestamp without time zone' }]);
    });
  },
);
