import { expect, test } from 'bun:test';
import { Client } from 'pg';
import { testDatabaseUrl } from './test-database';
import { EXPECTED_MIGRATIONS, assertMigrationInventory } from './migration-history';

// Q4: pg_trgm is enabled by a base migration and the trigram indexes skipped in S2 to S8 are ported (S15 adds sale_order.name and S16 adds repair_order.name, S19 adds five product_template columns of website_sale, S22 adds account_move.l10n_hu_edi_transaction_code of l10n_hu_edi, S23 adds l10n_ar_afip_responsibility_type.name of l10n_ar, S24 adds myinvois_document.name of l10n_my_edi; tables with their exact Odoo names, the website_sale columns in the ProductTemplateWebsiteSale sidecar).
const pgTrgmMigrations = [
  't00_base__pg_trgm',
  't04_mail__trigram_indexes',
  't05_analytic__trigram_indexes',
  't08_account__trigram_indexes',
  't08_crm__trigram_indexes',
  't08_event__trigram_indexes',
  't08_hr__trigram_indexes',
  't08_project__trigram_indexes',
  't09_hr_recruitment__trigram_indexes',
  't09_purchase__trigram_indexes',
  't10_l10n_hu_edi__trigram_indexes',
  't10_sale__trigram_indexes',
  't11_l10n_ar__trigram_indexes',
  't11_l10n_my_edi__trigram_indexes',
  't12_repair__trigram_indexes',
  't12_website_sale__trigram_indexes',
];
// [table, index name, indexed expression]
const json = (column: string) => `(jsonb_path_query_array(${column}, '$.*')::text)`;
const expected: Array<[string, string, string]> = [
  ['ProductCategory', 'product_category_name_index', json('name')],
  ['ProductTemplate', 'product_template_name_index', json('name')],
  ['StockPicking', 'stock_picking_name_index', 'name'],
  ['StockPicking', 'stock_picking_origin_index', 'origin'],
  ['StockPackage', 'stock_package_name_index', 'name'],
  ['StockLot', 'stock_lot_name_index', 'name'],
  ['MailBlacklist', 'mail_blacklist_email_index', 'email'],
  ['MailCannedResponse', 'mail_canned_response_source_index', 'source'],
  ['AccountAnalyticAccount', 'account_analytic_account_name_index', json('name')],
  ['AccountAccount', 'account_account_name_index', json('name')],
  ['AccountMove', 'account_move_name_index', 'name'],
  ['AccountMove', 'account_move_ref_index', 'ref'],
  ['AccountMove', 'account_move_payment_reference_index', 'payment_reference'],
  ['AccountMoveLine', 'account_move_line_ref_index', 'ref'],
  ['AccountBankStatementLine', 'account_bank_statement_line_payment_ref_index', 'payment_ref'],
  ['CrmLead', 'crm_lead_name_index', 'name'],
  ['CrmLead', 'crm_lead_contact_name_index', 'contact_name'],
  ['CrmLead', 'crm_lead_partner_name_index', 'partner_name'],
  ['CrmLead', 'crm_lead_email_from_index', 'email_from'],
  ['CrmLead', 'crm_lead_email_normalized_index', 'email_normalized'],
  ['EventRegistration', 'event_registration_name_index', 'name'],
  ['HrJob', 'hr_job_name_index', json('name')],
  ['ProjectProject', 'project_project_name_index', json('name')],
  ['ProjectTask', 'project_task_name_index', 'name'],
  ['HrApplicant', 'hr_applicant_email_from_index', 'email_from'],
  ['HrApplicant', 'hr_applicant_email_normalized_index', 'email_normalized'],
  ['PurchaseOrder', 'purchase_order_name_index', 'name'],
  ['sale_order', 'sale_order_name_index', 'name'],
  ['repair_order', 'repair_order_name_index', 'name'],
  ['ProductTemplate', 'product_template_description_index', json('description')],
  ['ProductTemplate', 'product_template_description_sale_index', json('description_sale')],
  [
    'ProductTemplateWebsiteSale',
    'product_template_website_description_index',
    json('website_description'),
  ],
  [
    'ProductTemplateWebsiteSale',
    'product_template_description_ecommerce_index',
    json('description_ecommerce'),
  ],
  [
    'ProductTemplateWebsiteSale',
    'product_template_variants_default_code_index',
    'variants_default_code',
  ],
  [
    'AccountMoveL10nHuEdi',
    'account_move_l10n_hu_edi_transaction_code_index',
    'l10n_hu_edi_transaction_code',
  ],
  ['l10n_ar_afip_responsibility_type', 'l10n_ar_afip_responsibility_type_name_index', 'name'],
  ['myinvois_document', 'myinvois_document_name_index', 'name'],
];

async function indexes(client: Client) {
  const { rows } = await client.query<{ tablename: string; indexname: string; indexdef: string }>(
    `SELECT tablename, indexname, indexdef FROM pg_indexes
     WHERE schemaname = current_schema() AND indexdef LIKE '%gin_trgm_ops%'`,
  );
  return rows;
}

function expectAllIndexes(rows: Awaited<ReturnType<typeof indexes>>) {
  expect(rows.map((row) => row.indexname).sort()).toEqual(expected.map(([, name]) => name).sort());
  for (const [table, name, expression] of expected) {
    const row = rows.find((candidate) => candidate.indexname === name);
    expect(row?.tablename).toBe(table);
    expect(row?.indexdef).toContain('USING gin');
    expect(row?.indexdef).toContain(
      expression.startsWith('(') ? 'jsonb_path_query_array' : `(${expression} gin_trgm_ops)`,
    );
  }
}

test('pg_trgm migrations are pinned and ordered', () => {
  assertMigrationInventory();
  const positions = pgTrgmMigrations.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
});

test('the migrated database has 37 trigram indexes and the extension', async () => {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  await client.connect();
  try {
    const extension = await client.query(`SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm'`);
    expect(extension.rowCount).toBe(1);
    expect(expected).toHaveLength(37);
    expectAllIndexes(await indexes(client));
  } finally {
    await client.end();
  }
});

test('trigram indexes are usable for ilike on a plain and a translated column', async () => {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL enable_seqscan = off');
    const plain = await client.query(
      `EXPLAIN SELECT 1 FROM "MailBlacklist" WHERE email ILIKE '%example%'`,
    );
    expect(plain.rows.map((row) => row['QUERY PLAN']).join('\n')).toContain(
      'mail_blacklist_email_index',
    );
    const translated = await client.query(
      `EXPLAIN SELECT 1 FROM "ProductTemplate"
       WHERE (jsonb_path_query_array(name, '$.*')::text) ILIKE '%widget%'`,
    );
    expect(translated.rows.map((row) => row['QUERY PLAN']).join('\n')).toContain(
      'product_template_name_index',
    );
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    await client.end();
  }
});
