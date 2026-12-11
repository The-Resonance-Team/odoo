import { describe, expect, test } from 'bun:test';
import { getApplicableEmployees } from '@odoo/addon-hr-work-entry';

import { makeEmployee, makeRule } from './fixtures';

// Odoo 20 source: odoo-old/addons/hr_work_entry/models/hr_time_rule.py:375-404
// (pinned 67611077d3ee), _get_applicable_employees.

describe('applicable employees', () => {
  const employees = [
    makeEmployee({ id: 1, companyId: 10, companyCountryId: 21 }),
    makeEmployee({ id: 2, companyId: 20, companyCountryId: 22 }),
    makeEmployee({ id: 3, companyId: 10, companyCountryId: 21 }),
  ];

  test('a company filters the employees', () => {
    const result = getApplicableEmployees({
      rule: makeRule({ companyId: 10 }),
      employees,
    });
    expect(result.employees.map((employee) => employee.id)).toEqual([1, 3]);
    expect(result.domain).toBeNull();
  });

  test('without a company the country filters', () => {
    const result = getApplicableEmployees({
      rule: makeRule({ companyId: null, countryId: 22 }),
      employees,
    });
    expect(result.employees.map((employee) => employee.id)).toEqual([2]);
  });

  test('the employee domain is delegated and can be returned as a gap', () => {
    const rule = makeRule({ employeeDomain: "[('id', '=', 2)]" });
    const withoutMatcher = getApplicableEmployees({ rule, employees });
    expect(withoutMatcher.employees).toHaveLength(3);
    expect(withoutMatcher.domain).toEqual([['id', '=', 2]]);
    const matched = getApplicableEmployees({
      rule,
      employees,
      matchesDomain: (employee) => employee.id === 2,
    });
    expect(matched.employees.map((employee) => employee.id)).toEqual([2]);
  });

  test('an invalid domain reports an error instead of throwing', () => {
    const result = getApplicableEmployees({
      rule: makeRule({ employeeDomain: '[(' }),
      employees,
    });
    expect(result.error).toContain('invalid employee domain');
  });
});
