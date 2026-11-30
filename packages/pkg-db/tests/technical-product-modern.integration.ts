import { expect, test } from 'bun:test';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

const identityTables = [
  'ModelMetadata',
  'ModelFieldMetadata',
  'ModelFieldSelection',
  'ModelInheritance',
  'ExternalIdentifier',
  'ConfigurationParameter',
  'Attachment',
  'ProductDocument',
  'UnitOfMeasure',
  'ProductCategory',
  'ProductBaseUnit',
  'ProductTag',
  'ProductTemplate',
  'ProductVariant',
  'ProductUnit',
  'ProductAttribute',
  'ProductAttributeValue',
  'ProductTemplateAttributeLine',
  'ProductTemplateAttributeValue',
  'ProductAttributeCustomValue',
  'ProductSupplierInfo',
  'ProductPricelist',
  'ProductPricelistItem',
  'ProductCombo',
  'ProductComboItem',
];

test('technical and product id columns are GENERATED ALWAYS AS IDENTITY', async () => {
  await inRolledBackTransaction(async (client) => {
    const rows = (
      await client.query<{ table_name: string; attidentity: string; has_default: boolean }>(
        `SELECT c.relname AS table_name, a.attidentity, a.atthasdef AS has_default
         FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
         WHERE c.relnamespace = current_schema()::regnamespace AND a.attname = 'id'
           AND c.relname = ANY($1) ORDER BY c.relname`,
        [identityTables],
      )
    ).rows;
    expect(rows.map((row) => row.table_name)).toEqual([...identityTables].sort());
    expect(rows.filter((row) => row.attidentity !== 'a' || row.has_default)).toEqual([]);
    expect(
      await sqlState(
        client,
        `INSERT INTO "ProductBaseUnit" (id, name) VALUES (990001, '{"en_US":"kg"}')`,
      ),
    ).toBe('428C9');
    expect(
      await sqlState(
        client,
        `INSERT INTO "ProductBaseUnit" (id, name) OVERRIDING SYSTEM VALUE VALUES (990001, '{"en_US":"kg"}')`,
      ),
    ).toBeNull();
  });
});

test('technical and product timestamps are timestamptz, including pricelist validity dates', async () => {
  await inRolledBackTransaction(async (client) => {
    const naive = (
      await client.query(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)
           AND column_name IN ('created_at', 'updated_at', 'start_date', 'end_date')
           AND data_type = 'timestamp without time zone'`,
        [identityTables],
      )
    ).rows;
    expect(naive).toEqual([]);
    await client.query(`SET LOCAL TIME ZONE 'America/New_York'`);
    await client.query(
      `INSERT INTO "ProductBaseUnit" (name, created_at) VALUES ('{"en_US":"tz"}', '2026-03-01T12:00:00Z')`,
    );
    const row = (
      await client.query<{ utc: string }>(
        `SELECT to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') AS utc
         FROM "ProductBaseUnit" WHERE name = '{"en_US":"tz"}'`,
      )
    ).rows[0];
    expect(row?.utc).toBe('2026-03-01T12:00:00');
  });
});

test('closed product and metadata selections reject unknown values', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(
      `INSERT INTO "UnitOfMeasure" (id, name, relative_factor) OVERRIDING SYSTEM VALUE VALUES (990001, '{"en_US":"u"}', 1)`,
    );
    const template = (type: string) =>
      `INSERT INTO "ProductTemplate" (name, type, service_tracking, uom_id, base_unit_count)
       VALUES ('{"en_US":"t"}', '${type}', 'no', 990001, 1)`;
    expect(await sqlState(client, template('storable'))).toBe('23514');
    expect(await sqlState(client, template('consu'))).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "ProductAttribute" (name, create_variant, display_type)
         VALUES ('{"en_US":"a"}', 'sometimes', 'radio')`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "ModelMetadata" (name, technical_name, "order", state)
         VALUES ('{"en_US":"m"}', 'x.m', 'id', 'custom')`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "ProductPricelistItem" (applied_on, base, compute_price)
         VALUES ('3_global', 'list_price', 'bogus')`,
      ),
    ).toBe('23514');
  });
});

test('open selections stay unconstrained', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(
      `INSERT INTO "UnitOfMeasure" (id, name, relative_factor) OVERRIDING SYSTEM VALUE VALUES (990001, '{"en_US":"u"}', 1)`,
    );
    expect(
      await sqlState(
        client,
        `INSERT INTO "ProductTemplate" (name, type, service_tracking, uom_id, base_unit_count)
         VALUES ('{"en_US":"t"}', 'consu', 'project_only', 990001, 1)`,
      ),
    ).toBeNull();
    expect(
      await sqlState(
        client,
        `INSERT INTO "Attachment" (name, attachment_type) VALUES ('a', 'cloud_storage')`,
      ),
    ).toBeNull();
  });
});

test('redundant indexes are dropped and missing foreign-key indexes exist', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = (
      await client.query<{ indexname: string }>(
        `SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()`,
      )
    ).rows.map((row) => row.indexname);
    for (const dropped of [
      'ModelFieldMetadata_technical_model_name_idx',
      'ModelFieldSelection_field_id_idx',
      'ProductTemplateAttributeValue_line_id_idx',
      'ProductUnit_barcode_idx',
    ]) {
      expect(names).not.toContain(dropped);
    }
    for (const kept of [
      'ModelFieldMetadata_technical_model_name_name_key',
      'ModelFieldSelection_field_id_value_key',
      'ProductTemplateAttributeValue_line_id_value_id_key',
      'ProductUnit_barcode_key',
      'ProductCategory_company_id_idx',
      'ProductTemplate_currency_id_idx',
    ]) {
      expect(names).toContain(kept);
    }
  });
});
