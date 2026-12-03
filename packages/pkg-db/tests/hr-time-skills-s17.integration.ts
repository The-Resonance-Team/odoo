import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { inRolledBackTransaction, sqlState } from './modern-test-helpers';

// Slice S17 (hr-time-skills): the deferred tier 10, 11 and 14 addons of the family. New tables carry the exact Odoo table name through @@map (Q5);
// sidecars keep the Prisma model name (ADR 0006).
type Entry = {
  prismaModel: string;
  table?: string;
  sourceMap: string;
  sidecarOf?: string;
  columns: string[];
};
const nameMap = JSON.parse(
  readFileSync(new URL('../docs/odoo-name-map.json', import.meta.url), 'utf8'),
) as { models: Record<string, Entry> };
const s17 = Object.values(nameMap.models).filter(
  (entry) => entry.sourceMap === 'schema-hr-time-skills-map.md',
);
const physical = (entry: Entry) => entry.table ?? entry.prismaModel;
const ownTables = s17.filter((entry) => !entry.sidecarOf);
const sidecars = s17.filter((entry) => entry.sidecarOf);

test('slice S17 counts match the storage map', () => {
  expect(ownTables).toHaveLength(12);
  expect(ownTables.filter((entry) => entry.columns.includes('id'))).toHaveLength(9);
  expect(sidecars).toHaveLength(25);
  expect(sidecars.reduce((sum, entry) => sum + entry.columns.length - 1, 0)).toBe(80);
  expect(ownTables.every((entry) => entry.table !== undefined)).toBe(true);
});

test('slice S17 tables exist under their physical names with the mapped columns', async () => {
  await inRolledBackTransaction(async (client) => {
    const columns = (
      await client.query<{ table_name: string; column_name: string; data_type: string }>(
        `SELECT table_name, column_name, data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = ANY($1)`,
        [s17.map(physical)],
      )
    ).rows;
    const byTable = new Map<string, string[]>();
    columns.forEach((row) =>
      byTable.set(row.table_name, [...(byTable.get(row.table_name) ?? []), row.column_name]),
    );
    s17.forEach((entry) =>
      expect([...(byTable.get(physical(entry)) ?? [])].sort()).toEqual([...entry.columns].sort()),
    );
    expect(columns.filter((row) => row.data_type === 'timestamp without time zone')).toEqual([]);
    const pascal = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = ANY($1)`,
      [ownTables.map((entry) => entry.prismaModel).filter((name) => name !== name.toLowerCase())],
    );
    expect(pascal.rows).toEqual([]);
  });
});

test('no S17 table points at a tax or fiscal position table (Q6)', async () => {
  await inRolledBackTransaction(async (client) => {
    const names = s17.map(physical);
    const links = await client.query(
      `SELECT c.conrelid::regclass::text AS source, c.confrelid::regclass::text AS target
       FROM pg_constraint c
       WHERE c.contype = 'f' AND c.connamespace = current_schema()::regnamespace
         AND c.conrelid::regclass::text = ANY($1)
         AND c.confrelid::regclass::text ~* '(tax|fiscal)'`,
      [names.flatMap((name) => [name, `"${name}"`])],
    );
    expect(links.rows).toEqual([]);
    const columns = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = current_schema() AND table_name = ANY($1) AND column_name ~ '(fiscal|tax_id)'`,
      [names],
    );
    expect(columns.rows).toEqual([]);
  });
});

const insert = (table: string, values: Record<string, string>) =>
  `INSERT INTO ${table} (${Object.keys(values).join(', ')}) VALUES (${Object.values(values).join(', ')})`;

