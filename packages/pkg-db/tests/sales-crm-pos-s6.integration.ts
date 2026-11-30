import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { seedBase } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S6 (sales, CRM, point of sale): the ported tables come from the name map entries of the S6 storage map.
type Entry = { prismaModel: string; sourceMap: string; sidecarOf?: string; columns: string[] };
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s6 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-sales-crm-pos-map.md',
);
const sidecars = s6.filter((entry) => entry.sidecarOf).map((entry) => entry.prismaModel);
const ownTables = s6.filter((entry) => !entry.sidecarOf);
const idTables = ownTables.filter((e) => e.columns.includes('id')).map((e) => e.prismaModel);
const linkTables = ownTables.filter((e) => !e.columns.includes('id')).map((e) => e.prismaModel);

// Odoo tables that stay unported: tier 10 and above addons (migration directory names sort as text), the join table
// of the blocked fiscal position configuration and the join table whose foreign key would point at the blocked
// `account_tax`. They are listed and checked as absent.
const pascal = (name: string) =>
  name
    .split(/[._]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
const deferred = [
  'account_tax_sale_order_line_rel',
  'account_tax_sale_order_template_line_rel',
  'crm_iap_lead_helpers',
  'crm_iap_lead_industry',
  'crm_iap_lead_industry_crm_iap_lead_mining_request_rel',
  'crm_iap_lead_industry_division',
  'crm_iap_lead_mining_request',
  'crm_iap_lead_mining_request_crm_tag_rel',
  'crm_iap_lead_mining_request_res_country_rel',
  'crm_iap_lead_mining_request_res_country_state_rel',
  'crm_iap_lead_role',
  'crm_iap_lead_seniority',
  'crm_team_sale_order_template_rel',
  'customer_product_reference',
  'delivery_carrier',
  'delivery_carrier_country_rel',
  'delivery_carrier_state_rel',
  'delivery_price_rule',
  'delivery_zip_prefix',
  'delivery_zip_prefix_rel',
  'header_footer_quotation_template_rel',
  'loyalty_card_sale_order_rel',
  'loyalty_program_pos_config_rel',
  'loyalty_rule_sale_order_rel',
  'payment_provider_pos_payment_method_rel',
  'pos_config_restaurant_floor_rel',
  'pos_course',
  'pos_pack_operation_lot',
  'product_document_sale_pdf_form_field_rel',
  'product_optional_rel',
  'product_tag_delivery_carrier_excluded_rel',
  'product_tag_delivery_carrier_must_have_rel',
  'product_template_attribute_value_sale_order_line_rel',
  'product_template_attribute_value_sale_order_template_line_rel',
  'quotation_document',
  'quotation_document_sale_order_rel',
  'quotation_document_sale_pdf_form_field_rel',
  'repair_order',
  'repair_order_repair_tags_rel',
  'repair_service_line',
  'repair_tags',
  'res_partner_grade',
  'restaurant_floor',
  'restaurant_order_course',
  'restaurant_table',
  'return_reason',
  'sale_order',
  'sale_order_coupon_points',
  'sale_order_line',
  'sale_order_line_accrual_move_rel',
  'sale_order_line_invoice_rel',
  'sale_order_line_product_document_rel',
  'sale_order_line_stock_route_rel',
  'sale_order_tag_rel',
  'sale_order_template',
  'sale_order_template_line',
  'sale_order_transaction_rel',
  'sale_pdf_form_field',
  'stock_reference_pos_order_rel',
  'stock_reference_repair_rel',
  'stock_reference_sale_rel',
  'stock_route_shipping',
  'transaction_lipa_na_mpesa',
];
const blocked = ['account_fiscal_position_pos_config_rel'];
const fkDependents = ['account_tax_pos_order_line_rel'];

test('slice S6 table counts match the storage map', () => {
  expect(idTables.length).toBe(34);
  expect(linkTables.length).toBe(35);
  expect(sidecars.length).toBe(23);
  expect(deferred.length + blocked.length + fkDependents.length).toBe(65);
});

test('slice S6 tables exist, ids are identity and no timestamp is naive', async () => {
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

test('deferred, blocked and FK-dependent tables, and columns that point at the tax tables, are not created', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = [...deferred, ...blocked, ...fkDependents].flatMap((t) => [t, pascal(t)]);
    const found = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = ANY($1)`,
      [names],
    );
    expect(found.rows).toEqual([]);
    const columns = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND ((table_name = 'PosConfig' AND column_name = 'default_fiscal_position_id')
           OR (table_name IN ('PosOrder', 'PosPreset') AND column_name = 'fiscal_position_id'))`,
    );
    expect(columns.rows).toEqual([]);
  });
});

