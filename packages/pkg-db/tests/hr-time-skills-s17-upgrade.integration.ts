import { expect, test } from 'bun:test';
import type { Client } from 'pg';
import { withHistory } from './modern-test-helpers';
import { EXPECTED_MIGRATIONS, assertMigrationInventory, migrationSql } from './migration-history';

// Slice S17 migrations (tiers 10, 11 and 14) replay on top of the pinned history, every tier 0 to 9 migration and the earlier tier 10+ migrations (S14, S15, S16), and keep existing rows unchanged.
const cutoff = '20261128440000_modern_stock';
const addonMigrations = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t0\d_/.test(name) &&
    !name.endsWith('__odoo_column_names') &&
    !name.endsWith('__z_secret_ciphertext'), // Q2 checks replay in secret-ciphertext.integration.ts
);

const s17Migrations = [
  't10_hr_attendance__attendance',
  't10_hr_holidays__time_off',
  't10_hr_recruitment_skills__applicant_skills',
  't10_hr_recruitment_survey__survey_sidecars',
  't10_hr_skills_event__event_sidecars',
  't10_hr_skills_survey__survey_sidecars',
  't11_hr_holidays_attendance__attendance_sidecars',
  't11_hr_presence__presence_sidecars',
  't11_project_timesheet_holidays__timesheet_sidecars',
  't14_sale_timesheet__timesheet_billing',
];
// Migrations of tier 10 and above that other slices pinned before this one (S14, S15, S16). They are tables this slice's sidecars point at.
const earlier = EXPECTED_MIGRATIONS.filter(
  (name) =>
    /^t1\d_/.test(name) &&
    !s17Migrations.includes(name) &&
    !name.startsWith('t15_website_event_booth_sale_exhibitor__account_tax') &&
    name !== 't15_website_event_booth_sale_exhibitor__tax_schema_drift_alignment',
);
const laterTax = EXPECTED_MIGRATIONS.filter(
  (name) =>
    name.startsWith('t15_website_event_booth_sale_exhibitor__account_tax') ||
    name === 't15_website_event_booth_sale_exhibitor__tax_schema_drift_alignment',
);

async function applyAll(client: Client, names: readonly string[]) {
  await names.reduce(async (prior, name) => {
    await prior;
    await client.query(await migrationSql(name));
  }, Promise.resolve());
}

async function snapshot(client: Client) {
  return (
    await client.query(
      `SELECT 'Company' AS t, id, name AS v FROM "Company"
       UNION ALL SELECT 'Partner', id, name FROM "Partner"
       UNION ALL SELECT 'StockLocation', id, name FROM "StockLocation"
       UNION ALL SELECT 'StockWarehouse', id, name FROM "StockWarehouse"
       UNION ALL SELECT 'ProductTemplate', id, name::text FROM "ProductTemplate" ORDER BY 1, 2`,
    )
  ).rows;
}

test('slice S17 migrations are pinned, ordered by tier and start after tier 9', () => {
  assertMigrationInventory();
  const positions = s17Migrations.map((name) =>
    EXPECTED_MIGRATIONS.indexOf(name as (typeof EXPECTED_MIGRATIONS)[number]),
  );
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  expect(s17Migrations).toHaveLength(10);
  expect(s17Migrations.every((name) => /^t1[014]_/.test(name))).toBe(true);
  // Zero-padded tiers keep text order equal to tier order, so every tier 10 name sorts after every tier 9 name.
  expect(positions[0]).toBeGreaterThan(
    EXPECTED_MIGRATIONS.indexOf('t09_website_project__project_sidecars'),
  );
});

test('slice S17 migrations leave existing rows untouched and start empty', async () => {
  await withHistory('hr_time_skills_s17_upgrade', cutoff, async (client) => {
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (2, 'Company');
      INSERT INTO "Currency" (id, code, symbol) OVERRIDING SYSTEM VALUE VALUES (1, 'USD', '$');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (1, 'Company', 2, 1);
      INSERT INTO "UnitOfMeasure" (id, name, relative_factor) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Units"}', 1);
      INSERT INTO "ProductTemplate" (id, name, type, service_tracking, uom_id, base_unit_count) OVERRIDING SYSTEM VALUE
        VALUES (1, '{"en_US":"Product"}', 'consu', 'no', 1, 1);
    `);
    await applyAll(client, addonMigrations);
    await applyAll(client, earlier);
    const before = await snapshot(client);
    await applyAll(client, s17Migrations);
    expect(await snapshot(client)).toEqual(before);
    await applyAll(client, laterTax);
    const counts = await Promise.all(
      [
        'hr_attendance',
        'hr_leave',
        'hr_leave_allocation',
        'hr_applicant_skill',
        'project_sale_line_employee_map',
      ].map(async (table) => {
        const result = await client.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM "${table}"`,
        );
        return result.rows[0]?.n;
      }),
    );
    expect(counts).toEqual([0, 0, 0, 0, 0]);
  });
});