test('leave CHECKs follow the Odoo constraints and the selections', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`); // FK targets are not seeded
    const state = (sql: string) => sqlState(client, sql);
    const leave = (extra: Record<string, string> = {}) =>
      insert('hr_leave', { employee_id: '1', work_entry_type_id: '1', ...extra });
    expect(await state(leave())).toBeNull();
    expect(await state(leave({ date_from: "'2026-01-02'", date_to: "'2026-01-01'" }))).toBe(
      '23514',
    );
    expect(await state(leave({ date_from: "'2026-01-01'", date_to: "'2026-01-01'" }))).toBeNull();
    expect(
      await state(leave({ request_date_from: "'2026-01-02'", request_date_to: "'2026-01-01'" })),
    ).toBe('23514');
    expect(await state(leave({ number_of_days: '-1' }))).toBe('23514');
    expect(await state(leave({ state: "'bogus'" }))).toBe('23514');
    expect(await state(leave({ state: "'validate'", request_duration: "'full'" }))).toBeNull();
    expect(await state(leave({ request_duration: "'bogus'" }))).toBe('23514');
    const mandatory = (start: string, end: string) =>
      insert('hr_leave_mandatory_day', {
        company_id: '1',
        name: "'d'",
        start_date: `'${start}'`,
        end_date: `'${end}'`,
      });
    expect(await state(mandatory('2026-01-01', '2026-01-01'))).toBeNull();
    expect(await state(mandatory('2026-01-02', '2026-01-01'))).toBe('23514');
  });
});

test('accrual level CHECKs follow the Odoo constraints', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const level = (extra: Record<string, string> = {}) =>
      insert('hr_leave_accrual_level', {
        accrual_plan_id: '1',
        accrual_validity_type: "'day'",
        action_with_unused_accruals: "'lost'",
        added_value: '1',
        added_value_type: "'day'",
        carryover_options: "'unlimited'",
        frequency: "'daily'",
        milestone_date: "'creation'",
        start_count: '0',
        start_type: "'day'",
        week_day: "'0'",
        ...extra,
      });
    expect(await state(level())).toBeNull();
    expect(await state(level({ milestone_date: "'after'", start_count: '0' }))).toBe('23514');
    expect(await state(level({ milestone_date: "'after'", start_count: '3' }))).toBeNull();
    expect(await state(level({ added_value: '0' }))).toBe('23514');
    expect(
      await state(level({ action_with_unused_accruals: "'all'", carryover_options: "'limited'" })),
    ).toBe('23514');
    expect(await state(level({ accrual_validity: 'true', accrual_validity_count: '0' }))).toBe(
      '23514',
    );
    expect(await state(level({ cap_accrued_time_yearly: 'true' }))).toBe('23514');
    expect(await state(level({ week_day: "'7'" }))).toBe('23514');
    // frequency is open: hr_holidays_attendance adds worked_hours with selection_add.
    expect(await state(level({ frequency: "'worked_hours'" }))).toBeNull();
  });
});

test('sidecar CHECKs and the employee mapping unique key', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const entryType = (extra: Record<string, string>) =>
      insert('"HrWorkEntryTypeHrHolidays"', {
        hr_work_entry_type_id: '1',
        employee_requests: 'false',
        request_unit: "'day'",
        requires_allocation: 'false',
        unit_of_measure: "'hour'",
        ...extra,
      });
    expect(await state(entryType({ allows_negative: 'true', max_allowed_negative: '0' }))).toBe(
      '23514',
    );
    expect(
      await state(entryType({ allows_negative: 'true', max_allowed_negative: '2' })),
    ).toBeNull();
    await client.query(`DELETE FROM "HrWorkEntryTypeHrHolidays"`);
    expect(await state(entryType({ leave_validation_type: "'bogus'" }))).toBe('23514');
    const company = (extra: Record<string, string>) =>
      insert('"CompanyHrAttendance"', { company_id: '1', ...extra });
    expect(
      await state(
        company({
          auto_check_out: 'true',
          auto_check_out_mode: "'specific_time'",
          auto_check_out_specific_time: '24',
        }),
      ),
    ).toBe('23514');
    expect(
      await state(
        company({
          auto_check_out: 'true',
          auto_check_out_mode: "'specific_time'",
          auto_check_out_specific_time: '23.5',
        }),
      ),
    ).toBeNull();
    const mapping = insert('project_sale_line_employee_map', { project_id: '1', employee_id: '1' });
    expect(await state(mapping)).toBeNull();
    expect(await state(mapping)).toBe('23505');
  });
});

test('attendance selections and cascading children', async () => {
  await inRolledBackTransaction(async (client) => {
    await client.query(`SET LOCAL session_replication_role = replica`);
    const state = (sql: string) => sqlState(client, sql);
    const attendance = (extra: Record<string, string> = {}) =>
      insert('hr_attendance', {
        employee_id: '1',
        work_entry_type_id: '1',
        check_in: 'now()',
        date: 'current_date',
        state: "'draft'",
        ...extra,
      });
    expect(await state(attendance())).toBeNull();
    expect(await state(attendance({ state: "'bogus'" }))).toBe('23514');
    expect(
      await state(attendance({ in_mode: "'kiosk'", out_mode: "'auto_check_out'" })),
    ).toBeNull();
    expect(await state(attendance({ in_mode: "'auto_check_out'" }))).toBe('23514'); // only a check-out mode
    await client.query(
      `INSERT INTO hr_leave_accrual_plan (id, accrued_gain_time, carryover_date, name, transition_mode)
       OVERRIDING SYSTEM VALUE VALUES (1, 'end', 'year_start', 'plan', 'immediately')`,
    );
    await client.query(
      `INSERT INTO hr_leave_accrual_level (accrual_plan_id, accrual_validity_type, action_with_unused_accruals, added_value, added_value_type, carryover_options, frequency, milestone_date, start_count, start_type, week_day)
       VALUES (1, 'day', 'lost', 1, 'day', 'unlimited', 'daily', 'creation', 0, 'day', '0')`,
    );
    await client.query(`SET LOCAL session_replication_role = origin`);
    await client.query(`DELETE FROM hr_leave_accrual_plan WHERE id = 1`);
    const left = await client.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM hr_leave_accrual_level`,
    );
    expect(left.rows[0]?.n).toBe(0);
  });
});