test('the CHECK constraints copied from Odoo and the closed selection CHECKs exist', async () => {
  await inRolledBackTransaction(async (client) => {
    const expected = [
      'crm_lead__check_probability',
      'crm_recurring_plan__check_number_of_months',
      'im_livechat_channel__max_sessions_mode_greater_than_zero',
      'im_livechat_member_history__partner_or_guest_check',
      'loyalty_history__issued_and_used_positive',
      'loyalty_history__issued_or_used',
      'loyalty_program__check_expire_after',
      'loyalty_program__check_max_usage',
      'loyalty_reward__discount_positive',
      'loyalty_reward__product_qty_positive',
      'loyalty_reward__required_points_positive',
      'loyalty_rule__reward_point_amount_positive',
    ];
    const found = (
      await client.query<{ conname: string }>(
        `SELECT conname FROM pg_constraint WHERE contype = 'c' AND conname = ANY($1) ORDER BY conname`,
        [expected],
      )
    ).rows.map((row) => row.conname);
    expect(found).toEqual([...expected].sort());
    const selections = [
      'CrmLead_type_check',
      'PosOrder_state_check',
      'PosSession_state_check',
      'LoyaltyProgram_program_type_check',
    ];
    const foundSelections = (
      await client.query<{ conname: string }>(
        `SELECT conname FROM pg_constraint WHERE contype = 'c' AND conname = ANY($1) ORDER BY conname`,
        [selections],
      )
    ).rows.map((row) => row.conname);
    expect(foundSelections).toEqual([...selections].sort());
  });
});

test('unique keys and CHECKs of the new tables hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`
      INSERT INTO "PosNote" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'Allergy');
      INSERT INTO "ImLivechatExpertise" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Sales"}');
      INSERT INTO "LoyaltyProgram" (id, applies_on, currency_id, name, program_type)
        OVERRIDING SYSTEM VALUE VALUES (1, 'current', 1, '{"en_US":"Loyalty"}', 'loyalty');
      INSERT INTO "LoyaltyCard" (id, code, program_id) OVERRIDING SYSTEM VALUE VALUES (1, 'CARD-1', 1);
    `);
    const state = (sql: string) => sqlState(client, sql);
    expect(await state(`INSERT INTO "PosNote" (name) VALUES ('Allergy')`)).toBe('23505');
    expect(await state(`INSERT INTO "LoyaltyCard" (code, program_id) VALUES ('CARD-1', 1)`)).toBe(
      '23505',
    );
    expect(
      await state(`INSERT INTO "CrmLead" (name, type, probability) VALUES ('Lead', 'lead', 101)`),
    ).toBe('23514');
    expect(await state(`INSERT INTO "CrmLead" (name, type) VALUES ('Lead', 'not-a-type')`)).toBe(
      '23514',
    );
    expect(
      await state(
        `INSERT INTO "LoyaltyHistory" (card_id, description, points_changed_date, issued, used)
         VALUES (1, 'both', now(), 1, 1)`,
      ),
    ).toBe('23514');
  });
});

test('sidecars follow their owner and foreign keys follow the Odoo ondelete rules', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (3, 'Other');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (3, 'Other', 3, 1);
      INSERT INTO "CompanyPointOfSale" (company_id, point_of_sale_ticket_portal_url_display_mode) VALUES (3, 'qr_code');
    `);
    await client.query(`DELETE FROM "Company" WHERE id = 3`);
    expect(
      (await client.query(`SELECT count(*)::int AS n FROM "CompanyPointOfSale"`)).rows[0],
    ).toEqual({ n: 0 });
    await client.query(`
      INSERT INTO "LoyaltyProgram" (id, applies_on, currency_id, name, program_type)
        OVERRIDING SYSTEM VALUE VALUES (1, 'current', 1, '{"en_US":"Loyalty"}', 'loyalty');
      INSERT INTO "LoyaltyCard" (id, code, program_id) OVERRIDING SYSTEM VALUE VALUES (1, 'CARD-1', 1);
    `);
    // Odoo: loyalty.card.program_id is ondelete restrict, so a program with cards cannot be removed.
    expect(await sqlState(client, `DELETE FROM "LoyaltyProgram" WHERE id = 1`)).toBe('23001');
  });
});
