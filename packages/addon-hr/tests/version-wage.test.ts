import { describe, expect, test } from 'bun:test';
import {
  getContractWage,
  getContractWageField,
  getNormalizedWage,
  getSalaryCostsFactor,
} from '@odoo/addon-hr';

// Odoo 20 source: odoo-old/addons/hr/models/hr_version.py:643-652 (_get_contract_wage)
// and :654-662 (_get_contract_wage_field).
describe('getContractWage', () => {
  test('an empty recordset gives 0', () => {
    expect(getContractWage(null)).toBe(0);
    expect(getContractWage(undefined)).toBe(0);
  });

  test('the wage value is returned', () => {
    expect(getContractWage({ wage: 2600 })).toBe(2600);
  });

  test('an unset monetary value stays false, like Odoo', () => {
    expect(getContractWage({ wage: null })).toBe(false);
    expect(getContractWage({ wage: false })).toBe(false);
  });

  test('the contractual wage field is wage', () => {
    expect(getContractWageField()).toBe('wage');
  });
});

// Odoo 20 source: hr_version.py:664-680 (_get_normalized_wage).
describe('getNormalizedWage', () => {
  test('a monthly wage is divided by the weekly hours', () => {
    expect(getNormalizedWage({ wage: 2600, hasCalendar: true, hoursPerWeek: 40 })).toBe(15);
  });

  test('without a calendar the wage is returned as is (supposed hourly)', () => {
    expect(getNormalizedWage({ wage: 2600, hasCalendar: false })).toBe(2600);
  });

  test('a calendar without hours gives 0', () => {
    expect(getNormalizedWage({ wage: 2600, hasCalendar: true, hoursPerWeek: 0 })).toBe(0);
    expect(getNormalizedWage({ wage: 2600, hasCalendar: true, hoursPerWeek: null })).toBe(0);
  });

  test('an unset wage behaves as zero with a calendar and stays false without one', () => {
    expect(getNormalizedWage({ wage: false, hasCalendar: true, hoursPerWeek: 40 })).toBe(0);
    expect(getNormalizedWage({ wage: false, hasCalendar: false })).toBe(false);
  });
});

// Odoo 20 source: hr_version.py:902-911 (_get_salary_costs_factor).
describe('getSalaryCostsFactor', () => {
  test('a monthly wage is twelve months of yearly cost', () => {
    expect(getSalaryCostsFactor()).toBe(12);
  });
});
