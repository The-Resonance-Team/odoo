import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getPrisma, PrismaModule, PrismaService } from '@odoo/pkg-db';
import { EXPECTED_MIGRATIONS, historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { Client } from 'pg';

import { HrEmployeeReadModule } from '../../src/hr-employee-read/hr-employee-read.module';
import { HrEmployeeReadService } from '../../src/hr-employee-read/hr-employee-read.service';

/**
 * Disposable-Postgres harness for the HR employee read integration test.
 * Creates one uniquely named database on a loopback PostgreSQL 19 server
 * named by HR_EMPLOYEE_READ_TEST_ADMIN_URL, replays the full migration
 * history through the public '@odoo/pkg-db/migration-fixture' entry, seeds a
 * company, a department hierarchy, a job and two employees (one with an older,
 * a latest and an archived version, one without any version) and drops the
 * database on cleanup. Fails closed when the variable is absent or not
 * loopback.
 */
export interface HrEmployeeReadHarness {
  readonly companyId: bigint;
  readonly parentDepartmentId: bigint;
  readonly departmentId: bigint;
  readonly jobId: bigint;
  readonly employeeWithVersionId: bigint;
  readonly employeeWithoutVersionId: bigint;
  readonly olderVersionId: bigint;
  readonly latestVersionId: bigint;
  readonly archivedVersionId: bigint;
  readonly service: HrEmployeeReadService;
  readonly pg: Client;
  cleanup: () => Promise<void>;
}

function adminUrlFromEnv(): URL {
  const raw = process.env.HR_EMPLOYEE_READ_TEST_ADMIN_URL;
  if (!raw) throw new Error('HR_EMPLOYEE_READ_TEST_ADMIN_URL is required');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('HR_EMPLOYEE_READ_TEST_ADMIN_URL is not a valid URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'HR_EMPLOYEE_READ_TEST_ADMIN_URL must be a loopback PostgreSQL URL without options',
    );
  }
  return url;
}

