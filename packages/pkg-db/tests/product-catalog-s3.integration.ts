import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { seedBase, statesOf } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S3 (product catalog): the new tables come from the name map entries of the S3 storage map.
type Entry = { prismaModel: string; sourceMap: string; sidecarOf?: string; columns: string[] };
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s3 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-product-catalog-map.md',
);
const sidecars = s3.filter((entry) => entry.sidecarOf).map((entry) => entry.prismaModel);
const ownTables = s3.filter((entry) => !entry.sidecarOf);
const idTables = ownTables.filter((e) => e.columns.includes('id')).map((e) => e.prismaModel);
const linkTables = ownTables.filter((e) => !e.columns.includes('id')).map((e) => e.prismaModel);

// Columns the S3 addons declare on tables that already exist, stored under another physical name.
// [Odoo table, Odoo column, Prisma table, physical column]
const renamed: [string, string, string, string][] = [
  ['uom_uom', 'relative_uom_id', 'UnitOfMeasure', 'relative_unit_id'],
  [
    'product_attribute_custom_value',
    'custom_product_template_attribute_value_id',
    'ProductAttributeCustomValue',
    'attribute_value_id',
  ],
  ['product_combo_item', 'product_id', 'ProductComboItem', 'variant_id'],
  ['product_document', 'ir_attachment_id', 'ProductDocument', 'attachment_id'],
  ['product_pricelist_item', 'categ_id', 'ProductPricelistItem', 'category_id'],
  ['product_pricelist_item', 'date_end', 'ProductPricelistItem', 'end_date'],
  ['product_pricelist_item', 'date_start', 'ProductPricelistItem', 'start_date'],
  ['product_pricelist_item', 'product_id', 'ProductPricelistItem', 'variant_id'],
  ['product_pricelist_item', 'product_tmpl_id', 'ProductPricelistItem', 'template_id'],
  ['product_pricelist_item', 'uom_id', 'ProductPricelistItem', 'unit_id'],
  ['product_product', 'lst_price', 'ProductVariant', 'list_price'],
  ['product_product', 'product_tmpl_id', 'ProductVariant', 'template_id'],
  ['product_product', 'qty_available', 'ProductVariant', 'qty_available_by_company'],
  ['product_product', 'standard_price', 'ProductVariant', 'standard_price_by_company'],
  ['product_supplierinfo', 'date_end', 'ProductSupplierInfo', 'end_date'],
  ['product_supplierinfo', 'date_start', 'ProductSupplierInfo', 'start_date'],
  ['product_supplierinfo', 'min_qty', 'ProductSupplierInfo', 'min_quantity'],
  ['product_supplierinfo', 'product_id', 'ProductSupplierInfo', 'variant_id'],
  ['product_supplierinfo', 'product_tmpl_id', 'ProductSupplierInfo', 'template_id'],
  ['product_supplierinfo', 'uom_id', 'ProductSupplierInfo', 'unit_id'],
  [
    'product_template_attribute_line',
    'product_tmpl_id',
    'ProductTemplateAttributeLine',
    'template_id',
  ],
  [
    'product_template_attribute_value',
    'attribute_line_id',
    'ProductTemplateAttributeValue',
    'line_id',
  ],
  [
    'product_template_attribute_value',
    'product_attribute_value_id',
    'ProductTemplateAttributeValue',
    'value_id',
  ],
  [
    'product_template_attribute_value',
    'product_tmpl_id',
    'ProductTemplateAttributeValue',
    'template_id',
  ],
  ['product_template_attribute_value', 'ptav_active', 'ProductTemplateAttributeValue', 'active'],
  ['product_uom', 'product_id', 'ProductUnit', 'variant_id'],
  ['product_uom', 'uom_id', 'ProductUnit', 'unit_id'],
  ['res_partner', 'specific_property_product_pricelist', 'PartnerProductPricelist', 'pricelist_id'],
];

test('slice S3 table counts match the storage map', () => {
  expect(idTables.sort()).toEqual(['BarcodeNomenclature', 'BarcodeRule']);
  expect(linkTables.sort()).toEqual(['ProductAttributeTemplate', 'ProductVariantUnit']);
  expect(sidecars.sort()).toEqual(['BarcodeNomenclatureGs1', 'BarcodeRuleGs1', 'CompanyBarcodes']);
});

