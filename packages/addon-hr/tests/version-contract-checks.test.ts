import { describe, expect, test } from 'bun:test';
import { checkContractFinished, checkVersionDates } from '@odoo/addon-hr';

// Odoo 20 source: hr_version.py:256-294 (_check_dates).
// Cases: odoo-old/addons/hr/tests/test_hr_version.py:17-56 (test_dates_constraints,
// date ordering) and :94-131 (test_contracts_no_overlap, overlaps and archived versions).
describe('checkVersionDates', () => {
  const period = (
    overrides: Partial<Parameters<typeof checkVersionDates>[0]['versions'][number]> = {},
  ) => ({
    employeeId: 1n,
    employeeDisplayName: 'John Doe',
    contractDateStart: '2020-01-01' as string | null,
    contractDateEnd: '2020-12-31' as string | null,
    active: true,
    ...overrides,
  });

  test('the start date must be earlier than the end date', () => {
    expect(
      checkVersionDates({
        versions: [period({ contractDateStart: '2021-01-01', contractDateEnd: '2020-12-31' })],
        existingVersions: [],
      }),
    ).toBe('Start date (2021-01-01) must be earlier than contract end date (2020-12-31).');
  });

  test('the ordering check runs even on an archived version', () => {
    expect(
      checkVersionDates({
        versions: [
          period({ contractDateStart: '2021-01-01', contractDateEnd: '2020-12-31', active: false }),
        ],
        existingVersions: [],
      }),
    ).toContain('must be earlier');
  });

  test('versions without a contract start or an employee are skipped', () => {
    expect(
      checkVersionDates({
        versions: [
          period({ contractDateStart: null, contractDateEnd: '2020-12-31' }),
          period({ employeeId: null }),
        ],
        existingVersions: [],
      }),
    ).toBeNull();
  });

  test('an overlapping earlier contract is refused', () => {
    expect(
      checkVersionDates({
        versions: [period({ contractDateStart: '2019-06-01', contractDateEnd: '2020-05-31' })],
        existingVersions: [period()],
      }),
    ).toContain('John Doe already has a contract running during the selected period.');
  });

  test('an overlapping later contract is refused', () => {
    expect(
      checkVersionDates({
        versions: [period({ contractDateStart: '2020-06-01', contractDateEnd: '2021-05-31' })],
        existingVersions: [period()],
      }),
    ).not.toBeNull();
  });

  test('a contract contained in an existing one is refused', () => {
    expect(
      checkVersionDates({
        versions: [period({ contractDateStart: '2020-02-01', contractDateEnd: '2020-10-31' })],
        existingVersions: [period()],
      }),
    ).not.toBeNull();
  });

  test('adjacent contracts do not overlap', () => {
    expect(
      checkVersionDates({
        versions: [period({ contractDateStart: '2021-01-01', contractDateEnd: '2021-12-31' })],
        existingVersions: [period()],
      }),
    ).toBeNull();
  });

  test('an identical period is allowed', () => {
    expect(
      checkVersionDates({
        versions: [period()],
        existingVersions: [period()],
      }),
    ).toBeNull();
  });

  test('an archived existing version is ignored', () => {
    expect(
      checkVersionDates({
        versions: [period()],
        existingVersions: [period({ active: false })],
      }),
    ).toBeNull();
  });

  test('an open-ended existing contract overlaps every later period', () => {
    expect(
      checkVersionDates({
        versions: [period({ contractDateStart: '2021-01-01', contractDateEnd: '2021-12-31' })],
        existingVersions: [period({ contractDateEnd: null })],
      }),
    ).not.toBeNull();
  });

  test('a later version in the same call sees an earlier one', () => {
    expect(
      checkVersionDates({
        versions: [
          period(),
          period({ contractDateStart: '2020-06-01', contractDateEnd: '2021-01-01' }),
        ],
        existingVersions: [],
      }),
    ).not.toBeNull();
  });

  test('another employee does not block the period', () => {
    expect(
      checkVersionDates({
        versions: [period()],
        existingVersions: [period({ employeeId: 2n })],
      }),
    ).toBeNull();
  });
});

// Odoo 20 source: hr_version.py:296-302 (check_contract_finished).
describe('checkContractFinished', () => {
  test('an open-ended contract must be closed first', () => {
    expect(checkContractFinished({ contractDateStart: '2020-01-01', contractDateEnd: null })).toBe(
      'Before creating a new contract, close the current one by setting an end date.',
    );
  });

  test('a fixed-term contract is finished', () => {
    expect(
      checkContractFinished({ contractDateStart: '2020-01-01', contractDateEnd: '2020-12-31' }),
    ).toBeNull();
  });

  test('without a start date there is nothing to close', () => {
    expect(checkContractFinished({ contractDateStart: null, contractDateEnd: null })).toBeNull();
    expect(
      checkContractFinished({ contractDateStart: null, contractDateEnd: '2020-12-31' }),
    ).toBeNull();
  });
});
