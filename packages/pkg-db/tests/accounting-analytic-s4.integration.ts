import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { seedBase, statesOf } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S4 (accounting and analytic): the ported tables come from the name map entries of the S4 storage map.
type Entry = { prismaModel: string; sourceMap: string; sidecarOf?: string; columns: string[] };
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s4 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-accounting-analytic-map.md',
);
const sidecars = s4.filter((entry) => entry.sidecarOf).map((entry) => entry.prismaModel);
const ownTables = s4.filter((entry) => !entry.sidecarOf);
const idTables = ownTables.filter((e) => e.columns.includes('id')).map((e) => e.prismaModel);
const linkTables = ownTables.filter((e) => !e.columns.includes('id')).map((e) => e.prismaModel);

// Odoo tables that stay unported: the tax configuration rule is not known, so the tables, the join
// tables that would point at them, and the deferred tier 10 addon are listed and checked as absent.
const _pascal = (name: string) =>
  name
    .split(/[._]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
const taxBlocked = [
  'account_tax',
  'account_tax_group',
  'account_fiscal_position',
  'account_fiscal_position_account',
  'account_tax_repartition_line',
  'account_account_tag_account_tax_repartition_line_rel',
  'account_account_tax_default_rel',
  'account_fiscal_position_account_tax_rel',
  'account_fiscal_position_res_country_state_rel',
  'account_tax_alternatives',
  'account_tax_filiation_rel',
];
const fkDependents = [
  'account_move_line_account_tax_rel',
  'account_reconcile_model_line_account_tax_rel',
  'product_taxes_rel',
  'product_supplier_taxes_rel',
];
// The tier 10 `account_peppol` tables are ported by slice S14 (purchase-mrp-stock-accounting-s14.integration.ts).
const deferred: string[] = [];

test('slice S4 table counts match the storage map', () => {
  expect(idTables.length).toBe(34);
  expect(linkTables.length).toBe(18);
  expect(sidecars.length).toBe(24);
  expect(taxBlocked.length + fkDependents.length).toBe(15);
});

test('slice S4 tables exist, ids are identity and no timestamp is naive', async () => {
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

test('tax tables deferred by S4 now exist; move tax columns stay absent', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = [...taxBlocked, ...fkDependents, ...deferred];
    const found = (
      await client.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [names],
      )
    ).rows.map((row) => row.table_name);
    expect(found.sort()).toEqual([...names].sort());
    // Columns that would point at a tax table from the move itself are still not ported.
    const columns = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND ((table_name = 'AccountMove' AND column_name = 'fiscal_position_id')
           OR (table_name = 'AccountMoveLine' AND column_name IN ('tax_line_id', 'group_tax_id', 'tax_repartition_line_id', 'tax_group_id')))`,
    );
    expect(
      columns.rows
        .map(
          (row: { table_name: string; column_name: string }) =>
            `${row.table_name}.${row.column_name}`,
        )
        .sort(),
    ).toEqual([
      'AccountMove.fiscal_position_id',
      'AccountMoveLine.group_tax_id',
      'AccountMoveLine.tax_group_id',
      'AccountMoveLine.tax_line_id',
      'AccountMoveLine.tax_repartition_line_id',
    ]);
  });
});

async function seedAccounting(client: Parameters<typeof seedBase>[0]) {
  await seedBase(client);
  await client.query(`
    INSERT INTO "AccountJournal" (id, company_id, name, code, type, invoice_reference_type, invoice_reference_model)
      OVERRIDING SYSTEM VALUE VALUES (1, 1, '{"en_US":"Sales"}', 'INV', 'sale', 'invoice', 'odoo');
    INSERT INTO "AccountAccount" (id, name, account_type) OVERRIDING SYSTEM VALUE
      VALUES (1, '{"en_US":"Receivable"}', 'asset_receivable'), (2, '{"en_US":"Income"}', 'income');
    INSERT INTO "AccountMove" (id, journal_id, currency_id, date, auto_post, move_type, review_state, state)
      OVERRIDING SYSTEM VALUE VALUES (1, 1, 1, '2026-01-01', 'no', 'entry', 'todo', 'draft');
  `);
}

// Builds an AccountMoveLine insert; `extra` is "columns|values" appended to the required ones.
const line = (id: number, display: string, extra = '') => {
  const [columns, values] = extra ? extra.split('|') : ['', ''];
  return `INSERT INTO "AccountMoveLine" (id, currency_id, move_id, display_type${columns ? `, ${columns}` : ''})
     OVERRIDING SYSTEM VALUE VALUES (${id}, 1, 1, '${display}'${values ? `, ${values}` : ''})`;
};

test('journal and move selections are closed and the move line balance checks hold', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedAccounting(client);
    const rejected = [
      `INSERT INTO "AccountJournal" (company_id, name, code, type, invoice_reference_type, invoice_reference_model)
         VALUES (1, '{"en_US":"X"}', 'X', 'sales', 'invoice', 'odoo')`,
      `INSERT INTO "AccountMove" (journal_id, currency_id, date, auto_post, move_type, review_state, state)
         VALUES (1, 1, '2026-01-01', 'no', 'invoice', 'todo', 'draft')`,
      line(10, 'product', 'debit, credit, account_id|5, 5, 1'),
      line(11, 'product', 'amount_currency|0'),
      line(12, 'line_note', 'debit|1'),
      line(13, 'product', 'balance, amount_currency, account_id|5, -5, 1'),
    ];
    expect((await statesOf(client, rejected)).map(([, state]) => state)).toEqual([
      '23514',
      '23514',
      '23514',
      '23514',
      '23514',
      '23514',
    ]);
    const accepted = [
      line(20, 'product', 'debit, balance, amount_currency, account_id|5, 5, 5, 1'),
      line(21, 'product', 'credit, balance, amount_currency, account_id|5, -5, -5, 2'),
      line(22, 'line_section'),
    ];
    expect((await statesOf(client, accepted)).map(([, state]) => state)).toEqual([
      null,
      null,
      null,
    ]);
  });
});

test('journal code, posted move name and payment amount are constrained', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedAccounting(client);
    const state = (sql: string) => sqlState(client, sql);
    expect(
      await state(`INSERT INTO "AccountJournal" (company_id, name, code, type, invoice_reference_type, invoice_reference_model)
        VALUES (1, '{"en_US":"Dup"}', 'INV', 'sale', 'invoice', 'odoo')`),
    ).toBe('23505');
    await client.query(`UPDATE "AccountMove" SET name = 'INV/1', state = 'posted' WHERE id = 1`);
    const move = (id: number, name: string, st: string) =>
      `INSERT INTO "AccountMove" (id, journal_id, currency_id, date, auto_post, move_type, review_state, state, name)
         OVERRIDING SYSTEM VALUE VALUES (${id}, 1, 1, '2026-01-01', 'no', 'entry', 'todo', '${st}', '${name}')`;
    expect(await state(move(2, 'INV/1', 'posted'))).toBe('23505');
    expect(await state(move(3, 'INV/1', 'draft'))).toBeNull();
    expect(await state(move(4, '/', 'posted'))).toBeNull();
    const payment = (amount: string) =>
      `INSERT INTO "AccountPayment" (company_id, date, journal_id, partner_type, payment_type, state, amount)
         VALUES (1, '2026-01-01', 1, 'customer', 'inbound', 'draft', ${amount})`;
    expect(await state(payment('-1'))).toBe('23514');
    expect(await state(payment('0'))).toBeNull();
  });
});

test('report expression, column and line keys are unique and the domain engine needs a subformula', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`
      INSERT INTO "AccountReport" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"R"}');
      INSERT INTO "AccountReportLine" (id, name, report_id, hierarchy_level, code)
        OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"L"}', 1, 0, 'L1');
    `);
    const expr = (engine: string, sub: string, label: string) =>
      `INSERT INTO "AccountReportExpression" (report_line_id, date_scope, engine, formula, label${sub ? ', subformula' : ''})
         VALUES (1, 'strict_range', '${engine}', 'x', '${label}'${sub ? `, '${sub}'` : ''})`;
    expect(await sqlState(client, expr('domain', '', 'a'))).toBe('23514');
    expect(await sqlState(client, expr('domain', 'sum', 'a'))).toBeNull();
    expect(await sqlState(client, expr('aggregation', '', 'a'))).toBe('23505');
    expect(await sqlState(client, expr('weird', '', 'b'))).toBe('23514');
    expect(
      await sqlState(
        client,
        `INSERT INTO "AccountReportLine" (name, report_id, hierarchy_level, code) VALUES ('{"en_US":"M"}', 1, 0, 'L1')`,
      ),
    ).toBe('23505');
    // The Odoo column name filter_hide_0_lines is stored unchanged (see docs/DIFF.md, slice S11).
    expect(
      await sqlState(
        client,
        `UPDATE "AccountReport" SET filter_hide_0_lines = 'sometimes' WHERE id = 1`,
      ),
    ).toBe('23514');
    expect(
      await sqlState(
        client,
        `UPDATE "AccountReport" SET filter_hide_0_lines = 'never' WHERE id = 1`,
      ),
    ).toBeNull();
  });
});

test('foreign keys follow the Odoo ondelete rules and link tables cascade', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedAccounting(client);
    await client.query(`
      INSERT INTO "AccountMoveLine" (id, currency_id, move_id, display_type, account_id) OVERRIDING SYSTEM VALUE
        VALUES (1, 1, 1, 'product', 1);
      INSERT INTO "AccountAccountTag" (id, name, applicability) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"T"}', 'accounts');
      INSERT INTO "AccountAccountTagLink" (account_account_id, account_account_tag_id) VALUES (1, 1);
      INSERT INTO "AccountMoveLineTag" (account_move_line_id, account_account_tag_id) VALUES (1, 1);
      INSERT INTO "AccountMoveAdjustingEntry" (move_id, adjusting_entry_move_id) VALUES (1, 1);
    `);
    expect(
      await sqlState(
        client,
        `INSERT INTO "AccountAccountTagLink" (account_account_id, account_account_tag_id) VALUES (1, 1)`,
      ),
    ).toBe('23505');
    // An account in use by a line cannot be removed (restrict violation).
    expect(await sqlState(client, `DELETE FROM "AccountAccount" WHERE id = 1`)).toBe('23001');
    // Removing the tag removes its links, not the line.
    await client.query(`DELETE FROM "AccountAccountTag" WHERE id = 1`);
    const links = await client.query(
      `SELECT (SELECT count(*) FROM "AccountAccountTagLink")::int AS a, (SELECT count(*) FROM "AccountMoveLineTag")::int AS b`,
    );
    expect(links.rows[0]).toEqual({ a: 0, b: 0 });
    // Removing the move removes its lines and adjusting-entry rows.
    await client.query(`DELETE FROM "AccountMove" WHERE id = 1`);
    const left = await client.query(
      `SELECT (SELECT count(*) FROM "AccountMoveLine")::int AS lines, (SELECT count(*) FROM "AccountMoveAdjustingEntry")::int AS adj`,
    );
    expect(left.rows[0]).toEqual({ lines: 0, adj: 0 });
  });
});

test('company sidecars follow the company and the analytic plan tables are keyed', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedAccounting(client);
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (3, 'Other');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (3, 'Other', 3, 1);
      INSERT INTO "AccountAnalyticPlan" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Plan"}');
      INSERT INTO "AccountAnalyticAccount" (id, name, plan_id) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"A"}', 1);
    `);
    expect(
      await sqlState(client, `INSERT INTO "CompanyAccountCheckPrinting" (company_id) VALUES (3)`),
    ).toBeNull();
    await client.query(`DELETE FROM "Company" WHERE id = 3`);
    expect(
      (await client.query(`SELECT count(*)::int AS n FROM "CompanyAccountCheckPrinting"`)).rows[0],
    ).toEqual({ n: 0 });
    expect(await sqlState(client, `DELETE FROM "AccountAnalyticPlan" WHERE id = 1`)).toBe('23001');
    expect(
      await sqlState(
        client,
        `INSERT INTO "AccountAnalyticApplicability" (analytic_plan_id, applicability, business_domain) VALUES (1, 'always', 'general')`,
      ),
    ).toBe('23514');
  });
});