test('slice S3 tables exist, ids are identity and no timestamp is naive', async () => {
  await inRolledBackTransaction(async (client) => {
    const all = [...idTables, ...linkTables, ...sidecars];
    const found = (
      await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [all],
      )
    ).rows.map((row) => row.table_name);
    expect(found.sort()).toEqual([...all].sort());
    const identity = (
      await client.query<{ table_name: string; attidentity: string; has_default: boolean }>(
        `SELECT c.relname AS table_name, a.attidentity, a.atthasdef AS has_default
         FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
         WHERE c.relnamespace = current_schema()::regnamespace AND a.attname = 'id'
           AND c.relname = ANY($1) ORDER BY c.relname`,
        [idTables],
      )
    ).rows;
    expect(identity.map((row) => row.table_name)).toEqual([...idTables].sort());
    expect(identity.filter((row) => row.attidentity !== 'a' || row.has_default)).toEqual([]);
    const naive = (
      await client.query(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)
           AND data_type = 'timestamp without time zone'`,
        [all],
      )
    ).rows;
    expect(naive).toEqual([]);
  });
});

test('columns the S3 addons declare on existing tables are stored under another name', async () => {
  expect(renamed.length).toBe(28);
  await inRolledBackTransaction(async (client) => {
    const rows = (
      await client.query<{ table_name: string; column_name: string }>(
        `SELECT table_name, column_name FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [[...new Set(renamed.map((r) => r[2]))]],
      )
    ).rows.map((row) => `${row.table_name}.${row.column_name}`);
    expect(renamed.map((r) => `${r[2]}.${r[3]}`).filter((key) => !rows.includes(key))).toEqual([]);
  });
});

async function seedCatalog(client: Parameters<typeof seedBase>[0]) {
  await seedBase(client);
  await client.query(`
    INSERT INTO "UnitOfMeasure" (id, name, relative_factor) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Units"}', 1);
    INSERT INTO "ProductTemplate" (id, name, type, service_tracking, uom_id, base_unit_count) OVERRIDING SYSTEM VALUE
      VALUES (1, '{"en_US":"Product"}', 'consu', 'no', 1, 1);
    INSERT INTO "ProductVariant" (id, template_id, base_unit_count) OVERRIDING SYSTEM VALUE VALUES (1, 1, 1);
    INSERT INTO "ProductAttribute" (id, name, create_variant, display_type) OVERRIDING SYSTEM VALUE
      VALUES (1, '{"en_US":"Size"}', 'always', 'radio');
    INSERT INTO "BarcodeNomenclature" (id, name, upc_ean_conv) OVERRIDING SYSTEM VALUE VALUES (1, 'Default', 'always');
    INSERT INTO "BarcodeRule" (id, barcode_nomenclature_id, name, encoding, type, pattern, alias)
      OVERRIDING SYSTEM VALUE VALUES (1, 1, 'Product', 'any', 'product', '.*', '0');
  `);
}

test('barcode nomenclature selections are closed and the GS1 content type is constrained', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedCatalog(client);
    const rejected = [
      `INSERT INTO "BarcodeNomenclature" (name, upc_ean_conv) VALUES ('n', 'sometimes')`,
      `INSERT INTO "BarcodeNomenclature" (name) VALUES ('n')`,
      `INSERT INTO "BarcodeRuleGs1" (barcode_rule_id, gs1_content_type) VALUES (1, 'number')`,
    ];
    expect((await statesOf(client, rejected)).map(([, state]) => state)).toEqual([
      '23514',
      '23502',
      '23514',
    ]);
    const accepted = [
      `INSERT INTO "BarcodeNomenclature" (name, upc_ean_conv) VALUES ('n', 'none')`,
      `INSERT INTO "BarcodeNomenclature" (name, upc_ean_conv) VALUES ('n2', 'ean2upc')`,
      `INSERT INTO "BarcodeNomenclature" (name, upc_ean_conv) VALUES ('n3', 'upc2ean')`,
      `INSERT INTO "BarcodeRuleGs1" (barcode_rule_id, gs1_content_type, associated_uom_id) VALUES (1, 'measure', 1)`,
      `INSERT INTO "BarcodeNomenclatureGs1" (barcode_nomenclature_id, is_gs1_nomenclature) VALUES (1, true)`,
      `INSERT INTO "CompanyBarcodes" (company_id, nomenclature_id) VALUES (1, 1)`,
    ];
    expect((await statesOf(client, accepted)).map(([, state]) => state)).toEqual(
      accepted.map(() => null),
    );
    expect(
      await sqlState(client, `INSERT INTO "BarcodeRuleGs1" (barcode_rule_id) VALUES (1)`),
    ).toBe('23505');
  });
});

