import { expect, test } from 'bun:test';
import { withHistory } from './modern-test-helpers';
import { migrationSql } from './migration-history';

const previousMigration = '20261128380000_base_stock_movement';
const conversionMigration = '20261128390000_product_default_extra_price_float';

test('default extra price converts populated product rows to double precision', async () => {
  await withHistory('product_default_extra_price_upgrade', previousMigration, async (client) => {
    await client.query(`
      INSERT INTO "ProductAttribute" (id, name, create_variant, display_type)
      OVERRIDING SYSTEM VALUE
      VALUES (1, '{"en_US":"Size"}', 'always', 'radio');
      INSERT INTO "ProductAttributeValue"
        (id, attribute_id, name, default_extra_price)
      OVERRIDING SYSTEM VALUE
      VALUES
        (1, 1, '{"en_US":"None"}', NULL),
        (2, 1, '{"en_US":"Free"}', 0),
        (3, 1, '{"en_US":"Discount"}', -1.25),
        (4, 1, '{"en_US":"Premium"}', 2.5);
    `);

    await client.query(await migrationSql(conversionMigration));

    const type = await client.query<{ type: string }>(
      `SELECT pg_typeof(default_extra_price)::text AS type
         FROM "ProductAttributeValue"
        WHERE id = 4`,
    );
    expect(type.rows[0]?.type).toBe('double precision');

    const values = await client.query<{ id: string; value: number | null }>(
      `SELECT id, default_extra_price AS value
         FROM "ProductAttributeValue"
        ORDER BY id`,
    );
    expect(values.rows).toEqual([
      { id: '1', value: null },
      { id: '2', value: 0 },
      { id: '3', value: -1.25 },
      { id: '4', value: 2.5 },
    ]);
  });
});
