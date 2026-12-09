import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import {
  createHrEmployeeReadHarness,
  type HrEmployeeReadHarness,
} from './hr-employee-read.harness';

/**
 * HR employee read behaviour on a real disposable PostgreSQL (see harness).
 * Run explicitly with HR_EMPLOYEE_READ_TEST_ADMIN_URL set:
 *   bun test --check ./test/hr-employee-read/hr-employee-read.integration.ts
 */
let harness: HrEmployeeReadHarness;

beforeAll(async () => {
  harness = await createHrEmployeeReadHarness();
}, 600_000);

afterAll(async () => {
  await harness?.cleanup();
}, 120_000);

describe('HrEmployeeReadService on disposable PostgreSQL', () => {
  test('an employee with department, job and version reads the normalized aggregate', async () => {
    const employee = await harness.service.getEmployee({
      id: harness.employeeWithVersionId,
      today: '2024-08-01',
    });
    expect(employee).not.toBeNull();
    expect(employee).toMatchObject({
      id: harness.employeeWithVersionId,
      name: 'Alice Doe',
      active: true,
      displayName: 'Alice Doe',
      workEmail: 'alice@example.com',
      workPhone: '+32 470 00 00 00',
      company: { id: harness.companyId, name: 'Company A' },
      department: {
        id: harness.departmentId,
        parentId: harness.parentDepartmentId,
        name: 'Platform',
        completeName: 'Engineering / Platform',
        displayName: 'Engineering / Platform',
      },
      job: { id: harness.jobId, name: 'Developer' },
    });
    const version = employee?.latestVersion;
    // The archived 2025 version and the older 2023 version are not the latest.
    expect(version?.id).toBe(harness.latestVersionId);
    expect(version).toMatchObject({
      dateVersion: '2024-06-01',
      contractDateStart: '2024-01-01',
      contractDateEnd: '2024-12-31',
      departmentId: harness.departmentId,
      jobId: harness.jobId,
      jobName: 'Developer',
      storedJobTitle: 'Senior Developer',
      // The job did not change, so the custom title is kept.
      jobTitle: 'Senior Developer',
      isCustomJobTitle: true,
      // _compute_company_id takes the employee company.
      companyId: harness.companyId,
      storedCompanyId: harness.companyId,
      // _compute_dates: max(date_version, contract start) .. contract end.
      dateStart: '2024-06-01',
      dateEnd: '2024-12-31',
      isCurrent: true,
      isPast: false,
      isFuture: false,
      contractWage: 3000.5,
    });
    expect(Number(version?.storedWage)).toBe(3000.5);
  });

  test('an employee without a version has no department, job or latest version', async () => {
    const employee = await harness.service.getEmployee({
      id: harness.employeeWithoutVersionId,
    });
    expect(employee).toMatchObject({
      id: harness.employeeWithoutVersionId,
      name: 'Bob No-version',
      displayName: 'Bob No-version',
      company: { id: harness.companyId, name: 'Company A' },
      department: null,
      job: null,
      latestVersion: null,
    });
  });

  test('a not-found id reads as null', async () => {
    expect(await harness.service.getEmployee({ id: 999_999_999n })).toBeNull();
  });

  test('the requested language resolves the translated department and job names', async () => {
    const employee = await harness.service.getEmployee({
      id: harness.employeeWithVersionId,
      language: 'vi_VN',
      today: '2024-08-01',
    });
    expect(employee?.department).toMatchObject({
      name: 'Nền tảng',
      completeName: 'Kỹ thuật / Nền tảng',
      displayName: 'Kỹ thuật / Nền tảng',
    });
    expect(employee?.job?.name).toBe('Lập trình viên');
    expect(employee?.latestVersion?.jobName).toBe('Lập trình viên');
  });

  test('the period state depends on today and is inclusive', async () => {
    const before = await harness.service.getEmployee({
      id: harness.employeeWithVersionId,
      today: '2024-01-01',
    });
    expect(before?.latestVersion?.isFuture).toBe(true);
    expect(before?.latestVersion?.isCurrent).toBe(false);
    const onEnd = await harness.service.getEmployee({
      id: harness.employeeWithVersionId,
      today: '2024-12-31',
    });
    expect(onEnd?.latestVersion?.isCurrent).toBe(true);
    expect(onEnd?.latestVersion?.isPast).toBe(false);
    const after = await harness.service.getEmployee({
      id: harness.employeeWithVersionId,
      today: '2025-01-01',
    });
    expect(after?.latestVersion?.isPast).toBe(true);
    expect(after?.latestVersion?.isCurrent).toBe(false);
  });

  test('malformed input fails before touching the database', async () => {
    await expect(harness.service.getEmployee({ id: 1 as never })).rejects.toMatchObject({
      code: 'invalid_request',
    });
    await expect(
      harness.service.getEmployee({ id: harness.employeeWithVersionId, today: '2024-02-31' }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
  });
});