test('barcode foreign keys follow the Odoo ondelete rules', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedCatalog(client);
    await client.query(`
      INSERT INTO "UnitOfMeasure" (id, name, relative_factor) OVERRIDING SYSTEM VALUE VALUES (2, '{"en_US":"Kg"}', 1);
      INSERT INTO "BarcodeRuleGs1" (barcode_rule_id, gs1_content_type, associated_uom_id) VALUES (1, 'measure', 2);
      INSERT INTO "BarcodeNomenclatureGs1" (barcode_nomenclature_id, is_gs1_nomenclature) VALUES (1, true);
      INSERT INTO "CompanyBarcodes" (company_id, nomenclature_id) VALUES (1, 1);
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (3, 'Other');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (3, 'Other', 3, 1);
      INSERT INTO "CompanyBarcodes" (company_id) VALUES (3);
    `);
    // Unit removal clears the GS1 unit (set null); the sidecar row stays.
    await client.query(`DELETE FROM "UnitOfMeasure" WHERE id = 2`);
    expect((await client.query(`SELECT associated_uom_id FROM "BarcodeRuleGs1"`)).rows[0]).toEqual({
      associated_uom_id: null,
    });
    // Company removal takes its sidecar row with it.
    await client.query(`DELETE FROM "Company" WHERE id = 3`);
    expect(
      (await client.query(`SELECT count(*)::int AS n FROM "CompanyBarcodes" WHERE company_id = 3`))
        .rows[0],
    ).toEqual({ n: 0 });
    // Nomenclature removal: rules and company link are set null, the GS1 sidecar goes with it.
    await client.query(`DELETE FROM "BarcodeNomenclature" WHERE id = 1`);
    expect(
      (await client.query(`SELECT barcode_nomenclature_id FROM "BarcodeRule" WHERE id = 1`))
        .rows[0],
    ).toEqual({ barcode_nomenclature_id: null });
    expect((await client.query(`SELECT nomenclature_id FROM "CompanyBarcodes"`)).rows[0]).toEqual({
      nomenclature_id: null,
    });
    expect(
      (await client.query(`SELECT count(*)::int AS n FROM "BarcodeNomenclatureGs1"`)).rows[0],
    ).toEqual({ n: 0 });
    // Rule removal takes the rule sidecar with it.
    await client.query(`DELETE FROM "BarcodeRule" WHERE id = 1`);
    expect((await client.query(`SELECT count(*)::int AS n FROM "BarcodeRuleGs1"`)).rows[0]).toEqual(
      { n: 0 },
    );
  });
});

test('attribute-template and variant-unit link tables are keyed and cascade', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedCatalog(client);
    await client.query(`
      INSERT INTO "ProductAttributeTemplate" (product_attribute_id, product_template_id) VALUES (1, 1);
      INSERT INTO "ProductVariantUnit" (product_product_id, uom_uom_id) VALUES (1, 1);
    `);
    expect(
      await sqlState(
        client,
        `INSERT INTO "ProductAttributeTemplate" (product_attribute_id, product_template_id) VALUES (1, 1)`,
      ),
    ).toBe('23505');
    expect(
      await sqlState(
        client,
        `INSERT INTO "ProductVariantUnit" (product_product_id, uom_uom_id) VALUES (1, 1)`,
      ),
    ).toBe('23505');
    expect(
      await sqlState(
        client,
        `INSERT INTO "ProductVariantUnit" (product_product_id, uom_uom_id) VALUES (1, 99)`,
      ),
    ).toBe('23503');
    await client.query(`DELETE FROM "ProductAttribute" WHERE id = 1`);
    await client.query(`DELETE FROM "ProductVariant" WHERE id = 1`);
    expect(
      (await client.query(`SELECT count(*)::int AS n FROM "ProductAttributeTemplate"`)).rows[0],
    ).toEqual({ n: 0 });
    expect(
      (await client.query(`SELECT count(*)::int AS n FROM "ProductVariantUnit"`)).rows[0],
    ).toEqual({ n: 0 });
  });
});