export async function createHrEmployeeReadHarness(): Promise<HrEmployeeReadHarness> {
  const adminUrl = adminUrlFromEnv();
  const dbName = `hremployeeread_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!/^hremployeeread_[0-9a-f]{32}$/.test(dbName)) throw new Error('unsafe test database name');
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  let client: Client | undefined;
  let prismaClient: ReturnType<typeof getPrisma> | undefined;
  try {
    await admin.query(`CREATE DATABASE "${dbName}"`);
    const testUrl = new URL(adminUrl);
    testUrl.pathname = `/${dbName}`;
    testUrl.search = '';
    testUrl.hash = '';
    client = new Client({ connectionString: testUrl.toString() });
    await client.connect();

    const lastMigration = EXPECTED_MIGRATIONS[EXPECTED_MIGRATIONS.length - 1]!;
    const scripts = await Promise.all(
      historyThrough(lastMigration).map((name) => migrationSql(name)),
    );
    await scripts.reduce(async (prior, sql) => {
      await prior;
      await client!.query(sql);
    }, Promise.resolve());

    const db = client;
    const id = async (sql: string, params: unknown[] = []): Promise<bigint> =>
      BigInt((await db.query<{ id: string }>(sql, params)).rows[0]!.id);

    const currencyId = await id(
      `INSERT INTO "Currency" (code, symbol) VALUES ('USD', '$') RETURNING id`,
    );
    const companyPartnerId = await id(
      `INSERT INTO "Partner" (name, is_company, active) VALUES ('Company A', true, true) RETURNING id`,
    );
    const companyId = await id(
      `INSERT INTO "Company" (name, partner_id, currency_id) VALUES ('Company A', $1, $2) RETURNING id`,
      [companyPartnerId, currencyId],
    );
    const userPartnerId = await id(
      `INSERT INTO "Partner" (name, active) VALUES ('HR Responsible', true) RETURNING id`,
    );
    const userId = await id(
      `INSERT INTO "User" (login, partner_id, default_company_id) VALUES ('hr@example.com', $1, $2) RETURNING id`,
      [userPartnerId, companyId],
    );
    const calendarId = await id(
      `INSERT INTO "ResourceCalendar" (calendar_type, name, company_id)
       VALUES ('fixed', 'Standard 40 hours/week', $1) RETURNING id`,
      [companyId],
    );
    const resource = async (name: string): Promise<bigint> =>
      id(
        `INSERT INTO "ResourceResource" (calendar_id, name, resource_type, time_efficiency, tz, company_id)
         VALUES ($1, $2, 'user', 1, 'UTC', $3) RETURNING id`,
        [calendarId, name, companyId],
      );
    const employeeResourceId = await resource('Alice Doe');
    const noVersionResourceId = await resource('Bob No-version');

    const parentDepartmentId = await id(
      `INSERT INTO "HrDepartment" (name, company_id)
       VALUES ('{"en_US":"Engineering","vi_VN":"Kỹ thuật"}'::jsonb, $1) RETURNING id`,
      [companyId],
    );
    const departmentId = await id(
      `INSERT INTO "HrDepartment" (name, company_id, parent_id)
       VALUES ('{"en_US":"Platform","vi_VN":"Nền tảng"}'::jsonb, $1, $2) RETURNING id`,
      [companyId, parentDepartmentId],
    );
    const jobId = await id(
      `INSERT INTO "HrJob" (name, company_id, department_id)
       VALUES ('{"en_US":"Developer","vi_VN":"Lập trình viên"}'::jsonb, $1, $2) RETURNING id`,
      [companyId, departmentId],
    );

    const employeeWithVersionId = await id(
      `INSERT INTO "HrEmployee" (name, company_id, resource_id, work_email, work_phone, active)
       VALUES ('Alice Doe', $1, $2, 'alice@example.com', '+32 470 00 00 00', true) RETURNING id`,
      [companyId, employeeResourceId],
    );
    const employeeWithoutVersionId = await id(
      `INSERT INTO "HrEmployee" (name, company_id, resource_id, active)
       VALUES ('Bob No-version', $1, $2, true) RETURNING id`,
      [companyId, noVersionResourceId],
    );

    const version = async (values: {
      dateVersion: string;
      contractDateStart: string | null;
      contractDateEnd: string | null;
      departmentId: bigint | null;
      jobId: bigint | null;
      jobTitle: string | null;
      isCustomJobTitle: boolean;
      wage: string | null;
      active: boolean;
    }): Promise<bigint> =>
      id(
        `INSERT INTO "HrVersion"
           (employee_id, company_id, department_id, job_id, date_version,
            contract_date_start, contract_date_end, job_title, is_custom_job_title,
            wage, hr_responsible_id, last_modified_uid, resource_calendar_id,
            last_modified_date, marital, tz, distance_home_work_unit, active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11, $12, now(), 'single', 'UTC', 'kilometers', $13)
         RETURNING id`,
        [
          employeeWithVersionId,
          companyId,
          values.departmentId,
          values.jobId,
          values.dateVersion,
          values.contractDateStart,
          values.contractDateEnd,
          values.jobTitle,
          values.isCustomJobTitle,
          values.wage,
          userId,
          calendarId,
          values.active,
        ],
      );

    const olderVersionId = await version({
      dateVersion: '2023-01-01',
      contractDateStart: '2023-01-01',
      contractDateEnd: '2023-12-31',
      departmentId: parentDepartmentId,
      jobId: null,
      jobTitle: null,
      isCustomJobTitle: false,
      wage: '2000',
      active: true,
    });
    const latestVersionId = await version({
      dateVersion: '2024-06-01',
      contractDateStart: '2024-01-01',
      contractDateEnd: '2024-12-31',
      departmentId,
      jobId,
      jobTitle: 'Senior Developer',
      isCustomJobTitle: true,
      wage: '3000.50',
      active: true,
    });
    const archivedVersionId = await version({
      dateVersion: '2025-01-01',
      contractDateStart: '2025-01-01',
      contractDateEnd: null,
      departmentId: parentDepartmentId,
      jobId: null,
      jobTitle: null,
      isCustomJobTitle: false,
      wage: null,
      active: false,
    });
    await db.query(`UPDATE "HrEmployee" SET current_version_id = $1 WHERE id = $2`, [
      latestVersionId,
      employeeWithVersionId,
    ]);

    process.env.DATABASE_URL = testUrl.toString();
    prismaClient = getPrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, HrEmployeeReadModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ client: prismaClient })
      .compile();
    const service = moduleRef.get(HrEmployeeReadService);

    return {
      companyId,
      parentDepartmentId,
      departmentId,
      jobId,
      employeeWithVersionId,
      employeeWithoutVersionId,
      olderVersionId,
      latestVersionId,
      archivedVersionId,
      service,
      pg: db,
      cleanup: async () => {
        await prismaClient?.$disconnect().catch(() => undefined);
        await db.end().catch(() => undefined);
        await admin
          .query(
            `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
             WHERE datname = $1 AND pid <> pg_backend_pid()`,
            [dbName],
          )
          .catch(() => undefined);
        await admin.query(`DROP DATABASE IF EXISTS "${dbName}"`).catch(() => undefined);
        await admin.end().catch(() => undefined);
      },
    };
  } catch (error) {
    await prismaClient?.$disconnect().catch(() => undefined);
    await client?.end().catch(() => undefined);
    await admin.query(`DROP DATABASE IF EXISTS "${dbName}"`).catch(() => undefined);
    await admin.end().catch(() => undefined);
    throw error;
  }
}
