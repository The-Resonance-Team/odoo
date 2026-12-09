import { describe, expect, test } from 'bun:test';
import { computeVersionCompanyId } from '@odoo/addon-hr';

// Odoo 20 source: odoo-old/addons/hr/models/hr_version.py:202-205 (_compute_company_id).
// No Odoo unit test covers the compute; the cases follow the source.
describe('computeVersionCompanyId', () => {
  test('a version of an employee takes the employee company', () => {
    expect(computeVersionCompanyId({ employeeCompanyId: 1n, currentCompanyId: 2n })).toBe(1n);
  });

  test('a contract template (no employee) keeps its company', () => {
    expect(computeVersionCompanyId({ employeeCompanyId: null, currentCompanyId: 2n })).toBe(2n);
  });

  test('without any company the result is null', () => {
    expect(computeVersionCompanyId({ employeeCompanyId: null, currentCompanyId: null })).toBeNull();
  });

  test('the employee company wins even when the version had none', () => {
    expect(computeVersionCompanyId({ employeeCompanyId: 1n, currentCompanyId: null })).toBe(1n);
  });
});
