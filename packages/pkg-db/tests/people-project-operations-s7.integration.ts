import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { seedBase } from './kernel-platform-helpers';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S7 (people, projects and operations): the ported tables come from the name map entries of the S7 storage map.
type Entry = { prismaModel: string; sourceMap: string; sidecarOf?: string; columns: string[] };
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s7 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-people-project-operations-map.md',
);
const sidecars = s7.filter((entry) => entry.sidecarOf).map((entry) => entry.prismaModel);
const ownTables = s7.filter((entry) => !entry.sidecarOf);
const idTables = ownTables.filter((e) => e.columns.includes('id')).map((e) => e.prismaModel);
const linkTables = ownTables.filter((e) => !e.columns.includes('id')).map((e) => e.prismaModel);

// Odoo tables that stay unported: tier 10 and above addons (migration directory names sort as text), the join table
// whose foreign key would point at the blocked `account_tax`, and two tables the report lists but the live capture
// does not have. They are listed and checked as absent.
const pascal = (name: string) =>
  name
    .split(/[._]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
const deferred = [
  'hr_applicant_hr_skill_rel',
  'hr_applicant_skill',
  'hr_attendance',
  'hr_department_hr_leave_mandatory_day_rel',
  'hr_employee_pos_session_rel',
  'hr_job_hr_leave_mandatory_day_rel',
  'hr_leave',
  'hr_leave_accrual_level',
  'hr_leave_accrual_plan',
  'hr_leave_allocation',
  'hr_leave_mandatory_day',
  'hr_time_rule_allocation_log',
  'pos_hr_cashier_employee_hr_employee',
  'pos_hr_manager_employee_hr_employee',
  'pos_hr_restrictive_employee_hr_employee',
  'pos_hr_supervised_employee_hr_employee',
  'project_sale_line_employee_map',
];
const fkDependents = ['expense_tax'];
const notInCapture = ['hr_employee_category_res_users_rel', 'res_partner_bank_res_users_rel'];

test('slice S7 table counts match the storage map', () => {
  expect(idTables.length).toBe(71);
  expect(linkTables.length).toBe(38);
  expect(sidecars.length).toBe(42);
  expect(deferred.length + fkDependents.length + notInCapture.length).toBe(20);
});

test('slice S7 tables exist, ids are identity and no timestamp is naive', async () => {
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

test('deferred, FK-dependent and absent-from-capture tables are not created', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = [...deferred, ...fkDependents, ...notInCapture].flatMap((t) => [t, pascal(t)]);
    const found = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = ANY($1)`,
      [names],
    );
    expect(found.rows).toEqual([]);
  });
});

test('the CHECK constraints copied from Odoo and the closed selection CHECKs exist', async () => {
  await inRolledBackTransaction(async (client) => {
    const expected = [
      'fleet_vehicle_log_services__check_service_dates',
      'gamification_karma_rank__karma_min_check',
      'hr_job__no_of_recruitment_positive',
      'hr_recruitment_degree__score_range',
      'hr_resume_line__date_check',
      'hr_skill_level__check_level_progress',
      'hr_time_rule__at_least_one_day',
      'hr_time_rule__timing_start_less_than_timing_stop',
      'hr_version__check_contract_start_date_defined',
      'hr_version__check_wage_positive',
      'lunch_alert__notification_time_range',
      'lunch_supplier__automatic_email_time_range',
      'project_project__project_date_greater',
      'project_task__private_task_has_no_parent',
      'project_task__recurring_task_has_no_parent',
    ];
    const found = (
      await client.query<{ conname: string }>(
        `SELECT conname FROM pg_constraint WHERE contype = 'c' AND conname = ANY($1) ORDER BY conname`,
        [expected],
      )
    ).rows.map((row) => row.conname);
    expect(found).toEqual([...expected].sort());
    const selections = ['FleetVehicle_odometer_unit_check', 'FleetServiceType_category_check'];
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
      INSERT INTO "FleetVehicleModelCategory" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, 'Sedan');
      INSERT INTO "ProjectTags" (id, name) OVERRIDING SYSTEM VALUE VALUES (1, '{"en_US":"Urgent"}');
    `);
    const state = (sql: string) => sqlState(client, sql);
    expect(await state(`INSERT INTO "FleetVehicleModelCategory" (name) VALUES ('Sedan')`)).toBe(
      '23505',
    );
    expect(await state(`INSERT INTO "ProjectTags" (name) VALUES ('{"en_US":"Urgent"}')`)).toBe(
      '23505',
    );
    expect(
      await state(
        `INSERT INTO "GamificationKarmaRank" (karma_min, name) VALUES (0, '{"en_US":"Newbie"}')`,
      ),
    ).toBe('23514');
    expect(
      await state(
        `INSERT INTO "HrJob" (company_id, name, no_of_recruitment) VALUES (1, '{"en_US":"Dev"}', -1)`,
      ),
    ).toBe('23514');
    expect(
      await state(`INSERT INTO "HrSkillLevel" (name, level_progress) VALUES ('Expert', 101)`),
    ).toBe('23514');
  });
});

test('sidecars follow their owner', async () => {
  await inRolledBackTransaction(async (client) => {
    await seedBase(client);
    await client.query(`
      INSERT INTO "Partner" (id, name) OVERRIDING SYSTEM VALUE VALUES (3, 'Other');
      INSERT INTO "Company" (id, name, partner_id, currency_id) OVERRIDING SYSTEM VALUE VALUES (3, 'Other', 3, 1);
      INSERT INTO "CompanyHr" (company_id) VALUES (3);
    `);
    await client.query(`DELETE FROM "Company" WHERE id = 3`);
    expect((await client.query(`SELECT count(*)::int AS n FROM "CompanyHr"`)).rows[0]).toEqual({
      n: 0,
    });
  });
});
